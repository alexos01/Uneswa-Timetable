import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, OTHER_GROUPS, approvedProgrammes, facultyChoices, levelCounts, levelOf, programmesFor, publicModules } from '../../js/lib/levels.js';

const faculties = [{ id:'f1', name:'Science' }, { id:'f2', name:'Health' }, { id:'f3', name:'Agriculture' }];
const programmes = [
  { id:'bsc',  name:'B.Sc. Computer Science', faculty_id:'f1', level:'undergraduate', kind:'course', status:'approved' },
  { id:'msc',  name:'M.Sc. Computer Science', faculty_id:'f1', level:'masters',       kind:'course', status:'approved' },
  { id:'cert', name:'Certificate in Midwifery', faculty_id:'f2', level:'certificate', kind:'course', status:'approved' },
  { id:'ide',  name:'B.Nursing Completion (IDE)', faculty_id:'f2', level:'ide',       kind:'course', status:'approved' },
  { id:'old',  name:'Row from before migration 004', faculty_id:'f1' },
  { id:'deb',  name:'Debate Society', faculty_id:null, level:'undergraduate', kind:'group', status:'approved' },
  { id:'draft', name:'Chess Club',    faculty_id:null, level:'undergraduate', kind:'group', status:'pending' },
  { id:'dr',   name:'Dr Dlamini', faculty_id:null, level:'postgraduate', kind:'staff', status:'approved' },
];

test('rows from before the migration read as approved undergraduate courses', ()=>{
  assert.equal(levelOf(programmes.find(p=>p.id==='old')), 'undergraduate');
  assert.equal(approvedProgrammes(programmes).some(p=>p.id==='old'), true);
});

test('there is a level for every part of the school', ()=>{
  assert.deepEqual(LEVELS.map(l=>l.id), ['certificate', 'diploma', 'undergraduate', 'ide', 'postgraduate', 'masters', 'phd']);
});

test('pending groups are never offered to a student', ()=>{
  assert.equal(approvedProgrammes(programmes).some(p=>p.id==='draft'), false);
  assert.deepEqual(programmesFor(programmes, { facultyId:OTHER_GROUPS }).map(p=>p.id), ['deb', 'dr']);
});

test('a faculty lists its own courses, narrowed by level', ()=>{
  assert.deepEqual(programmesFor(programmes, { facultyId:'f1' }).map(p=>p.id), ['bsc', 'msc', 'old']);
  assert.deepEqual(programmesFor(programmes, { facultyId:'f1', level:'masters' }).map(p=>p.id), ['msc']);
  assert.deepEqual(programmesFor(programmes, { facultyId:'f2', level:'ide' }).map(p=>p.id), ['ide']);
  assert.deepEqual(programmesFor(programmes, { facultyId:'f3' }), [], 'a faculty with no courses');
  assert.deepEqual(programmesFor(programmes, {}), [], 'nothing until a faculty is chosen');
});

test('groups can be narrowed by level too', ()=>{
  assert.deepEqual(programmesFor(programmes, { facultyId:OTHER_GROUPS, level:'postgraduate' }).map(p=>p.id), ['dr']);
  assert.deepEqual(programmesFor(programmes, { facultyId:OTHER_GROUPS, level:'phd' }), []);
});

test('the faculty list follows the chosen level', ()=>{
  assert.deepEqual(facultyChoices(faculties, programmes).faculties.map(f=>f.id), ['f1', 'f2', 'f3']);
  assert.deepEqual(facultyChoices(faculties, programmes, 'masters').faculties.map(f=>f.id), ['f1']);
  assert.deepEqual(facultyChoices(faculties, programmes, 'certificate').faculties.map(f=>f.id), ['f2']);
  assert.equal(facultyChoices(faculties, programmes, 'masters').hasGroups, false);
  assert.equal(facultyChoices(faculties, programmes, 'postgraduate').hasGroups, true);
  assert.equal(facultyChoices(faculties, programmes).hasGroups, true);
});

test('level counts only count approved courses, not groups', ()=>{
  const c = levelCounts(programmes);
  assert.equal(c.undergraduate, 2);
  assert.equal(c.masters, 1);
  assert.equal(c.ide, 1);
  assert.equal(c.phd, 0);
});

test('modules of an unapproved group are hidden from students', ()=>{
  const modules = [
    { id:'1', code:'CSC111', programme_id:'bsc' }, { id:'2', code:'CHS101', programme_id:'draft' },
    { id:'3', code:'DEB101', programme_id:'deb' }, { id:'4', code:'XXX', programme_id:null },
  ];
  assert.deepEqual(publicModules(modules, programmes).map(m=>m.id), ['1', '3', '4']);
});
