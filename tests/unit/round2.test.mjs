import test from 'node:test';
import assert from 'node:assert/strict';
import { parseIcs, parseIcsDate } from '../../js/lib/ical.js';
import { cleanMoodleUrl, fromFeed, mergeTasks, upcomingEvents } from '../../js/lib/moodle.js';
import { addGrade, gpaEstimate, gradePoint, overallAverage, percent, removeGrade, subjectStats, trend, validateGrade } from '../../js/lib/grades.js';
import { FOCUS_PRESETS, byCode, clock, isFinished, logSession, minutesOn, nextTimer, remainingMs, startTimer, streak } from '../../js/lib/focus.js';
import { filterClasses, meetsOn, setPattern, weekLetter } from '../../js/lib/rotation.js';
import { cleanTheme, resolveTheme } from '../../js/lib/theme.js';
import { addTask, changeSubtasks, completeTask, nextDue } from '../../js/lib/tasks.js';

const ICS = `BEGIN:VCALENDAR\r
VERSION:2.0\r
BEGIN:VEVENT\r
UID:111@learn.uneswa.ac.sz\r
SUMMARY:Lab report 1 is due\r
DESCRIPTION:Hand in a PDF\\, please.\\nThanks\r
CATEGORIES:CSC111\r
DTSTART:20261218T100000\r
DTEND:20261218T100000\r
END:VEVENT\r
BEGIN:VEVENT\r
UID:222@learn.uneswa.ac.sz\r
SUMMARY:Online tutorial CSC211\r
DTSTART:20261217T133000\r
DTEND:20261217T143000\r
URL:https://learn.uneswa.ac.sz/mod/bigbluebuttonbn/view.php?id=9\r
END:VEVENT\r
BEGIN:VEVENT\r
UID:333@learn.uneswa.ac.sz\r
SUMMARY:Quiz 2 closes\r
 and more\r
DTSTART;VALUE=DATE:20261220\r
END:VEVENT\r
BEGIN:VEVENT\r
UID:111@learn.uneswa.ac.sz\r
SUMMARY:Duplicate of the first\r
DTSTART:20261218T100000\r
END:VEVENT\r
END:VCALENDAR\r
`;

test('ics dates: all-day, floating and UTC', ()=>{
  assert.deepEqual(parseIcsDate('20261220'), { iso:'2026-12-20', time:'', allDay:true, ms:new Date(2026, 11, 20).getTime() });
  assert.equal(parseIcsDate('20261218T100000').time, '10:00');
  const utc = parseIcsDate('20261218T080000Z'), d = new Date(Date.UTC(2026, 11, 18, 8, 0));
  assert.equal(utc.time, `${String(d.getHours()).padStart(2, '0')}:00`, 'UTC becomes local time');
  assert.equal(parseIcsDate('nonsense'), null);
});
test('ics events: unfolding, escapes, categories', ()=>{
  const ev = parseIcs(ICS);
  assert.equal(ev.length, 4);
  assert.equal(ev[0].description, 'Hand in a PDF, please.\nThanks');
  assert.equal(ev[0].categories, 'CSC111');
  assert.equal(ev[2].summary, 'Quiz 2 closesand more', 'a folded line is joined');
  assert.equal(parseIcs('BEGIN:VEVENT\nSUMMARY:x\nEND:VEVENT').length, 0, 'an event with no start is skipped');
});
test('moodle url: only the university moodle export link counts', ()=>{
  const ok = 'https://learn.uneswa.ac.sz/calendar/export_execute.php?userid=12&authtoken=abc&preset_what=all&preset_time=recentupcoming';
  assert.equal(cleanMoodleUrl(` ${ok} `), ok);
  for(const bad of ['http://learn.uneswa.ac.sz/calendar/export_execute.php?userid=1&authtoken=a', 'https://evil.example/calendar/export_execute.php?userid=1&authtoken=a',
    'https://learn.uneswa.ac.sz/login/index.php?userid=1&authtoken=a', 'https://learn.uneswa.ac.sz/calendar/export_execute.php?userid=1', 'https://learn.uneswa.ac.sz.evil.com/calendar/export_execute.php?userid=1&authtoken=a', '', 'abc'])
    assert.equal(cleanMoodleUrl(bad), '', bad);
});
test('a feed becomes deadlines (tasks) and timed events, deduped by Moodle id', ()=>{
  const { tasks, events } = fromFeed(ICS);
  assert.deepEqual(tasks.map(t=>[t.title, t.code, t.due, t.time, t.type]), [['Lab report 1', 'CSC111', '2026-12-18', '10:00', 'assignment'], ['Quiz 2 closesand more', '', '2026-12-20', '', 'revision']]);
  assert.equal(events.length, 1);
  assert.deepEqual([events[0].title, events[0].code, events[0].date, events[0].start, events[0].end], ['Online tutorial CSC211', 'CSC211', '2026-12-17', '13:30', '14:30']);
  assert.equal(fromFeed(ICS, { from:'2026-12-19' }).tasks.length, 1, 'older ones can be left out');
});
test('importing again adds nothing twice, moves a changed deadline and leaves finished ones alone', ()=>{
  const { tasks: inc } = fromFeed(ICS);
  const first = mergeTasks([], inc, (()=>{ let i = 0; return ()=>'t' + (++i); })());
  assert.equal(first.added, 2);
  const again = mergeTasks(first.tasks, inc);
  assert.deepEqual([again.added, again.updated, again.tasks.length], [0, 0, 2]);
  const moved = mergeTasks(first.tasks, inc.map(t=>({ ...t, due:'2026-12-30' })));
  assert.equal(moved.updated, 2);
  const done = first.tasks.map(t=>({ ...t, done:true }));
  assert.equal(mergeTasks(done, inc.map(t=>({ ...t, due:'2027-01-01' }))).updated, 0);
  assert.equal(upcomingEvents([{ date:'2026-01-01', start:'08:00' }, { date:'2026-12-20', start:'09:00' }], '2026-12-01').length, 1);
});

test('grades: validation, per-subject and overall averages, weights, trend, estimate', ()=>{
  assert.match(validateGrade({ code:'', title:'T', score:5, outOf:10 }), /subject/i);
  assert.match(validateGrade({ code:'CSC111', title:'T', score:5, outOf:0 }), /marked out of/);
  assert.match(validateGrade({ code:'CSC111', title:'T', score:-1, outOf:10 }), /score/);
  let g = [];
  g = addGrade(g, { code:'CSC111', title:'Test 1', score:40, outOf:50, weight:10, date:'2026-10-01' }, ()=>'a');
  g = addGrade(g, { code:'CSC111', title:'Exam', score:60, outOf:100, weight:30, date:'2026-12-01' }, ()=>'b');
  g = addGrade(g, { code:'MAT111', title:'Test', score:9, outOf:10, date:'2026-10-05' }, ()=>'c');
  assert.equal(percent(g[0]), 80);
  const s = subjectStats(g);
  assert.deepEqual(s.map(x=>[x.code, x.count, x.average, x.best, x.worst]), [['CSC111', 2, 65, 80, 60], ['MAT111', 1, 90, 90, 90]]);
  assert.equal(overallAverage(g), 77.5);
  assert.equal(overallAverage([]), 0);
  assert.equal(gradePoint(81), 5); assert.equal(gradePoint(50), 2); assert.equal(gradePoint(10), 0);
  assert.equal(gpaEstimate(g), 4.75);
  assert.equal(removeGrade(g, 'a').length, 2);
  const many = [10, 20, 30, 60, 70, 80].map((n, i)=>({ id:'x' + i, code:'A', title:'t', score:n, outOf:100, weight:1, date:`2026-0${i + 1}-01` }));
  assert.equal(trend(many), 'up'); assert.equal(trend(many.slice().reverse().map((x, i)=>({ ...x, date:many[i].date }))), 'down'); assert.equal(trend(many.slice(0, 3)), '');
});

test('focus timer: counts down, finishes, moves to the break', ()=>{
  const t = startTimer({ preset:FOCUS_PRESETS[0], code:'CSC111', now:1000 });
  assert.equal(t.durationMs, 25 * 60000);
  assert.equal(remainingMs(t, 1000 + 60000), 24 * 60000);
  assert.equal(isFinished(t, 1000 + 25 * 60000), true); assert.equal(isFinished(t, 1000 + 25 * 60000 - 1), false);
  assert.equal(clock(24 * 60000 + 1), '24:01'); assert.equal(clock(65000), '01:05'); assert.equal(clock(0), '00:00');
  const rest = nextTimer(t, 5000);
  assert.deepEqual([rest.phase, rest.durationMs, rest.code], ['rest', 5 * 60000, 'CSC111']);
  assert.equal(nextTimer(rest, 9000).phase, 'work');
});
test('focus log: minutes today, streak, and by subject', ()=>{
  const at = (iso, h = 10)=>new Date(`${iso}T${String(h).padStart(2, '0')}:00:00`).getTime();
  let s = [];
  s = logSession(s, { code:'CSC111', minutes:25, at:at('2026-12-13') });
  s = logSession(s, { code:'CSC111', minutes:50, at:at('2026-12-14') });
  s = logSession(s, { code:'MAT111', minutes:25, at:at('2026-12-15') });
  s = logSession(s, { code:'MAT111', minutes:25, at:at('2026-12-15', 15) });
  assert.equal(logSession(s, { minutes:0 }).length, 4, 'a zero-minute session is not logged');
  assert.equal(minutesOn(s, '2026-12-15'), 50);
  assert.equal(streak(s, '2026-12-15'), 3);
  assert.equal(streak(s, '2026-12-16'), 3, 'a day with nothing yet does not break the streak');
  assert.equal(streak(s, '2026-12-17'), 0);
  assert.deepEqual(byCode(s, '2026-12-15', 7), [{ code:'CSC111', minutes:75 }, { code:'MAT111', minutes:50 }]);
});

test('rotating weeks: A and B alternate from a known Monday; sessions can be pinned to one', ()=>{
  const rot = { on:true, anchor:'2026-12-14', anchorLetter:'A', pattern:{} };
  assert.deepEqual(['2026-12-14', '2026-12-20', '2026-12-21', '2026-12-28', '2026-12-07'].map(d=>weekLetter(d, rot.anchor, 'A')), ['A', 'A', 'B', 'A', 'B']);
  assert.equal(weekLetter('2026-12-21', '2026-12-14', 'B'), 'A');
  const r2 = setPattern(setPattern(rot, 's1', 'A'), 's2', 'B');
  assert.equal(meetsOn('s1', r2, '2026-12-15'), true); assert.equal(meetsOn('s1', r2, '2026-12-22'), false);
  assert.equal(meetsOn('s2', r2, '2026-12-22'), true); assert.equal(meetsOn('s3', r2, '2026-12-22'), true, 'unpinned meets every week');
  assert.equal(meetsOn('s1', { ...r2, on:false }, '2026-12-22'), true, 'off means every week');
  assert.deepEqual(filterClasses([{ id:'s1' }, { id:'s2' }, { id:'s3' }], r2, '2026-12-22').map(c=>c.id), ['s2', 's3']);
  assert.deepEqual(setPattern(r2, 's1', '').pattern, { s2:'B' });
});
test('theme choice', ()=>{
  assert.equal(resolveTheme('dark', false), 'dark'); assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('auto', true), 'dark'); assert.equal(resolveTheme(undefined, false), 'light');
  assert.equal(cleanTheme('purple'), 'auto');
});

test('tasks: subtasks drive progress, repeating tasks make the next one when finished', ()=>{
  let ids = 0; const mk = ()=>'i' + (++ids);
  let tasks = addTask([], { title:'Report', due:'2026-12-20', repeat:'weekly' }, mk);
  const id = tasks[0].id;
  tasks = changeSubtasks(tasks, id, { add:'Outline', id:'s1' }); tasks = changeSubtasks(tasks, id, { add:'Draft', id:'s2' });
  assert.equal(tasks[0].progress, 0);
  tasks = changeSubtasks(tasks, id, { toggle:'s1' });
  assert.equal(tasks[0].progress, 50); assert.equal(tasks[0].done, false);
  tasks = changeSubtasks(tasks, id, { toggle:'s2' });
  assert.equal(tasks.length, 2, 'finishing a repeating task by its steps makes the next one');
  assert.deepEqual(tasks.map(t=>[t.done, t.progress, t.due]), [[false, 0, '2026-12-27'], [true, 100, '2026-12-20']]);
  assert.ok(tasks[0].subtasks.every(s=>!s.done), 'the next one starts with its steps unticked');
  tasks = tasks.filter(t=>t.done);
  assert.throws(()=>changeSubtasks(tasks, id, { add:'  ' }), /step/);
  tasks = changeSubtasks(tasks, id, { remove:'s2' });
  assert.equal(tasks[0].progress, 100);

  let t2 = addTask([], { title:'Weekly quiz', due:'2026-12-31', repeat:'weekly' }, mk);
  t2 = completeTask(t2, t2[0].id, true, mk);
  assert.deepEqual(t2.map(t=>[t.due, t.done]), [['2027-01-07', false], ['2026-12-31', true]], 'the next week is added, the finished one stays');
  assert.equal(t2[0].repeat, 'weekly');
  assert.equal(completeTask(t2, t2[1].id, false, mk).length, 2, 'unticking does not add more');
  let plain = addTask([], { title:'One-off', due:'2026-12-31' }, mk);
  assert.equal(completeTask(plain, plain[0].id, true, mk).length, 1);
  assert.equal(nextDue('2026-01-31', 'monthly'), '2026-02-28'); assert.equal(nextDue('2026-12-31', 'monthly'), '2027-01-31'); assert.equal(nextDue('2026-12-31', 'daily'), '2027-01-01');
});
