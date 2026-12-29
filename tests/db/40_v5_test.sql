-- Assertions for migration 005: levels, group and staff timetables with approval,
-- study plan, official documents. Runs after 10 and 20 and reuses t_expect().
\set ON_ERROR_STOP on

\set kadmin '''00000000-0000-0000-0000-00000000000b'''
\set ladmin '''00000000-0000-0000-0000-00000000000c'''
\set lect   '''00000000-0000-0000-0000-00000000000d'''
\set nobody '''00000000-0000-0000-0000-00000000000e'''

select public.t_expect('schema version is 5 or later', null, $q$select 1 where public.app_schema_version() >= 5$q$, 'rows:1');

-- 1. Levels are worked out from programme names (the same statements the migration runs).
insert into public.programmes (name, campus_id) values
  ('B.Nursing Science Completion (IDE)', 'mbabane'),
  ('Post-Diploma Certificate in Midwifery Science', 'mbabane'),
  ('Diploma in Education', 'kwaluseni'),
  ('P.G.C.E.', 'kwaluseni'),
  ('M.Sc. Computer Science', 'kwaluseni'),
  ('Ph.D. in Education', 'kwaluseni'),
  ('Bachelor of Science', 'kwaluseni'),
  ('B.Sc. Environmental Management and Water Resources', 'mbabane'),
  ('B.A. Social Sciences', 'kwaluseni');
update public.programmes set level = 'ide'           where level = 'undergraduate' and name ~* '\mIDE\M';
update public.programmes set level = 'certificate'   where level = 'undergraduate' and name ~* 'certificate';
update public.programmes set level = 'diploma'       where level = 'undergraduate' and name ~* 'diploma';
update public.programmes set level = 'postgraduate' where level = 'undergraduate' and name ~* '(\mp\.?g\.?c\.?e\M|\mpostgraduate)';
update public.programmes set level = 'masters'       where level = 'undergraduate' and name ~* '(^m\.|\mmaster)';
update public.programmes set level = 'phd'           where level = 'undergraduate' and name ~* '\m(ph\.?d|doctor)';
do $$
declare wrong text;
begin
  select string_agg(name || '=' || level, '; ') into wrong from public.programmes p
  where (name, level) not in (
    values ('B.Nursing Science Completion (IDE)', 'ide'), ('Post-Diploma Certificate in Midwifery Science', 'certificate'),
           ('Diploma in Education', 'diploma'), ('P.G.C.E.', 'postgraduate'), ('M.Sc. Computer Science', 'masters'),
           ('Ph.D. in Education', 'phd'), ('Bachelor of Science', 'undergraduate'),
           ('B.Sc. Environmental Management and Water Resources', 'undergraduate'), ('B.A. Social Sciences', 'undergraduate'),
           ('B.Sc. Computer Science', 'undergraduate'), ('Bachelor of Commerce', 'undergraduate'))
    and name in ('B.Nursing Science Completion (IDE)', 'Post-Diploma Certificate in Midwifery Science', 'Diploma in Education', 'P.G.C.E.',
                 'M.Sc. Computer Science', 'Ph.D. in Education', 'Bachelor of Science', 'B.Sc. Environmental Management and Water Resources', 'B.A. Social Sciences');
  if wrong is not null then raise exception 'FAIL levels: %', wrong; end if;
  raise notice 'ok  levels are read from programme names';
end $$;
select public.t_expect('an unknown level is refused', :kadmin, $q$update public.programmes set level = 'kindergarten' where name = 'P.G.C.E.'$q$, 'error:23514');
select public.t_expect('admin sets a level', :kadmin, $q$update public.programmes set level = 'postgraduate' where name = 'Diploma in Education'$q$, 'rows:1');

-- 2. Group and staff timetables
select public.t_expect('lecturer proposes a group', :lect,
  $q$insert into public.programmes (name, campus_id, kind, status, level) values ('Debate Society', 'kwaluseni', 'group', 'pending', 'undergraduate')$q$, 'rows:1');
select public.t_expect('lecturer cannot publish a group directly', :lect,
  $q$insert into public.programmes (name, campus_id, kind, status) values ('Pushy Group', 'kwaluseni', 'group', 'approved')$q$, 'error:42501');
select public.t_expect('lecturer cannot add a degree programme', :lect,
  $q$insert into public.programmes (name, campus_id, kind, status) values ('Sneaky Degree', 'kwaluseni', 'course', 'pending')$q$, 'error:42501');
select public.t_expect('someone with no role cannot propose', :nobody,
  $q$insert into public.programmes (name, campus_id, kind, status) values ('Nobody Group', 'kwaluseni', 'group', 'pending')$q$, 'error:42501');
select public.t_expect('a luyengo admin cannot propose for kwaluseni', :ladmin,
  $q$insert into public.programmes (name, campus_id, kind, status) values ('Wrong Campus', 'kwaluseni', 'group', 'pending')$q$, 'error:42501');
select public.t_expect('a kwaluseni admin can add a staff timetable directly', :kadmin,
  $q$insert into public.programmes (name, campus_id, kind, status) values ('Dr Dlamini (staff)', 'kwaluseni', 'staff', 'approved')$q$, 'rows:1');

select public.t_expect('students do not see a pending group', null, $q$select * from public.programmes where name = 'Debate Society'$q$, 'rows:0');
select public.t_expect('another account does not see it', :nobody, $q$select * from public.programmes where name = 'Debate Society'$q$, 'rows:0');
select public.t_expect('the author sees it', :lect, $q$select * from public.programmes where name = 'Debate Society'$q$, 'rows:1');
select public.t_expect('the campus admin sees it', :kadmin, $q$select * from public.programmes where name = 'Debate Society'$q$, 'rows:1');
select public.t_expect('students see approved staff timetables', null, $q$select * from public.programmes where name = 'Dr Dlamini (staff)'$q$, 'rows:1');
select public.t_expect('students still see degree programmes', null, $q$select * from public.programmes where name = 'Bachelor of Science'$q$, 'rows:1');

-- Every module names its lecturer
select public.t_expect('a module without a lecturer is refused', :lect,
  $q$insert into public.modules (code, day, start_time, campus_id, programme_id) select 'DEB101', 'Friday', '16:00', 'kwaluseni', id from public.programmes where name = 'Debate Society'$q$, 'error:23514');
select public.t_expect('a blank lecturer is refused', :lect,
  $q$insert into public.modules (code, day, start_time, campus_id, programme_id, lecturer) select 'DEB101', 'Friday', '16:00', 'kwaluseni', id, '   ' from public.programmes where name = 'Debate Society'$q$, 'error:23514');
select public.t_expect('the author adds a module with its lecturer', :lect,
  $q$insert into public.modules (code, day, start_time, end_time, venue, campus_id, programme_id, lecturer) select 'DEB101', 'Friday', '16:00', '16:50', 'G.005', 'kwaluseni', id, 'Mr S. Nkosi' from public.programmes where name = 'Debate Society'$q$, 'rows:1');
select public.t_expect('the author cannot add to a degree programme', :lect,
  $q$insert into public.modules (code, day, start_time, campus_id, programme_id, lecturer) select 'DEB101', 'Friday', '16:00', 'kwaluseni', id, 'Mr S. Nkosi' from public.programmes where name = 'Bachelor of Science'$q$, 'error:42501');
-- The group's id is looked up first: this account can't see the group, so selecting it here would insert nothing and test nothing.
select id as debate_id from public.programmes where name = 'Debate Society' \gset
select public.t_expect('another account cannot add to the group', :nobody,
  format($q$insert into public.modules (code, day, start_time, campus_id, programme_id, lecturer) values ('DEB102', 'Friday', '17:00', 'kwaluseni', %L, 'x')$q$, :'debate_id'), 'error:42501');
select public.t_expect('degree modules need no lecturer', :kadmin,
  $q$insert into public.modules (code, day, start_time, campus_id, programme_id) select 'BSC999', 'Monday', '08:00', 'kwaluseni', id from public.programmes where name = 'Bachelor of Science'$q$, 'rows:1');
select public.t_expect('the lecturer cannot be cleared later', :kadmin,
  $q$update public.modules set lecturer = null where code = 'DEB101'$q$, 'error:23514');

-- Approval
select public.t_expect('the author cannot approve their own group', :lect, $q$update public.programmes set status = 'approved' where name = 'Debate Society'$q$, 'error:42501');
select public.t_expect('the author can rename it while pending', :lect, $q$update public.programmes set note = 'Fridays after class' where name = 'Debate Society'$q$, 'rows:1');
select public.t_expect('a luyengo admin cannot approve it', :ladmin, $q$update public.programmes set status = 'approved' where name = 'Debate Society'$q$, 'rows:0');
select public.t_expect('the kwaluseni admin approves it', :kadmin, $q$update public.programmes set status = 'approved' where name = 'Debate Society'$q$, 'rows:1');
select public.t_expect('students now see it', null, $q$select * from public.programmes where name = 'Debate Society'$q$, 'rows:1');
select public.t_expect('the author can no longer edit it', :lect, $q$update public.programmes set note = 'changed' where name = 'Debate Society'$q$, 'rows:0');
select public.t_expect('the author cannot add modules once approved', :lect,
  $q$insert into public.modules (code, day, start_time, campus_id, programme_id, lecturer) select 'DEB102', 'Friday', '17:00', 'kwaluseni', id, 'Mr S. Nkosi' from public.programmes where name = 'Debate Society'$q$, 'error:42501');
select public.t_expect('the author cannot remove modules once approved', :lect, $q$delete from public.modules where code = 'DEB101'$q$, 'rows:0');
select public.t_expect('the author cannot delete an approved group', :lect, $q$delete from public.programmes where name = 'Debate Society'$q$, 'rows:0');
select public.t_expect('the admin adds a module to an approved group', :kadmin,
  $q$insert into public.modules (code, day, start_time, campus_id, programme_id, lecturer) select 'DEB102', 'Friday', '17:00', 'kwaluseni', id, 'Mr S. Nkosi' from public.programmes where name = 'Debate Society'$q$, 'rows:1');

-- Rejection and withdrawal
select public.t_expect('lecturer proposes a second group', :lect,
  $q$insert into public.programmes (name, campus_id, kind, status) values ('Chess Club', 'kwaluseni', 'group', 'pending')$q$, 'rows:1');
select public.t_expect('the author fills it in', :lect,
  $q$insert into public.modules (code, day, start_time, campus_id, programme_id, lecturer) select 'CHS101', 'Monday', '15:00', 'kwaluseni', id, 'Ms T. Dube' from public.programmes where name = 'Chess Club'$q$, 'rows:1');
select public.t_expect('the admin rejects it', :kadmin, $q$update public.programmes set status = 'rejected' where name = 'Chess Club'$q$, 'rows:1');
select public.t_expect('students do not see a rejected group', null, $q$select * from public.programmes where name = 'Chess Club'$q$, 'rows:0');
select public.t_expect('the author still sees a rejected group', :lect, $q$select * from public.programmes where name = 'Chess Club'$q$, 'rows:1');
select public.t_expect('the author withdraws it', :lect, $q$delete from public.programmes where name = 'Chess Club'$q$, 'rows:1');
do $$ begin
  if exists (select 1 from public.modules where code = 'CHS101') then raise exception 'FAIL a withdrawn group left its modules behind'; end if;
  raise notice 'ok  withdrawing a group removes its modules';
end $$;

-- 3. Study plan
-- Since 004 a student saves through student_save() with a token. 30 ends signed out, so sign in again (60 uses this token too).
update public.t_tokens set token = public.student_sign_in('202300001', 'maizeriver1') ->> 'token' where who = 'new';
select public.t_expect('a student saves a study plan', null,
  $q$select 1 where jsonb_array_length(public.student_save((select token from public.t_tokens where who='new'), '{"id":"202300001","study_plan":[{"id":"a","title":"Revise CSC111","day":"Monday","start":"18:00","end":"19:30"}]}') #> '{student,study_plan}') = 1$q$, 'rows:1');
select public.t_expect('a study plan that is not a list is ignored', null,
  $q$select 1 where jsonb_array_length(public.student_save((select token from public.t_tokens where who='new'), '{"id":"202300001","study_plan":{"a":1}}') #> '{student,study_plan}') = 1$q$, 'rows:1');
select public.t_expect('a student cannot save more than 200 blocks', null,
  $q$select public.student_save((select token from public.t_tokens where who='new'), jsonb_build_object('id', '202300001', 'study_plan', (select jsonb_agg(g) from generate_series(1, 201) g)))$q$, 'error:22023');
select public.t_expect('the table itself refuses a plan that is not a list', :kadmin, $q$update public.students set study_plan = '{"a":1}' where id = '202100900'$q$, 'error:23514');
select public.t_expect('the table itself refuses more than 200 blocks', :kadmin,
  $q$update public.students set study_plan = (select jsonb_agg(jsonb_build_object('i', g)) from generate_series(1, 201) g) where id = '202100900'$q$, 'error:23514');
do $$ begin
  if (select jsonb_array_length(study_plan) from public.students where id = '202300001') is distinct from 1 then raise exception 'FAIL study plan not kept'; end if;
  raise notice 'ok  study plan kept';
end $$;

-- 4. Official documents
select public.t_expect('a campus admin records an official timetable', :kadmin,
  $q$insert into public.official_documents (campus_id, kind, title, semester, file_path, file_name, size_bytes) values ('kwaluseni', 'composite', 'Composite timetable', 'Semester 1 2026/2027', 'kwaluseni/composite.pdf', 'composite.pdf', 1234)$q$, 'rows:1');
select public.t_expect('a luyengo admin cannot record one for kwaluseni', :ladmin,
  $q$insert into public.official_documents (campus_id, kind, title, file_path, file_name) values ('kwaluseni', 'room', 'Rooms', 'kwaluseni/rooms.pdf', 'rooms.pdf')$q$, 'error:42501');
select public.t_expect('a lecturer cannot record one', :lect,
  $q$insert into public.official_documents (campus_id, kind, title, file_path, file_name) values ('kwaluseni', 'room', 'Rooms', 'kwaluseni/rooms.pdf', 'rooms.pdf')$q$, 'error:42501');
select public.t_expect('only the four kinds are accepted', :kadmin,
  $q$insert into public.official_documents (campus_id, kind, title, file_path, file_name) values ('kwaluseni', 'weekly', 'x', 'kwaluseni/x.pdf', 'x.pdf')$q$, 'error:23514');
select public.t_expect('students read official timetables', null, $q$select * from public.official_documents$q$, 'rows:1');
select public.t_expect('students cannot delete them', null, $q$delete from public.official_documents$q$, 'error:42501');
select public.t_expect('a luyengo admin cannot delete kwaluseni documents', :ladmin, $q$delete from public.official_documents$q$, 'rows:0');
select public.t_expect('the kwaluseni admin deletes one', :kadmin, $q$delete from public.official_documents$q$, 'rows:1');
