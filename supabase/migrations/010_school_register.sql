-- 010_school_register.sql
-- The university's own list of students, and a switch that limits the app to them.
--
-- THE SWITCH IS OFF when this runs: nothing changes for anyone until a super admin turns it on
-- (Admin -> Students -> School register). Once on, a student must
--   1. be on the list as 'active', and
--   2. prove the number is theirs, once: with the private detail the school supplied (for example
--      a national ID number) or a one-time code from a campus admin.
-- Accounts made before the switch prove themselves the same way at their next sign-in, so an
-- account someone made with another person's number stops working. Staff accounts are not affected.
-- Run 001 to 009 first. Safe to run twice: the list and the switch are kept.
begin;

-- 1. Tables. Nobody reads them directly, admins included: only the functions below do. ---------
create table if not exists public.school_register (
  student_number  text primary key check (student_number ~ '^[0-9A-Z]{4,20}$'),
  full_name       text check (char_length(full_name) <= 100),
  campus_id       text references public.campuses(id) on delete set null,
  programme       text check (char_length(programme) <= 200),
  status          text not null default 'active' check (status in ('active', 'suspended', 'left')),
  proof_hash      text, -- bcrypt; the detail itself is never stored
  failed_attempts int  not null default 0,
  locked_until    timestamptz,
  sync_id         uuid, -- the upload that last mentioned this student
  updated_at      timestamptz not null default now()
);
create table if not exists public.school_access (
  id          int primary key default 1 check (id = 1),
  enforced    boolean not null default false,
  proof_label text not null default 'National ID number' check (char_length(proof_label) between 2 and 60),
  changed_by  uuid,
  changed_at  timestamptz not null default now()
);
insert into public.school_access (id) values (1) on conflict (id) do nothing;
alter table public.school_register enable row level security;
alter table public.school_access enable row level security;
revoke all on public.school_register, public.school_access from anon, authenticated;

-- When the owner of this account proved the number is theirs.
alter table public.student_credentials add column if not exists verified_at timestamptz;

-- 2. Helpers --------------------------------------------------------------------------------------
create or replace function public.school_enforced() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select enforced from public.school_access where id = 1), false);
$$;

-- "9901 0161-00123" and "9901016100123" are the same detail.
create or replace function public.clean_proof(p text) returns text
language sql immutable as $$ select regexp_replace(upper(coalesce(p, '')), '[^A-Z0-9]', '', 'g') $$;

-- A super admin in the app, or the university's own server using the service key.
create or replace function public.can_manage_register() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_super_admin()
      or coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role';
$$;

-- Null when the detail is right, otherwise the error to show. Five wrong tries lock it for 15 minutes.
create or replace function public.check_school_proof(p_number text, p_proof text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  r public.school_register;
  v_label text := (select proof_label from public.school_access where id = 1);
begin
  select * into r from public.school_register where student_number = upper(p_number) for update;
  if not found or r.status <> 'active' then return jsonb_build_object('error', 'not_registered'); end if;
  if r.proof_hash is null then return jsonb_build_object('error', 'ask_admin'); end if;
  if r.locked_until is not null and r.locked_until > now() then
    return jsonb_build_object('error', 'proof_locked', 'until', r.locked_until);
  end if;
  if public.clean_proof(p_proof) = '' then return jsonb_build_object('error', 'proof_required', 'label', v_label); end if;
  if extensions.crypt(public.clean_proof(p_proof), r.proof_hash) <> r.proof_hash then
    if r.failed_attempts + 1 >= 5 then
      update public.school_register set failed_attempts = 0, locked_until = now() + interval '15 minutes' where student_number = r.student_number;
      return jsonb_build_object('error', 'proof_locked', 'until', now() + interval '15 minutes');
    end if;
    update public.school_register set failed_attempts = failed_attempts + 1, locked_until = null where student_number = r.student_number;
    return jsonb_build_object('error', 'wrong_proof', 'label', v_label, 'attempts_left', 4 - r.failed_attempts);
  end if;
  update public.school_register set failed_attempts = 0, locked_until = null where student_number = r.student_number;
  return null;
end;
$$;

-- 3. Sign-in ----------------------------------------------------------------------------------------
-- Every student read and save goes through this. With the switch on, a sign-in only counts while
-- the student is active on the list and has proved the number is theirs.
create or replace function public.student_token_owner(p_token text) returns text
language sql stable security definer set search_path = public, extensions as $$
  select s.student_id from public.student_sessions s
  where s.token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
    and (not public.school_enforced() or (
      exists (select 1 from public.school_register r where r.student_number = upper(s.student_id) and r.status = 'active')
      and exists (select 1 from public.student_credentials c where c.student_id = s.student_id and c.verified_at is not null)));
$$;

-- What the sign-in page needs to know about a number.
create or replace function public.student_gate(p_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'status', case
      when public.school_enforced() and not exists (select 1 from public.school_register where student_number = upper(trim(p_id)) and status = 'active') then 'not_registered'
      else public.student_account_status(p_id) end,
    'proof', case when public.school_enforced() and public.student_account_status(p_id) = 'new'
      then (select proof_label from public.school_access where id = 1) end);
$$;

-- As in 009, with p_proof. With the switch off it behaves exactly as before.
drop function if exists public.student_sign_in(text, text, text, text);
drop function if exists public.student_sign_in(text, text, text, text, text);
create or replace function public.student_sign_in(p_id text, p_password text, p_name text default null, p_campus text default null,
  p_code text default null, p_proof text default null)
returns jsonb
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  v_id     text := trim(coalesce(p_id, ''));
  v_name   text := left(nullif(trim(coalesce(p_name, '')), ''), 100);
  v_code   text := public.clean_proof(p_code);
  v_on     boolean := public.school_enforced();
  v_proved boolean := false;
  reg      public.school_register;
  cred     public.student_credentials;
  c        public.student_codes;
  bad      jsonb;
  n        int;
  token    text;
begin
  if v_id !~ '^[0-9A-Za-z]{4,20}$' then return jsonb_build_object('error', 'bad_id'); end if;
  if char_length(coalesce(p_password, '')) < 6 or char_length(p_password) > 72 then
    return jsonb_build_object('error', 'short_password');
  end if;
  if v_on then
    select * into reg from public.school_register where student_number = upper(v_id);
    if not found or reg.status <> 'active' then return jsonb_build_object('error', 'not_registered'); end if;
    v_name := coalesce(reg.full_name, v_name); -- the school's spelling, not one typed here
  end if;

  select * into cred from public.student_credentials where student_id = v_id for update;
  if found then
    if cred.locked_until is not null and cred.locked_until > now() then
      return jsonb_build_object('error', 'locked', 'until', cred.locked_until);
    end if;
    if extensions.crypt(p_password, cred.password_hash) <> cred.password_hash then
      if cred.failed_attempts + 1 >= 5 then
        update public.student_credentials set failed_attempts = 0, locked_until = now() + interval '15 minutes' where student_id = v_id;
        return jsonb_build_object('error', 'locked', 'until', now() + interval '15 minutes');
      end if;
      update public.student_credentials set failed_attempts = failed_attempts + 1, locked_until = null where student_id = v_id;
      return jsonb_build_object('error', 'wrong_password', 'attempts_left', 4 - cred.failed_attempts);
    end if;
    update public.student_credentials set failed_attempts = 0, locked_until = null where student_id = v_id;
    if v_on and cred.verified_at is null then -- made before the switch
      bad := public.check_school_proof(v_id, p_proof);
      if bad is not null then return bad; end if;
      update public.student_credentials set verified_at = now() where student_id = v_id;
      delete from public.student_sessions where student_id = v_id; -- and anyone else signed in to it
    end if;
  else
    if exists (select 1 from public.students where id = v_id) then
      if v_code = '' then return jsonb_build_object('error', 'code_required'); end if;
      select * into c from public.student_codes where student_id = v_id for update;
      if not found or c.expires_at < now() then return jsonb_build_object('error', 'code_expired'); end if;
      if c.locked_until is not null and c.locked_until > now() then
        return jsonb_build_object('error', 'code_locked', 'until', c.locked_until);
      end if;
      if extensions.crypt(v_code, c.code_hash) <> c.code_hash then
        if c.failed_attempts + 1 >= 5 then
          update public.student_codes set failed_attempts = 0, locked_until = now() + interval '15 minutes' where student_id = v_id;
          return jsonb_build_object('error', 'code_locked', 'until', now() + interval '15 minutes');
        end if;
        update public.student_codes set failed_attempts = failed_attempts + 1, locked_until = null where student_id = v_id;
        return jsonb_build_object('error', 'wrong_code', 'attempts_left', 4 - c.failed_attempts);
      end if;
      delete from public.student_codes where student_id = v_id; -- works once
      v_proved := true; -- an admin checked who they are
    else
      if v_on then
        bad := public.check_school_proof(v_id, p_proof);
        if bad is not null then return bad; end if;
        v_proved := true;
      end if;
      insert into public.students (id, name, campus_id, module_ids, updated_at, history)
      values (v_id, v_name, coalesce(case when v_on then reg.campus_id end, p_campus, 'kwaluseni'), '{}', now(), '[]')
      on conflict (id) do nothing;
      get diagnostics n = row_count;
      if n = 0 then return jsonb_build_object('error', 'try_again'); end if; -- made at the same moment elsewhere
    end if;
    insert into public.student_credentials (student_id, password_hash, verified_at)
    values (v_id, extensions.crypt(p_password, extensions.gen_salt('bf', 8)), case when v_proved then now() end)
    on conflict (student_id) do nothing;
    get diagnostics n = row_count;
    if n = 0 then return jsonb_build_object('error', 'try_again'); end if;
  end if;

  if v_name is not null then update public.students set name = v_name where id = v_id; end if;
  token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.student_sessions (token_hash, student_id) values (encode(extensions.digest(token, 'sha256'), 'hex'), v_id);
  return jsonb_build_object('token', token, 'student', (select to_jsonb(s) from public.students s where s.id = v_id));
end;
$$;

-- 4. For admins ---------------------------------------------------------------------------------------
-- Adds or updates up to 500 students. Each row: student_number, and optionally full_name, campus
-- (id or name), programme, status, proof. A detail left out keeps what is stored.
create or replace function public.import_school_register(p_rows jsonb, p_sync uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  r        jsonb;
  v_num    text;
  v_status text;
  v_campus text;
  v_proof  text;
  saved    int := 0;
  skipped  jsonb := '[]';
begin
  if not public.can_manage_register() then
    raise exception 'Only a super admin can change the school register' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 500 then
    raise exception 'Send a list of at most 500 students at a time' using errcode = '22023';
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    v_num := upper(regexp_replace(coalesce(r->>'student_number', ''), '\s', '', 'g'));
    v_status := lower(coalesce(nullif(trim(r->>'status'), ''), 'active'));
    v_proof := public.clean_proof(r->>'proof');
    v_campus := null;
    if nullif(trim(r->>'campus'), '') is not null then
      select id into v_campus from public.campuses where lower(trim(r->>'campus')) in (lower(id), lower(name)) limit 1;
    end if;
    if v_num !~ '^[0-9A-Z]{4,20}$' then
      skipped := skipped || jsonb_build_object('student_number', v_num, 'reason', 'not a student number');
    elsif v_status not in ('active', 'suspended', 'left') then
      skipped := skipped || jsonb_build_object('student_number', v_num, 'reason', 'status must be active, suspended or left');
    elsif nullif(trim(r->>'campus'), '') is not null and v_campus is null then
      skipped := skipped || jsonb_build_object('student_number', v_num, 'reason', 'unknown campus');
    elsif v_proof <> '' and char_length(v_proof) not between 4 and 40 then
      skipped := skipped || jsonb_build_object('student_number', v_num, 'reason', 'the private detail must be 4 to 40 letters or digits');
    else
      insert into public.school_register as s (student_number, full_name, campus_id, programme, status, proof_hash, sync_id)
      values (v_num, left(nullif(trim(r->>'full_name'), ''), 100), v_campus, left(nullif(trim(r->>'programme'), ''), 200), v_status,
              case when v_proof <> '' then extensions.crypt(v_proof, extensions.gen_salt('bf', 8)) end, p_sync)
      on conflict (student_number) do update set
        full_name = coalesce(excluded.full_name, s.full_name), campus_id = coalesce(excluded.campus_id, s.campus_id),
        programme = coalesce(excluded.programme, s.programme), status = excluded.status,
        proof_hash = coalesce(excluded.proof_hash, s.proof_hash), sync_id = excluded.sync_id, updated_at = now();
      saved := saved + 1;
    end if;
  end loop;
  return jsonb_build_object('saved', saved, 'skipped', skipped);
end;
$$;

-- After uploading the whole list: students it did not mention have left. Counts them first
-- (p_apply false) so the admin can see the number before agreeing.
create or replace function public.finish_school_register(p_sync uuid, p_apply boolean default false) returns int
language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  if not public.can_manage_register() then
    raise exception 'Only a super admin can change the school register' using errcode = '42501';
  end if;
  if p_sync is null or not exists (select 1 from public.school_register where sync_id = p_sync) then
    raise exception 'That upload saved no students' using errcode = '22023';
  end if;
  if p_apply then
    update public.school_register set status = 'left', updated_at = now() where status <> 'left' and sync_id is distinct from p_sync;
    get diagnostics n = row_count;
  else
    select count(*) into n from public.school_register where status <> 'left' and sync_id is distinct from p_sync;
  end if;
  return n;
end;
$$;

-- Numbers only, for any campus admin or super admin.
create or replace function public.school_register_summary() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.can_manage_register() or exists (select 1 from public.staff where user_id = auth.uid() and role = 'campus_admin')) then
    raise exception 'Only an admin can see the school register' using errcode = '42501';
  end if;
  return (select jsonb_build_object('enforced', a.enforced, 'proof_label', a.proof_label,
    'active',      (select count(*) from public.school_register where status = 'active'),
    'inactive',    (select count(*) from public.school_register where status <> 'active'),
    'no_proof',    (select count(*) from public.school_register where status = 'active' and proof_hash is null),
    'updated_at',  (select max(updated_at) from public.school_register),
    'accounts',    (select count(*) from public.students),
    'not_on_list', (select count(*) from public.students s where not exists (
                      select 1 from public.school_register r where r.student_number = upper(s.id) and r.status = 'active')))
    from public.school_access a where a.id = 1);
end;
$$;

-- One student, for an admin of their campus helping them sign in.
create or replace function public.school_register_lookup(p_number text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r public.school_register;
begin
  select * into r from public.school_register where student_number = upper(trim(p_number));
  if not (public.can_manage_register() or coalesce(public.is_campus_admin(r.campus_id), false)) then
    if exists (select 1 from public.staff where user_id = auth.uid() and role = 'campus_admin') then return null; end if;
    raise exception 'Only an admin can see the school register' using errcode = '42501';
  end if;
  if r.student_number is null then return null; end if;
  return jsonb_build_object('student_number', r.student_number, 'full_name', r.full_name, 'campus_id', r.campus_id,
    'programme', r.programme, 'status', r.status, 'has_proof', r.proof_hash is not null,
    'account', public.student_account_status(r.student_number));
end;
$$;

create or replace function public.set_school_access(p_enforced boolean, p_proof_label text default null) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_super_admin() then
    raise exception 'Only a super admin can change who may use the app' using errcode = '42501';
  end if;
  if p_enforced and not exists (select 1 from public.school_register where status = 'active') then
    raise exception 'Upload the school register first: with an empty list no student could sign in' using errcode = '22023';
  end if;
  update public.school_access set enforced = p_enforced, proof_label = coalesce(nullif(trim(p_proof_label), ''), proof_label),
    changed_by = auth.uid(), changed_at = now() where id = 1;
end;
$$;

-- As in 009. It also works for a student on the list who has no account yet (the school supplied no
-- private detail, or it is wrong): their empty record is made, ready for the code.
create or replace function public.issue_student_code(p_id text) returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- no 0/O, 1/I/L
  bytes bytea := extensions.gen_random_bytes(8);
  v_code text := '';
begin
  insert into public.students (id, name, campus_id, module_ids, updated_at, history)
  select r.student_number, r.full_name, coalesce(r.campus_id, 'kwaluseni'), '{}', now(), '[]' from public.school_register r
  where r.student_number = p_id and r.status = 'active' and public.is_campus_admin(coalesce(r.campus_id, 'kwaluseni'))
  on conflict (id) do nothing;
  if not exists (select 1 from public.students where id = p_id and public.is_campus_admin(campus_id)) then
    raise exception 'Only an admin of this student''s campus can reset their password' using errcode = '42501';
  end if;
  for i in 0..7 loop
    v_code := v_code || substr(alphabet, 1 + get_byte(bytes, i) % length(alphabet), 1);
  end loop;
  delete from public.student_credentials where student_id = p_id;
  delete from public.student_sessions where student_id = p_id;
  insert into public.student_codes (student_id, code_hash, expires_at)
  values (p_id, extensions.crypt(v_code, extensions.gen_salt('bf', 8)), now() + interval '7 days')
  on conflict (student_id) do update
    set code_hash = excluded.code_hash, expires_at = excluded.expires_at, failed_attempts = 0,
        locked_until = null, created_by = auth.uid(), created_at = now();
  return substr(v_code, 1, 4) || '-' || substr(v_code, 5);
end;
$$;

-- 5. Who may call what ----------------------------------------------------------------------------------
revoke all on function public.school_enforced(), public.clean_proof(text), public.can_manage_register(),
  public.check_school_proof(text, text), public.student_token_owner(text) from public, anon, authenticated;
revoke all on function public.student_gate(text), public.student_sign_in(text, text, text, text, text, text) from public;
revoke all on function public.import_school_register(jsonb, uuid), public.finish_school_register(uuid, boolean),
  public.school_register_summary(), public.school_register_lookup(text), public.set_school_access(boolean, text),
  public.issue_student_code(text) from public, anon;
grant execute on function public.student_gate(text), public.student_sign_in(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.import_school_register(jsonb, uuid), public.finish_school_register(uuid, boolean),
  public.school_register_summary(), public.school_register_lookup(text), public.set_school_access(boolean, text),
  public.issue_student_code(text) to authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then -- the university's server
    grant execute on function public.import_school_register(jsonb, uuid), public.finish_school_register(uuid, boolean),
      public.school_register_summary() to service_role;
  end if;
end $$;

create or replace function public.app_schema_version() returns int
language sql immutable as $$ select 10 $$;
grant execute on function public.app_schema_version() to anon, authenticated;

commit;
