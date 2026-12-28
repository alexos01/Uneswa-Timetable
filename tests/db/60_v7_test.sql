-- Assertions for migration 007: grades, focus, Moodle events and rotation kept in students.extras.
-- Runs after 30 (which leaves a signed-in student 202300001 in t_tokens) and reuses t_expect().
\set ON_ERROR_STOP on

select public.t_expect('schema version is 7 or later', null, $q$select 1 where public.app_schema_version() >= 7$q$, 'rows:1');
select public.t_expect('a student saves extras', null,
  $q$select 1 where public.student_save((select token from public.t_tokens where who='new'), '{"id":"202300001","extras":{"grades":[{"id":"g1","score":70}]}}') #>> '{student,extras,grades,0,score}' = '70'$q$, 'rows:1');
select public.t_expect('a save that leaves extras out keeps them', null,
  $q$select 1 where public.student_save((select token from public.t_tokens where who='new'), '{"id":"202300001","name":"Again"}') #>> '{student,extras,grades,0,id}' = 'g1'$q$, 'rows:1');
select public.t_expect('extras must be an object, so a list is ignored', null,
  $q$select 1 where public.student_save((select token from public.t_tokens where who='new'), '{"id":"202300001","extras":[1]}') #>> '{student,extras,grades,0,id}' = 'g1'$q$, 'rows:1');
select public.t_expect('a huge extras is refused', null,
  format($q$select public.student_save((select token from public.t_tokens where who='new'), %L::jsonb)$q$, jsonb_build_object('id', '202300001', 'extras', jsonb_build_object('x', repeat('a', 400000)))), 'error:22023');
select public.t_expect('a token cannot save extras for someone else', null,
  $q$select 1 where public.student_save((select token from public.t_tokens where who='new'), '{"id":"202100900","extras":{"x":1}}') ->> 'error' = 'signed_out'$q$, 'rows:1');
