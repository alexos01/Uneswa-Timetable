-- Assertions for migration 010: the school register and its switch.
\set ON_ERROR_STOP on
\set super  '''00000000-0000-0000-0000-00000000000a'''
\set kadmin '''00000000-0000-0000-0000-00000000000b'''
\set ladmin '''00000000-0000-0000-0000-00000000000c'''
\set lect   '''00000000-0000-0000-0000-00000000000d'''

create table public.t_reg (who text, val text);
grant all on public.t_reg to anon, authenticated;
select public.t_expect('schema version is 10 or later', null, $q$select 1 where public.app_schema_version() >= 10$q$, 'rows:1');

-- Off: sign-up works as before.
select public.t_expect('the switch starts off', :super, $q$select 1 where public.school_register_summary() ->> 'enforced' = 'false'$q$, 'rows:1');
select public.t_expect('while off anyone signs up', null, $q$insert into public.t_reg select 'early', public.student_sign_in('210000001', 'maizeriver1') ->> 'token'$q$, 'rows:1');
select public.t_expect('and a stranger can take a classmate''s number', null, $q$insert into public.t_reg select 'fake', public.student_sign_in('210000002', 'maizeriver1') ->> 'token'$q$, 'rows:1');
select public.t_expect('while off the gate asks for no proof', null, $q$select 1 where public.student_gate('210000009') = '{"status":"new","proof":null}'$q$, 'rows:1');
select public.t_expect('an empty list cannot be switched on', :super, $q$select public.set_school_access(true)$q$, 'error:22023');

-- Who may do what.
select public.t_expect('anon cannot read the register', null, $q$select * from public.school_register$q$, 'error:42501');
select public.t_expect('super admins cannot read it directly', :super, $q$select * from public.school_register$q$, 'error:42501');
select public.t_expect('nobody flips the switch directly', :super, $q$update public.school_access set enforced = true$q$, 'error:42501');
select public.t_expect('anon cannot import', null, $q$select public.import_school_register('[]')$q$, 'error:42501');
select public.t_expect('campus admins cannot import', :kadmin, $q$select public.import_school_register('[]')$q$, 'error:42501');
select public.t_expect('campus admins cannot flip the switch', :kadmin, $q$select public.set_school_access(true)$q$, 'error:42501');
select public.t_expect('lecturers cannot see the numbers', :lect, $q$select public.school_register_summary()$q$, 'error:42501');
select public.t_expect('lecturers cannot look students up', :lect, $q$select public.school_register_lookup('210000001')$q$, 'error:42501');
select public.t_expect('the proof check is not callable', null, $q$select public.check_school_proof('210000001', 'x')$q$, 'error:42501');

select public.t_expect('a super admin imports the list', :super, $q$insert into public.t_reg select 'import', public.import_school_register('[
  {"student_number":"210000001","full_name":"Early Bird","campus":"Kwaluseni","proof":"9901 0161 00001"},
  {"student_number":"210000002","full_name":"Real Owner","campus":"kwaluseni","proof":"9901016100002"},
  {"student_number":"210000003","full_name":"New Person","campus":"luyengo","proof":"9901016100003"},
  {"student_number":"210000004","full_name":"No Detail","campus":"kwaluseni"},
  {"student_number":"210000005","full_name":"Gone Away","status":"left","proof":"9901016100005"},
  {"student_number":"x"}, {"student_number":"210000006","campus":"Atlantis"}, {"student_number":"210000007","status":"maybe"}
]', '00000000-0000-0000-0000-0000000000e1')::text$q$, 'rows:1');
do $$ declare v jsonb := (select val::jsonb from public.t_reg where who = 'import'); begin
  if v->>'saved' <> '5' or jsonb_array_length(v->'skipped') <> 3 then raise exception 'FAIL import result %', v; end if;
  if exists (select 1 from public.school_register where proof_hash like '%9901%' or proof_hash not like '$2%') then raise exception 'FAIL proof is not hashed'; end if;
  raise notice 'ok  5 saved, 3 bad rows reported, details hashed';
end $$;
select public.t_expect('importing changes nothing while off', null, $q$select 1 where public.student_get((select val from public.t_reg where who='fake')) ? 'student'$q$, 'rows:1');

-- On.
select public.t_expect('a super admin switches it on', :super, $q$select public.set_school_access(true, 'National ID')$q$, 'rows:1');
select public.t_expect('a number not on the list is refused', null, $q$select 1 where public.student_sign_in('219999999', 'maizeriver1') ->> 'error' = 'not_registered'$q$, 'rows:1');
select public.t_expect('a student who left is refused', null, $q$select 1 where public.student_sign_in('210000005', 'maizeriver1', p_proof => '9901016100005') ->> 'error' = 'not_registered'$q$, 'rows:1');
select public.t_expect('the gate says so before a password is typed', null, $q$select 1 where public.student_gate('219999999') ->> 'status' = 'not_registered'$q$, 'rows:1');
select public.t_expect('the gate asks a new student for the detail', null, $q$select 1 where public.student_gate('210000003') = '{"status":"new","proof":"National ID"}'$q$, 'rows:1');
select public.t_expect('being on the list is not enough', null, $q$select 1 where public.student_sign_in('210000003', 'maizeriver1') ->> 'error' = 'proof_required'$q$, 'rows:1');
select public.t_expect('a wrong detail is refused', null, $q$select 1 where public.student_sign_in('210000003', 'maizeriver1', p_proof => '1234') ->> 'attempts_left' = '4'$q$, 'rows:1');
select public.t_expect('refused sign-ups leave no account', null, $q$select 1 where public.student_gate('210000003') ->> 'status' = 'new'$q$, 'rows:1');
select public.t_expect('the right detail signs up, with the school''s name and campus', null, $q$select 1 where public.student_sign_in('210000003', 'maizeriver1', 'Typed Name', 'kwaluseni', p_proof => '9901-0161-00003') -> 'student' @> '{"name":"New Person","campus_id":"luyengo"}'$q$, 'rows:1');
select public.t_expect('after that the password is enough', null, $q$select 1 where public.student_sign_in('210000003', 'maizeriver1') ? 'token'$q$, 'rows:1');

-- Accounts from before the switch.
select public.t_expect('old sign-ins stop until proved', null, $q$select 1 where public.student_get((select val from public.t_reg where who='early')) ->> 'error' = 'signed_out'$q$, 'rows:1');
select public.t_expect('the owner is asked once', null, $q$select 1 where public.student_sign_in('210000001', 'maizeriver1') ->> 'error' = 'proof_required'$q$, 'rows:1');
select public.t_expect('and gets back in', null, $q$select 1 where public.student_sign_in('210000001', 'maizeriver1', p_proof => '9901016100001') ? 'token'$q$, 'rows:1');
do $$ begin perform public.student_sign_in('210000002', 'maizeriver1', p_proof => '000' || i) from generate_series(1, 4) i; end $$;
select public.t_expect('a fake account cannot guess its way in', null, $q$select 1 where public.student_sign_in('210000002', 'maizeriver1', p_proof => '0005') ->> 'error' = 'proof_locked'$q$, 'rows:1');
select public.t_expect('not even with the right detail while locked', null, $q$select 1 where public.student_sign_in('210000002', 'maizeriver1', p_proof => '9901016100002') ->> 'error' = 'proof_locked'$q$, 'rows:1');

-- Help from an admin: a code replaces the detail.
select public.t_expect('with no detail on the list the student goes to an admin', null, $q$select 1 where public.student_sign_in('210000004', 'maizeriver1', p_proof => 'x') ->> 'error' = 'ask_admin'$q$, 'rows:1');
select public.t_expect('another campus sees nothing', :ladmin, $q$select 1 where public.school_register_lookup('210000004') is null$q$, 'rows:1');
select public.t_expect('another campus cannot give a code', :ladmin, $q$select public.issue_student_code('210000004')$q$, 'error:42501');
select public.t_expect('the campus admin finds the student', :kadmin, $q$select 1 where public.school_register_lookup('210000004') @> '{"full_name":"No Detail","has_proof":false,"account":"new"}'$q$, 'rows:1');
select public.t_expect('and gives a code', :kadmin, $q$insert into public.t_reg select 'code', public.issue_student_code('210000004')$q$, 'rows:1');
select public.t_expect('the code signs them up', null, $q$insert into public.t_reg select 'coded', public.student_sign_in('210000004', 'maizeriver1', p_code => (select val from public.t_reg where who='code')) ->> 'token'$q$, 'rows:1');
select public.t_expect('and their sign-in works', null, $q$select 1 where public.student_get((select val from public.t_reg where who='coded')) ? 'student'$q$, 'rows:1');
select public.t_expect('no code for a number not on the list', :kadmin, $q$select public.issue_student_code('219999999')$q$, 'error:42501');

-- A new full list, sent by the university's own server.
set request.jwt.claims = '{"role":"service_role"}';
do $$ declare s uuid := '00000000-0000-0000-0000-0000000000e2'; begin
  perform public.import_school_register('[{"student_number":"210000001"},{"student_number":"210000003"}]', s);
  if public.finish_school_register(s) <> 2 then raise exception 'FAIL preview count %', public.finish_school_register(s); end if;
  if (select status from public.school_register where student_number = '210000004') <> 'active' then raise exception 'FAIL a preview changed the list'; end if;
  perform public.finish_school_register(s, true);
  raise notice 'ok  the full list marks 2 students as left';
end $$;
reset request.jwt.claims;
select public.t_expect('a student who left is signed out at once', null, $q$select 1 where public.student_get((select val from public.t_reg where who='coded')) ->> 'error' = 'signed_out'$q$, 'rows:1');
select public.t_expect('an upload without the detail keeps the stored one', null, $q$select 1 where public.student_sign_in('210000003', 'maizeriver1') ? 'token'$q$, 'rows:1');
select public.t_expect('switching off again lets everyone back', :super, $q$select public.set_school_access(false)$q$, 'rows:1');
select public.t_expect('even someone not on the list', null, $q$select 1 where public.student_sign_in('219999999', 'maizeriver1') ? 'token'$q$, 'rows:1');
