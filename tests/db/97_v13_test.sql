-- Assertions for migration 013: opening the app with one request, and limits on what strangers can store.
\set ON_ERROR_STOP on
\set kadmin '''00000000-0000-0000-0000-00000000000b'''

select public.t_expect('schema version is 13 or later', null, $q$select 1 where public.app_schema_version() >= 13$q$, 'rows:1');
insert into public.campuses (id, name) values ('t13', 'Thirteen') on conflict do nothing;
insert into public.campus_settings (campus_id, semester, semester_version) values ('t13', 'Semester 1', 1) on conflict do nothing;
insert into public.programmes (id, name, campus_id, kind, status) values
  ('00000000-0000-0000-0000-0000000013a1', 'B.Sc. Thirteen', 't13', 'course', 'approved'), ('00000000-0000-0000-0000-0000000013a2', 'Secret group', 't13', 'group', 'pending');
insert into public.modules (id, code, day, start_time, end_time, venue, lecturer, programme_id, campus_id) values
  ('00000000-0000-0000-0000-0000000013b1', 'AAA113', 'Monday', '08:00', '08:50', 'A', null, '00000000-0000-0000-0000-0000000013a1', 't13'),
  ('00000000-0000-0000-0000-0000000013b2', 'HID113', 'Monday', '09:00', '09:50', 'A', 'X', '00000000-0000-0000-0000-0000000013a2', 't13');
create table public.t_v13 (who text, val json);
grant select, insert on public.t_v13 to anon;

select public.t_expect('a visitor opens the app', null, $q$insert into public.t_v13 select 'first', public.app_start('t13')$q$, 'rows:1');
do $$ declare j json := (select val from public.t_v13 where who = 'first'); begin
  if j #>> '{core,modules,0,code}' <> 'AAA113' or json_array_length(j #> '{core,modules}') <> 1 then raise exception 'FAIL classes: %', j #> '{core,modules}'; end if;
  if json_array_length(j #> '{core,programmes}') <> 1 or j::text like '%Secret group%' or j::text like '%HID113%' then raise exception 'FAIL a group waiting for approval got out'; end if;
  if j #>> '{core,settings,semester}' <> 'Semester 1' or j #>> '{semester,semester}' <> 'Semester 1' then raise exception 'FAIL settings'; end if;
  if (j ->> 'schema')::int < 13 or j ->> 'campuses' not like '%Thirteen%' then raise exception 'FAIL campuses'; end if;
  raise notice 'ok  the whole campus in one answer, without groups waiting for approval';
end $$;
create function public.t_again(expect_core boolean, expect_news boolean, what text) returns void language plpgsql as $$
declare j json; o json := (select val from public.t_v13 where who = 'first'); begin
  j := public.app_start('t13', (o ->> 'core_version')::bigint, (o ->> 'news_version')::bigint);
  if (j ->> 'core' is not null) <> expect_core or (j ->> 'news' is not null) <> expect_news then raise exception 'FAIL %: core %, news %', what, j ->> 'core' is not null, j ->> 'news' is not null; end if;
  raise notice 'ok  %', what;
  update public.t_v13 set val = json_build_object('core_version', j ->> 'core_version', 'news_version', j ->> 'news_version', 'core', j -> 'core', 'news', j -> 'news') where who = 'first';
end $$;
select public.t_again(false, false, 'nothing changed: nothing is sent');
insert into public.class_notices (campus_id, code, kind, notice_date, delay_minutes) values ('t13', 'AAA113', 'late', current_date, 15);
select public.t_again(false, true, 'a notice sends the news, not the timetable');
update public.modules set venue = 'B' where code = 'AAA113';
select public.t_again(true, false, 'a moved class sends the timetable, not the news');
do $$ begin if (select val #>> '{core,modules,0,venue}' from public.t_v13 where who = 'first') <> 'B' then raise exception 'FAIL an old copy was sent'; end if; raise notice 'ok  with the new room'; end $$;
delete from public.modules where code = 'AAA113';
select public.t_again(true, false, 'a removed class too');
do $$ begin
  update public.programmes set status = 'approved' where name = 'Secret group';
  if public.app_start('t13') #>> '{core,modules,0,code}' <> 'HID113' then raise exception 'FAIL an approved group is missing'; end if;
  if public.app_start('t13', p_light => true) ->> 'core' is not null then raise exception 'FAIL light sent the timetable'; end if;
  if public.app_start('nowhere') ->> 'core' is not null then raise exception 'FAIL unknown campus'; end if;
  raise notice 'ok  approved groups appear, light leaves the timetable out, an unknown campus is empty';
end $$;
-- Writes that change nothing must not make every phone and the database work.
create table public.t_versions as select sum(core_version + news_version) n from public.campus_feed;
select public.t_expect('a stranger may not even try to delete classes', null, $q$delete from public.modules$q$, 'error:42501');
select public.t_expect('a login without a role deletes nothing', '00000000-0000-0000-0000-0000000013ff', $q$delete from public.modules$q$, 'rows:0');
update public.modules set venue = 'Z' where code = 'NOPE999';
do $$ begin if (select sum(core_version + news_version) from public.campus_feed) <> (select n from public.t_versions) then raise exception 'FAIL an empty write moved the version'; end if; raise notice 'ok  an empty write moves nothing'; end $$;
select public.t_expect('the copy cannot be read directly', null, $q$select * from public.campus_feed$q$, 'error:42501');
select public.t_expect('nor changed by an admin', :kadmin, $q$update public.campus_feed set body = '{}'$q$, 'error:42501');
select public.t_expect('nor rebuilt from outside', null, $q$select public.build_campus_feed('t13')$q$, 'error:42501');

-- Reminder addresses.
create function public.t_push(p text) returns text language sql as $$
  select format('select public.save_push_subscription(%L, %L, %L, ''t13'', null, ''{}'')', p, repeat('k', 87), repeat('a', 22)) $$;
do $$ declare bad text; good text; begin
  foreach bad in array array['https://evil.example/x', 'https://fcm.googleapis.com.evil.example/x', 'https://fcm.googleapis.com@evil.example/x', 'https://evilfcm.googleapis.com/x',
    'https://evil.example/fcm.googleapis.com/', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com:22/x', 'https://127.0.0.1/x', 'https://evil.example#.push.apple.com/', E'https://evil.example\nhttps://fcm.googleapis.com/'] loop
    begin execute public.t_push(bad); raise exception 'FAIL accepted %', bad using errcode = 'ZZ001'; exception when sqlstate '22023' then null; end;
  end loop;
  foreach good in array array['https://fcm.googleapis.com/fcm/send/a:b-c', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-par02p.notify.windows.com/w/?token=x', 'https://web.push.apple.com/x'] loop
    execute public.t_push(good);
  end loop;
  raise notice 'ok  only browsers'' own notification services';
end $$;

-- The size of a record.
insert into public.t_v13 select 'me', public.student_sign_in('230000001', 'maizeriver1')::json;
do $$ declare t text := (select val ->> 'token' from public.t_v13 where who = 'me'); f text; begin
  foreach f in array array['tasks', 'study_plan', 'history'] loop
    begin perform public.student_save(t, jsonb_build_object('id', '230000001', f, jsonb_build_array(repeat('x', 200000)))); raise exception 'FAIL % saved', f using errcode = 'ZZ001';
    exception when sqlstate '22023' then null; end;
  end loop;
  begin perform public.student_save(t, jsonb_build_object('id', '230000001', 'extras', jsonb_build_object('a', repeat('x', 200000)))); raise exception 'FAIL extras saved' using errcode = 'ZZ001';
  exception when sqlstate '22023' then null; end;
  if not public.student_save(t, jsonb_build_object('id', '230000001', 'tasks', jsonb_build_array(jsonb_build_object('t', repeat('x', 5000))))) ? 'student' then raise exception 'FAIL an ordinary record was refused'; end if;
  raise notice 'ok  huge records are refused, ordinary ones are saved';
end $$;
