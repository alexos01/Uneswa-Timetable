-- Assertions for migration 006: role requests that an admin approves.
-- Runs after 10, 20, 30 and 40 and reuses t_expect().
\set ON_ERROR_STOP on

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000021', 'newrep@uneswa.test'),
  ('00000000-0000-0000-0000-000000000022', 'wannabe@uneswa.test');

\set kadmin '''00000000-0000-0000-0000-00000000000b'''
\set ladmin '''00000000-0000-0000-0000-00000000000c'''
\set newrep '''00000000-0000-0000-0000-000000000021'''
\set wannabe '''00000000-0000-0000-0000-000000000022'''
\set super   '''00000000-0000-0000-0000-00000000000a'''

select public.t_expect('schema version is 6 or later', null, $q$select 1 where public.app_schema_version() >= 6$q$, 'rows:1');

select public.t_expect('signed out cannot ask for a role', null, $q$select public.request_role('class_rep', 'kwaluseni')$q$, 'error:42501');
select public.t_expect('a person asks to be a class rep', :newrep, $q$select public.request_role('class_rep', 'kwaluseni', 'New Rep', '202100555', 'BSc Computer Science year 2')$q$, 'rows:1');
select public.t_expect('asking again replaces the open request', :newrep, $q$select public.request_role('class_rep', 'kwaluseni', 'New Rep')$q$, 'rows:1');
select public.t_expect('still only one open request', :newrep, $q$select 1 from public.role_requests where user_id = '00000000-0000-0000-0000-000000000021' and status = 'pending' having count(*) = 1$q$, 'rows:1');
select public.t_expect('an unknown role is refused', :wannabe, $q$select public.request_role('super_admin', 'kwaluseni')$q$, 'error:P0001');
select public.t_expect('the person sees their own request', :newrep, $q$select 1 from public.role_requests$q$, 'rows:1');
select public.t_expect('another person sees none', :wannabe, $q$select 1 from public.role_requests$q$, 'rows:0');
select public.t_expect('nobody can write the table directly', :wannabe, $q$update public.role_requests set status = 'approved'$q$, 'error:42501');
select public.t_expect('the campus admin sees it', :kadmin, $q$select 1 from public.role_requests$q$, 'rows:1');
select public.t_expect('another campus admin does not', :ladmin, $q$select 1 from public.role_requests$q$, 'rows:0');

-- Ids are looked up first: these admins can't see the request, so looking it up as them would only test "no such request".
select id as rep_request from public.role_requests where user_id = '00000000-0000-0000-0000-000000000021' and status = 'pending' \gset
select public.t_expect('another campus admin cannot approve', :ladmin,
  format($q$select public.decide_role_request(%L, true)$q$, :'rep_request'), 'error:42501');
select public.t_expect('the person cannot approve their own request', :newrep,
  $q$select public.decide_role_request((select id from public.role_requests where user_id = '00000000-0000-0000-0000-000000000021' and status = 'pending'), true)$q$, 'error:42501');
select public.t_expect('the campus admin approves', :kadmin,
  $q$select public.decide_role_request((select id from public.role_requests where user_id = '00000000-0000-0000-0000-000000000021' and status = 'pending'), true)$q$, 'rows:1');
select public.t_expect('the person is now a class rep on that campus', :newrep,
  $q$select 1 from public.staff where user_id = '00000000-0000-0000-0000-000000000021' and role = 'class_rep' and campus_id = 'kwaluseni'$q$, 'rows:1');
select public.t_expect('a decided request cannot be decided again', :kadmin,
  $q$select public.decide_role_request((select id from public.role_requests where user_id = '00000000-0000-0000-0000-000000000021'), false)$q$, 'error:P0001');
select public.t_expect('someone with a role cannot ask again', :newrep, $q$select public.request_role('lecturer', 'kwaluseni')$q$, 'error:P0001');

-- Admin requests need a super admin.
select public.t_expect('a person asks to be a campus admin', :wannabe, $q$select public.request_role('campus_admin', 'kwaluseni')$q$, 'rows:1');
select public.t_expect('a campus admin cannot see admin requests', :kadmin, $q$select 1 from public.role_requests where user_id = '00000000-0000-0000-0000-000000000022'$q$, 'rows:0');
select id as admin_request from public.role_requests where user_id = '00000000-0000-0000-0000-000000000022' and status = 'pending' \gset
select public.t_expect('a campus admin cannot approve one', :kadmin,
  format($q$select public.decide_role_request(%L, true)$q$, :'admin_request'), 'error:42501');
select public.t_expect('a super admin rejects it', :super,
  $q$select public.decide_role_request((select id from public.role_requests where user_id = '00000000-0000-0000-0000-000000000022'), false)$q$, 'rows:1');
select public.t_expect('a rejection leaves no role', :super, $q$select 1 from public.staff where user_id = '00000000-0000-0000-0000-000000000022'$q$, 'rows:0');
