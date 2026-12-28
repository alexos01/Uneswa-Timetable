-- Assertions for migration 009: who is due a reminder this minute. (One-time codes are checked in 30.)
\set ON_ERROR_STOP on
\set kadmin '''00000000-0000-0000-0000-00000000000b'''

select public.t_expect('schema version is 9 or later', null, $q$select 1 where public.app_schema_version() >= 9$q$, 'rows:1');
select public.t_expect('students cannot list who is due', null, $q$select * from public.due_push_subscriptions()$q$, 'error:42501');
select public.t_expect('nor can admins', :kadmin, $q$select * from public.due_push_subscriptions()$q$, 'error:42501');

-- Monday 4 January 2027 on the campus clock (UTC+2): a class at 08:00, reminders 10 minutes before.
delete from public.push_subscriptions;
insert into public.modules (id, code, day, start_time, campus_id, programme_id) select '00000000-0000-0000-0000-0000000000d1', 'DUE101', 'Monday', '08:00', 'kwaluseni', id from public.programmes where name = 'B.Sc. Computer Science';
insert into public.push_subscriptions (endpoint, p256dh, auth, campus_id, module_ids, codes, minutes_before, reminders) values
  ('https://push.test/ten',  'k', 'a', 'kwaluseni', '{00000000-0000-0000-0000-0000000000d1}', '{DUE101}', 10, true),
  ('https://push.test/five', 'k', 'a', 'kwaluseni', '{00000000-0000-0000-0000-0000000000d1}', '{DUE101}', 5, true),
  ('https://push.test/off',  'k', 'a', 'kwaluseni', '{00000000-0000-0000-0000-0000000000d1}', '{DUE101}', 10, false),
  ('https://push.test/none', 'k', 'a', 'kwaluseni', '{}', '{}', 10, true);
create function public.t_due(at timestamptz, expected text) returns void language plpgsql as $$
declare got text := (select coalesce(string_agg(replace(endpoint, 'https://push.test/', ''), ',' order by endpoint), '') from public.due_push_subscriptions(at));
begin
  if got <> expected then raise exception 'FAIL due at % : expected "%", got "%"', at, expected, got; end if;
  raise notice 'ok  due at %: %', at, expected;
end $$;
select public.t_due('2027-01-04 07:50+02', 'ten');
select public.t_due('2027-01-04 07:55+02', 'five');
select public.t_due('2027-01-04 07:51+02', '');
select public.t_due('2027-01-05 07:50+02', '');
insert into public.class_notices (campus_id, code, kind, notice_date, delay_minutes) values ('kwaluseni', 'DUE101', 'late', '2027-01-04', 15);
select public.t_due('2027-01-04 08:05+02', 'ten');
insert into public.class_notices (campus_id, code, kind, notice_date, start_time) values ('kwaluseni', 'DUE101', 'test', '2027-01-05', '14:00');
select public.t_due('2027-01-05 13:50+02', 'ten');
select public.t_due('2027-01-05 13:55+02', 'five');
