-- Assertions for migration 008: official marking schemes and the campus GPA scale.
-- Runs after the earlier files and reuses t_expect(). The lecturer (d) and class rep (f) both have CSC111 on Kwaluseni.
\set ON_ERROR_STOP on
\set kadmin '''00000000-0000-0000-0000-00000000000b'''
\set ladmin '''00000000-0000-0000-0000-00000000000c'''
\set lect   '''00000000-0000-0000-0000-00000000000d'''
\set nobody '''00000000-0000-0000-0000-00000000000e'''
\set rep    '''00000000-0000-0000-0000-00000000000f'''

select public.t_expect('schema version is 8 or later', null, $q$select 1 where public.app_schema_version() >= 8$q$, 'rows:1');

-- GPA scale: campus admins only.
select public.t_expect('the campus admin sets the GPA scale', :kadmin,
  $q$insert into public.grading_scales (campus_id, bands) values ('kwaluseni', '[{"min":70,"point":5,"letter":"A"},{"min":50,"point":3,"letter":"C"},{"min":0,"point":0,"letter":"F"}]')$q$, 'rows:1');
select public.t_expect('the scale records who set it', null, $q$select 1 from public.grading_scales where campus_id = 'kwaluseni' and updated_by = '00000000-0000-0000-0000-00000000000b'$q$, 'rows:1');
select public.t_expect('another campus admin cannot change it', :ladmin, $q$update public.grading_scales set bands = '[]' where campus_id = 'kwaluseni'$q$, 'rows:0');
select public.t_expect('a lecturer cannot set a scale', :lect, $q$insert into public.grading_scales (campus_id, bands) values ('luyengo', '[{"min":50,"point":1},{"min":0,"point":0}]')$q$, 'error:42501');
select public.t_expect('anyone reads the scale', null, $q$select 1 from public.grading_scales$q$, 'rows:1');

-- Module schemes. 20 ends by removing the class rep, so add them back first.
select public.t_expect('the class rep is added again', :kadmin, $q$select public.grant_staff_role('rep@uneswa.test','class_rep','kwaluseni','Rep One')$q$, 'rows:1');
insert into public.lecturer_modules values ('00000000-0000-0000-0000-00000000000f','kwaluseni','CSC111') on conflict do nothing;
select public.t_expect('the class rep sets the CSC111 scheme first', :rep,
  $q$insert into public.module_grading (campus_id, code, credits, weights) values ('kwaluseni', 'CSC111', 12, '{"assignment":40,"exam":60}')$q$, 'rows:1');
select public.t_expect('it is stamped as the class rep''s', null, $q$select 1 from public.module_grading where code = 'CSC111' and set_by_role = 'class_rep'$q$, 'rows:1');
select public.t_expect('the lecturer replaces it', :lect,
  $q$update public.module_grading set weights = '{"assignment":20,"quiz":10,"test":20,"exam":50}' where code = 'CSC111'$q$, 'rows:1');
select public.t_expect('now stamped as the lecturer''s', null, $q$select 1 from public.module_grading where code = 'CSC111' and set_by_role = 'lecturer'$q$, 'rows:1');
select public.t_expect('the class rep cannot overrule the lecturer', :rep,
  $q$update public.module_grading set weights = '{"exam":100}' where code = 'CSC111'$q$, 'error:42501');
select public.t_expect('nor delete the lecturer''s scheme', :rep, $q$delete from public.module_grading where code = 'CSC111'$q$, 'error:42501');
select public.t_expect('the campus admin can change it', :kadmin,
  $q$update public.module_grading set credits = 16 where code = 'CSC111'$q$, 'rows:1');
select public.t_expect('weights must add up to 100', :lect,
  $q$update public.module_grading set weights = '{"assignment":30,"exam":30}' where code = 'CSC111'$q$, 'error:23514');
select public.t_expect('unknown kinds are refused', :lect,
  $q$update public.module_grading set weights = '{"bonus":100}' where code = 'CSC111'$q$, 'error:23514');
select public.t_expect('a lecturer cannot set a module they do not teach', :lect,
  $q$insert into public.module_grading (campus_id, code, weights) values ('kwaluseni', 'MAT111', '{"exam":100}')$q$, 'error:42501');
select public.t_expect('someone with no role cannot set one', :nobody,
  $q$insert into public.module_grading (campus_id, code, weights) values ('kwaluseni', 'ACF111', '{"exam":100}')$q$, 'error:42501');
select public.t_expect('another campus admin cannot set Kwaluseni schemes', :ladmin,
  $q$insert into public.module_grading (campus_id, code, weights) values ('kwaluseni', 'ACF111', '{"exam":100}')$q$, 'error:42501');
select public.t_expect('students and visitors read schemes', null, $q$select 1 from public.module_grading$q$, 'rows:1');
select public.t_expect('the browser cannot fake who set it', :lect,
  $q$update public.module_grading set set_by_role = 'super_admin', set_by_name = 'Someone else' where code = 'CSC111' returning 1$q$, 'rows:1');
select public.t_expect('the stamp is still the lecturer', null, $q$select 1 from public.module_grading where code = 'CSC111' and set_by_role = 'lecturer'$q$, 'rows:1');
