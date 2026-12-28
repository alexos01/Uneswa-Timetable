-- Assertions for migration 011: drafts, lecturers and publishing a timetable.
\set ON_ERROR_STOP on
\set super  '''00000000-0000-0000-0000-00000000000a'''
\set kadmin '''00000000-0000-0000-0000-00000000000b'''
\set ladmin '''00000000-0000-0000-0000-00000000000c'''
\set lect   '''00000000-0000-0000-0000-00000000000d'''

select public.t_expect('schema version is 11 or later', null, $q$select 1 where public.app_schema_version() >= 11$q$, 'rows:1');
insert into public.campuses (id, name) values ('t11', 'Test campus') on conflict do nothing;
update public.staff set campus_id = 't11' where user_id = '00000000-0000-0000-0000-00000000000b';
insert into public.campus_settings (campus_id, semester, semester_version) values ('t11', 'Semester 1', 4) on conflict (campus_id) do update set semester = 'Semester 1', semester_version = 4;
insert into public.programmes (id, name, campus_id, kind) values
  ('00000000-0000-0000-0000-0000000011a1', 'B.Sc. Eleven', 't11', 'course'), ('00000000-0000-0000-0000-0000000011a2', 'Chess club', 't11', 'group');
insert into public.modules (id, code, day, start_time, end_time, venue, lecturer, programme_id, campus_id) values
  ('00000000-0000-0000-0000-0000000011b1', 'AAA111', 'Monday', '08:00', '08:50', 'A', null, '00000000-0000-0000-0000-0000000011a1', 't11'),
  ('00000000-0000-0000-0000-0000000011b2', 'BBB111', 'Monday', '09:00', '09:50', 'A', null, '00000000-0000-0000-0000-0000000011a1', 't11'),
  ('00000000-0000-0000-0000-0000000011b3', 'CHESS', 'Friday', '16:00', '16:50', 'Hall', 'Coach', '00000000-0000-0000-0000-0000000011a2', 't11');

select public.t_expect('a campus admin starts a draft', :kadmin, $q$insert into public.timetable_plans (id, campus_id, name) values ('00000000-0000-0000-0000-0000000011c1', 't11', 'Semester 2')$q$, 'rows:1');
select public.t_expect('and adds a lecturer', :kadmin, $q$insert into public.teaching_staff (campus_id, name, codes) values ('t11', 'Dr Eleven', '{AAA112}')$q$, 'rows:1');
select public.t_expect('the same name twice is refused', :kadmin, $q$insert into public.teaching_staff (campus_id, name) values ('t11', 'dr eleven')$q$, 'error:23505');
select public.t_expect('anon sees no drafts', null, $q$select * from public.timetable_plans$q$, 'error:42501');
select public.t_expect('anon sees no lecturers'' times', null, $q$select * from public.teaching_staff$q$, 'error:42501');
select public.t_expect('lecturers see no drafts', :lect, $q$select * from public.timetable_plans$q$, 'rows:0');
select public.t_expect('another campus''s admin sees no lecturers', :ladmin, $q$select * from public.teaching_staff where campus_id = 't11'$q$, 'rows:0');
select public.t_expect('another campus''s admin cannot add a draft here', :ladmin, $q$insert into public.timetable_plans (campus_id, name) values ('t11', 'x')$q$, 'error:42501');

select public.t_expect('anon cannot publish', null, $q$select public.publish_timetable('00000000-0000-0000-0000-0000000011c1', '[]', '[]', '{}')$q$, 'error:42501');
select public.t_expect('lecturers cannot publish', :lect, $q$select public.publish_timetable('00000000-0000-0000-0000-0000000011c1', '[]', '[]', '{}')$q$, 'error:42501');
select public.t_expect('another campus''s admin cannot publish', :ladmin, $q$select public.publish_timetable('00000000-0000-0000-0000-0000000011c1', '[]', '[]', '{}')$q$, 'error:42501');
select public.t_expect('a class that has gone stops it', :kadmin, $q$select public.publish_timetable('00000000-0000-0000-0000-0000000011c1', '[]', '[]', '{00000000-0000-0000-0000-0000000011ff}')$q$, 'error:40001');
select public.t_expect('group timetables cannot be removed by it', :kadmin, $q$select public.publish_timetable('00000000-0000-0000-0000-0000000011c1', '[]', '[]', '{00000000-0000-0000-0000-0000000011b3}')$q$, 'error:40001');
select public.t_expect('nor can another campus''s course get classes', :kadmin, $q$select public.publish_timetable('00000000-0000-0000-0000-0000000011c1', '[{"code":"X","day":"Monday","programme_id":"00000000-0000-0000-0000-0000000000a1"}]', '[]', '{00000000-0000-0000-0000-0000000011b1}')$q$, 'error:22023');
do $$ begin
  if (select count(*) from public.modules where campus_id = 't11') <> 3 or exists (select 1 from public.timetable_plans where campus_id = 't11' and kind = 'saved') then raise exception 'FAIL a refused publish changed something'; end if;
  raise notice 'ok  a refused publish changes nothing';
end $$;

select public.t_expect('the campus admin publishes', :kadmin, $q$select public.publish_timetable('00000000-0000-0000-0000-0000000011c1',
  '[{"code":"AAA112","day":"Tuesday","start_time":"10:00","end_time":"10:50","venue":"B","lecturer":"Dr Eleven","programme_id":"00000000-0000-0000-0000-0000000011a1"}]',
  '[{"id":"00000000-0000-0000-0000-0000000011b1","day":"Thursday","start_time":"11:00","end_time":"11:50","venue":"C","lecturer":null}]',
  '{00000000-0000-0000-0000-0000000011b2}', 'Semester 2')$q$, 'rows:1');
do $$ declare s public.timetable_plans; begin
  if (select string_agg(code || ' ' || day || ' ' || venue || ' ' || coalesce(lecturer, '-'), ', ' order by code) from public.modules where campus_id = 't11')
     <> 'AAA111 Thursday C -, AAA112 Tuesday B Dr Eleven, CHESS Friday Hall Coach' then raise exception 'FAIL published classes'; end if;
  if not exists (select 1 from public.modules where id = '00000000-0000-0000-0000-0000000011b1' and day = 'Thursday') then raise exception 'FAIL a moved class lost its id'; end if;
  if (select semester || semester_version from public.campus_settings where campus_id = 't11') <> 'Semester 25' then raise exception 'FAIL semester did not start'; end if;
  select * into s from public.timetable_plans where campus_id = 't11' and kind = 'saved';
  if jsonb_array_length(s.data -> 'rows') <> 2 or s.name not like 'Semester 1, until %' then raise exception 'FAIL the old timetable was not kept: %', s; end if;
  if (select published_at from public.timetable_plans where id = '00000000-0000-0000-0000-0000000011c1') is null then raise exception 'FAIL not marked published'; end if;
  raise notice 'ok  classes, semester, and a copy of the old timetable';
end $$;
select public.t_expect('publishing without a semester name keeps the semester', :kadmin, $q$select public.publish_timetable('00000000-0000-0000-0000-0000000011c1', '[]', '[]', '{}')$q$, 'rows:1');
do $$ begin
  if (select semester_version from public.campus_settings where campus_id = 't11') <> 5 then raise exception 'FAIL semester moved'; end if;
  raise notice 'ok  the semester is kept';
end $$;
-- A campus the size of Kwaluseni in one go.
insert into public.timetable_plans (id, campus_id, name) values ('00000000-0000-0000-0000-0000000011c2', 't11', 'Big');
select public.t_expect('3,000 sessions publish at once', :kadmin, $q$select public.publish_timetable('00000000-0000-0000-0000-0000000011c2',
  (select jsonb_agg(jsonb_build_object('code', 'BIG' || g, 'day', 'Monday', 'start_time', '08:00', 'end_time', '08:50', 'programme_id', '00000000-0000-0000-0000-0000000011a1')) from generate_series(1, 3000) g), '[]', '{}')$q$, 'rows:1');
update public.staff set campus_id = 'kwaluseni' where user_id = '00000000-0000-0000-0000-00000000000b';
delete from public.modules where campus_id = 't11';
