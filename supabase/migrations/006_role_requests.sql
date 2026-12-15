-- 006_role_requests.sql
-- One login for everyone. After signing up a person says what they are. Student works
-- straight away; lecturer, class rep and admin are requests that an admin approves, so
-- nobody can give themselves the power to post notices or approve timetables.
-- Run 005 first. Safe to run twice.
begin;

create table if not exists public.role_requests (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  email        text not null,
  display_name text,
  role         text not null check (role in ('lecturer', 'class_rep', 'campus_admin')),
  campus_id    text not null references public.campuses(id) on delete cascade,
  student_id   text,
  note         text check (note is null or char_length(note) <= 500),
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at   timestamptz not null default now(),
  decided_at   timestamptz,
  decided_by   uuid references auth.users(id) on delete set null
);
-- One open request per person.
create unique index if not exists role_requests_one_pending on public.role_requests (user_id) where status = 'pending';
create index if not exists role_requests_campus_idx on public.role_requests (campus_id, status);

alter table public.role_requests enable row level security;
revoke all on public.role_requests from anon;
-- Writes go only through the two functions below.
revoke insert, update, delete on public.role_requests from authenticated;
grant select on public.role_requests to authenticated;

drop policy if exists "role_requests: own" on public.role_requests;
create policy "role_requests: own" on public.role_requests for select to authenticated
  using (user_id = auth.uid());
drop policy if exists "role_requests: admins" on public.role_requests;
create policy "role_requests: admins" on public.role_requests for select to authenticated
  using (public.is_super_admin()
         or (role in ('lecturer', 'class_rep') and public.is_campus_admin(campus_id)));

-- A signed-in person asks for a role. A person who already has a role cannot ask again.
create or replace function public.request_role(p_role text, p_campus text, p_name text default null,
                                               p_student_id text default null, p_note text default null)
returns public.role_requests
language plpgsql security definer set search_path = public, auth as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_row public.role_requests;
begin
  if v_uid is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if p_role not in ('lecturer', 'class_rep', 'campus_admin') then
    raise exception 'Unknown role %', p_role;
  end if;
  if not exists (select 1 from public.campuses where id = p_campus) then
    raise exception 'Choose a campus';
  end if;
  if exists (select 1 from public.staff where user_id = v_uid) then
    raise exception 'This account already has a role';
  end if;
  select email into v_email from auth.users where id = v_uid;
  -- Asking again replaces the earlier open request.
  delete from public.role_requests where user_id = v_uid and status = 'pending';
  insert into public.role_requests (user_id, email, display_name, role, campus_id, student_id, note)
  values (v_uid, lower(v_email), nullif(trim(p_name), ''), p_role, p_campus,
          nullif(trim(p_student_id), ''), nullif(trim(p_note), ''))
  returning * into v_row;
  return v_row;
end;
$$;
revoke all on function public.request_role(text, text, text, text, text) from public, anon;
grant execute on function public.request_role(text, text, text, text, text) to authenticated;

-- An admin approves or rejects. Campus admins decide lecturer and class rep requests for
-- their campus; only a super admin decides an admin request.
create or replace function public.decide_role_request(p_id uuid, p_approve boolean)
returns public.role_requests
language plpgsql security definer set search_path = public, auth as $$
declare
  v_req public.role_requests;
begin
  select * into v_req from public.role_requests where id = p_id for update;
  if not found then raise exception 'That request no longer exists'; end if;
  if v_req.status <> 'pending' then raise exception 'That request was already decided'; end if;
  if v_req.role = 'campus_admin' then
    if not public.is_super_admin() then
      raise exception 'Only a super admin can decide an admin request' using errcode = '42501';
    end if;
  elsif not public.is_campus_admin(v_req.campus_id) then
    raise exception 'Only an admin of this campus can decide this request' using errcode = '42501';
  end if;

  if p_approve then
    insert into public.staff (user_id, role, campus_id, display_name, email)
    values (v_req.user_id, v_req.role, v_req.campus_id, v_req.display_name, v_req.email)
    on conflict (user_id) do update
      set role = excluded.role, campus_id = excluded.campus_id,
          display_name = coalesce(excluded.display_name, public.staff.display_name),
          email = excluded.email;
  end if;
  update public.role_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         decided_at = now(), decided_by = auth.uid()
   where id = p_id
  returning * into v_req;
  return v_req;
end;
$$;
revoke all on function public.decide_role_request(uuid, boolean) from public, anon;
grant execute on function public.decide_role_request(uuid, boolean) to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'role_requests') then
    alter publication supabase_realtime add table public.role_requests;
  end if;
end $$;

create or replace function public.app_schema_version() returns int
language sql immutable as $$ select 6 $$;
grant execute on function public.app_schema_version() to anon, authenticated;

commit;
