-- Assertions for migration 012: password rules, limits per connection, old sign-ins, changing a password.
\set ON_ERROR_STOP on
\set kadmin '''00000000-0000-0000-0000-00000000000b'''

select public.t_expect('schema version is 12 or later', null, $q$select 1 where public.app_schema_version() >= 12$q$, 'rows:1');
select public.t_expect('7 characters are too few', null, $q$select 1 where public.student_sign_in('220000001', 'maize12') ->> 'error' = 'short_password'$q$, 'rows:1');
select public.t_expect('a common password is refused', null, $q$select 1 where public.student_sign_in('220000001', 'Password123!') ->> 'error' = 'easy_password'$q$, 'rows:1');
select public.t_expect('so is counting', null, $q$select 1 where public.student_sign_in('220000001', '12345678') ->> 'error' = 'easy_password'$q$, 'rows:1');
select public.t_expect('and one letter over and over', null, $q$select 1 where public.student_sign_in('220000001', 'aaaaaaaa') ->> 'error' = 'easy_password'$q$, 'rows:1');
select public.t_expect('and the student number', null, $q$select 1 where public.student_sign_in('220000001', 'x220000001') ->> 'error' = 'password_has_number'$q$, 'rows:1');
select public.t_expect('no account was made', null, $q$select 1 where public.student_gate('220000001') ->> 'status' = 'new'$q$, 'rows:1');
select public.t_expect('an ordinary password is fine', null, $q$select 1 where public.student_sign_in('220000001', 'maizeriver1') ? 'token'$q$, 'rows:1');

-- A password from before the rules.
update public.student_credentials set password_hash = extensions.crypt('old123', extensions.gen_salt('bf', 8)) where student_id = '220000001';
select public.t_expect('an old short password still signs in', null, $q$select 1 where public.student_sign_in('220000001', 'old123') ? 'token'$q$, 'rows:1');
delete from public.student_sessions where student_id = '220000001';

-- Nobody reaches the working parts directly.
select public.t_expect('the limits cannot be read', null, $q$select * from public.sign_in_attempts$q$, 'error:42501');
select public.t_expect('nor the salt, by an admin', :kadmin, $q$select * from public.sign_in_salt$q$, 'error:42501');
select public.t_expect('nor cleared', null, $q$delete from public.sign_in_attempts$q$, 'error:42501');
select public.t_expect('the uncounted status check is closed', null, $q$select public.student_account_status('220000001')$q$, 'error:42501');
select public.t_expect('attempts cannot be noted from outside', null, $q$select public.note_attempt('wrong')$q$, 'error:42501');

-- One connection.
create function public.t_from(p_headers text) returns void language sql as $$ select set_config('request.headers', p_headers, false) $$;
do $$ begin if exists (select 1 from public.sign_in_attempts) then raise exception 'FAIL counted without an address'; end if; raise notice 'ok  no address, no limit'; end $$;
select public.t_from('{"cf-connecting-ip":"10.0.0.1","x-forwarded-for":"1.1.1.1"}');
select public.student_sign_in('220000001', 'guess001');
do $$ begin
  if (select count(*) from public.sign_in_attempts where kind = 'wrong' and attempts = 1) <> 1 then raise exception 'FAIL a wrong password was not counted'; end if;
  if exists (select 1 from public.sign_in_attempts where source like '%10.0.0.1%') then raise exception 'FAIL the address is stored'; end if;
  raise notice 'ok  a wrong password is counted, without the address';
end $$;
update public.sign_in_attempts set attempts = 600;
select public.t_expect('at the limit even the right password waits', null, $q$select 1 where public.student_sign_in('220000001', 'old123') ->> 'error' = 'slow_down'$q$, 'rows:1');
select public.t_from('{"cf-connecting-ip":"10.0.0.1","x-forwarded-for":"9.9.9.9"}');
select public.t_expect('a made-up forwarded address does not help', null, $q$select 1 where public.student_sign_in('220000001', 'old123') ->> 'error' = 'slow_down'$q$, 'rows:1');
select public.t_from('{"cf-connecting-ip":"10.0.0.2"}');
select public.t_expect('other connections are not held up', null, $q$select 1 where public.student_sign_in('220000001', 'old123') ? 'token'$q$, 'rows:1');
select public.t_from('{"cf-connecting-ip":"10.0.0.1"}');
update public.sign_in_attempts set started = started - interval '15 minutes';
select public.t_expect('after a quarter of an hour it works again', null, $q$select 1 where public.student_sign_in('220000001', 'old123') ? 'token'$q$, 'rows:1');

select public.t_from('{"cf-connecting-ip":"2001:db8:1:2::1"}');
select public.student_gate('220009999');
select public.t_from('{"cf-connecting-ip":"2001:db8:1:2:ffff::9"}');
select public.student_gate('220009998');
do $$ begin if (select max(attempts) from public.sign_in_attempts where kind = 'lookup') <> 2 then raise exception 'FAIL IPv6 addresses of one home counted apart'; end if; raise notice 'ok  one home counts as one connection'; end $$;
select public.student_gate('220000001');
do $$ begin if (select max(attempts) from public.sign_in_attempts where kind = 'lookup') <> 2 then raise exception 'FAIL a real number counted'; end if; raise notice 'ok  looking up a real number is not counted'; end $$;
update public.sign_in_attempts set attempts = 5000 where kind = 'lookup';
select public.t_expect('listing numbers is stopped', null, $q$select public.student_gate('220009997')$q$, 'error:PT429');
select public.student_sign_in('220000002', 'maizeriver1');
do $$ begin if (select attempts from public.sign_in_attempts where kind = 'signup') <> 1 then raise exception 'FAIL a sign-up was not counted'; end if; raise notice 'ok  a sign-up is counted'; end $$;
update public.sign_in_attempts set attempts = 1500 where kind = 'signup';
select public.t_expect('making accounts is stopped', null, $q$select 1 where public.student_sign_in('220000003', 'maizeriver1') ->> 'error' = 'slow_down'$q$, 'rows:1');
select public.t_expect('while those with one still get in', null, $q$select 1 where public.student_sign_in('220000002', 'maizeriver1') ? 'token'$q$, 'rows:1');
select public.t_from('');

-- Old sign-ins, and changing a password.
create table public.t_v12 (who text, val text);
insert into public.t_v12 select 'here', public.student_sign_in('220000002', 'maizeriver1') ->> 'token';
insert into public.t_v12 select 'there', public.student_sign_in('220000002', 'maizeriver1') ->> 'token';
insert into public.t_v12 select 'someone', public.student_sign_in('220000001', 'old123') ->> 'token';
grant select on public.t_v12 to anon;
select public.t_expect('a wrong current password changes nothing', null, $q$select 1 where public.change_student_password((select val from public.t_v12 where who = 'here'), 'guess001', 'goatmountain4') ->> 'error' = 'wrong_password'$q$, 'rows:1');
select public.t_expect('nor does an easy new one', null, $q$select 1 where public.change_student_password((select val from public.t_v12 where who = 'here'), 'maizeriver1', 'password1') ->> 'error' = 'easy_password'$q$, 'rows:1');
select public.t_expect('nor a made-up sign-in', null, $q$select 1 where public.change_student_password('nope', 'maizeriver1', 'goatmountain4') ->> 'error' = 'signed_out'$q$, 'rows:1');
select public.t_expect('the student changes it', null, $q$select 1 where public.change_student_password((select val from public.t_v12 where who = 'here'), 'maizeriver1', 'goatmountain4') = '{}'$q$, 'rows:1');
select public.t_expect('this device stays signed in', null, $q$select 1 where public.student_get((select val from public.t_v12 where who = 'here')) ? 'student'$q$, 'rows:1');
select public.t_expect('the other one does not', null, $q$select 1 where public.student_get((select val from public.t_v12 where who = 'there')) ->> 'error' = 'signed_out'$q$, 'rows:1');
select public.t_expect('the old password is gone', null, $q$select 1 where public.student_sign_in('220000002', 'maizeriver1') ->> 'error' = 'wrong_password'$q$, 'rows:1');
update public.student_sessions set last_used_at = now() - interval '119 days' where student_id = '220000002';
select public.t_expect('119 days away is fine', null, $q$select 1 where public.student_get((select val from public.t_v12 where who = 'here')) ? 'student'$q$, 'rows:1');
update public.student_sessions set last_used_at = now() - interval '121 days' where student_id = '220000002';
select public.t_expect('121 days is not', null, $q$select 1 where public.student_get((select val from public.t_v12 where who = 'here')) ->> 'error' = 'signed_out'$q$, 'rows:1');
insert into public.t_v12 select 'back', public.student_sign_in('220000002', 'goatmountain4') ->> 'token';
select public.t_expect('signing out everywhere', null, $q$select public.student_sign_out_all((select val from public.t_v12 where who = 'back'))$q$, 'rows:1');
do $$ begin
  if exists (select 1 from public.student_sessions where student_id = '220000002') then raise exception 'FAIL still signed in'; end if;
  if not exists (select 1 from public.student_sessions where student_id = '220000001') then raise exception 'FAIL someone else was signed out'; end if;
  raise notice 'ok  ends every sign-in of that student and nobody else';
end $$;
