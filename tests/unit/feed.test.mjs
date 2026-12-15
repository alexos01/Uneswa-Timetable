import test from 'node:test';
import assert from 'node:assert/strict';
import { ago, buildFeed, markRead, parseRead, serializeRead, unreadCount, unreadItems } from '../../js/lib/feed.js';

const ann = [
  { id:'1', title:'Library hours', body:'Open late', created_at:'2026-10-01T08:00:00Z', programme_id:null },
  { id:'2', title:'Pinned: fees', created_at:'2026-09-01T08:00:00Z', pinned:true, programme_id:null },
  { id:'3', title:'BSc only', created_at:'2026-10-02T08:00:00Z', programme_id:'p-bsc' },
];
const notices = [
  { id:'n1', code:'CSC111', kind:'cancelled', notice_date:'2026-10-05', start_time:'08:00', created_at:'2026-10-03T08:00:00Z', programme_id:null },
  { id:'n2', code:'MAT111', kind:'test', notice_date:'2026-10-06', created_at:'2026-10-04T08:00:00Z', programme_id:null },
];
const sessions = [{ code:'CSC111', programme_id:'p-bsc' }];

test('a student sees campus posts, their course posts and notices for their modules, pinned first then newest', ()=>{
  const feed = buildFeed({ announcements:ann, notices, sessions });
  assert.deepEqual(feed.map(i=>i.id), ['a:2', 'n:n1', 'a:3', 'a:1']);
  assert.equal(feed[1].kind, 'cancelled');
  assert.match(feed[1].title, /CSC111/);
});
test('with no sessions only campus-wide announcements, no notices', ()=>{
  assert.deepEqual(buildFeed({ announcements:ann, notices, sessions:[] }).map(i=>i.id), ['a:2', 'a:1']);
});
test('read marks: unread count, marking, and dropping ids that left the feed', ()=>{
  const feed = buildFeed({ announcements:ann, notices, sessions });
  let read = new Set();
  assert.equal(unreadCount(feed, read), 4);
  read = markRead(read, ['a:1', 'a:2']);
  assert.deepEqual(unreadItems(feed, read).map(i=>i.id), ['n:n1', 'a:3']);
  read = markRead(read, ['a:3'], ['a:3', 'a:2']); // a:1 is no longer in the feed
  assert.deepEqual([...read].sort(), ['a:2', 'a:3']);
});
test('read marks survive saving and ignore broken data', ()=>{
  assert.deepEqual([...parseRead(serializeRead(new Set(['a:1', 'n:2'])))], ['a:1', 'n:2']);
  assert.equal(parseRead('not json').size, 0);
  assert.equal(parseRead('{"a":1}').size, 0);
  assert.equal(parseRead('[1,"a:1"]').size, 1);
  assert.equal(parseRead(null).size, 0);
});
test('ago words', ()=>{
  const now = new Date('2026-10-10T12:00:00Z');
  assert.equal(ago('2026-10-10T11:59:40Z', now), 'Just now');
  assert.equal(ago('2026-10-10T11:30:00Z', now), '30 min ago');
  assert.equal(ago('2026-10-10T09:00:00Z', now), '3 h ago');
  assert.equal(ago('2026-10-09T09:00:00Z', now), 'Yesterday');
  assert.equal(ago('2026-10-05T09:00:00Z', now), '5 days ago');
  assert.match(ago('2026-08-01T09:00:00Z', now), /1 Aug/);
  assert.equal(ago('', now), '');
});
