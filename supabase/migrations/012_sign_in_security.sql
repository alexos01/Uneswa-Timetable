-- 012_sign_in_security.sql
-- Makes signing in safer. Nobody has to change a password they already have.
--   1. New student passwords need 8 characters and must not be easy to guess.
--   2. One internet connection cannot try passwords, or look for student numbers, without end.
--      The limits are wide because a whole campus can share one connection.
--   3. A phone that has not opened the app for 120 days is signed out.
--   4. Students can change their own password, which signs out their other devices.
-- Run 001 to 011 first. Safe to run twice.
begin;

-- 1. Choosing a password (the same rules as js/lib/password.js) ------------------------------------
create or replace function public.password_problem(p_password text, p_id text) returns text
language sql immutable set search_path = public as $$
  select case
    when char_length(coalesce(p_password, '')) not between 8 and 72 then 'short_password'
    when position(lower(p_id) in lower(p_password)) > 0 then 'password_has_number'
    when lower(p_password) ~ '^(.)\1*$'
      or position(lower(p_password) in '01234567890123456789') > 0
      or position(lower(p_password) in '98765432109876543210') > 0
      or lower(p_password) = any(common) or regexp_replace(lower(p_password), '[^a-z]+$', '') = any(common) then 'easy_password'
  end from (select array['password', 'passw0rd', 'qwerty', 'asdfgh', 'zxcvbn', 'iloveyou', 'welcome', 'letmein', 'football', 'uneswa', 'eswatini', 'swaziland', 'kwaluseni', 'luyengo', 'mbabane', 'student', 'university', 'timetable', 'secret', 'admin', 'jesus', 'abc', 'abcd', 'abcdefgh', 'abcdefghi'] as common) c;
$$;

-- 2. Limits for one connection -----------------------------------------------------------------------
-- The address itself is never stored: only a hash made with a secret kept in this table, for an hour or so.
create table if not exists public.sign_in_salt (
  id   int primary key default 1 check (id = 1),
  salt text not null
);
insert into public.sign_in_salt (id, salt) values (1, encode(extensions.gen_random_bytes(32), 'hex')) on conflict (id) do nothing;
create table if not exists public.sign_in_attempts (
  source   text not null,
  kind     text not null,
  started  timestamptz not null, -- the quarter of an hour being counted
  attempts int not null default 0,
  primary key (source, kind, started)
);
create index if not exists sign_in_attempts_started_idx on public.sign_in_attempts (started);
alter table public.sign_in_salt enable row level security;
alter table public.sign_in_attempts enable row level security;
revoke all on public.sign_in_salt, public.sign_in_attempts from public, anon, authenticated;

-- cf-connecting-ip is written by Supabase's own front door. x-forwarded-for can be made up by the
-- sender, so it is only used when the first is missing. Null (no limit) when neither is there.
create or replace function public.request_source() returns text
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  h  json := nullif(current_setting('request.headers', true), '')::json;
  ip text := left(coalesce(nullif(trim(h ->> 'cf-connecting-ip'), ''), nullif(trim(split_part(h ->> 'x-forwarded-for', ',', 1)), '')), 64);
begin
  if ip is null then return null; end if;
  begin -- one home or phone has a whole /64 of IPv6 addresses
    if family(ip::inet) = 6 then ip := network(set_masklen(ip::inet, 64))::text; end if;
  exception when others then null;
  end;
  return encode(extensions.digest((select salt from public.sign_in_salt where id = 1) || ip, 'sha256'), 'hex');
end;
$$;

create or replace function public.attempt_window() returns timestamptz
language sql stable as $$ select to_timestamp(floor(extract(epoch from now()) / 900) * 900) $$;

-- When this connection may try again, or null when it is under the limit.
create or replace function public.too_many(p_kind text, p_limit int) returns timestamptz
language sql stable security definer set search_path = public as $$
  select started + interval '15 minutes' from public.sign_in_attempts
  where source = public.request_source() and kind = p_kind and started = public.attempt_window() and attempts >= p_limit;
$$;

create or replace function public.note_attempt(p_kind text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare v_source text := public.request_source(); v_count int;
begin
  if v_source is null then return; end if;
  insert into public.sign_in_attempts as a (source, kind, started, attempts) values (v_source, p_kind, public.attempt_window(), 1)
  on conflict (source, kind, started) do update set attempts = a.attempts + 1 returning attempts into v_count;
  if v_count = 1 then delete from public.sign_in_attempts where started < now() - interval '1 hour'; end if;
end;
$$;

-- 3. Sign-ins end after 120 days without use -----------------------------------------------------------
create or replace function public.student_token_owner(p_token text) returns text
language sql stable security definer set search_path = public, extensions as $$
  select s.student_id from public.student_sessions s
  where s.token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
    and s.last_used_at > now() - interval '120 days'
    and (not public.school_enforced() or (
      exists (select 1 from public.school_register r where r.student_number = upper(s.student_id) and r.status = 'active')
      and exists (select 1 from public.student_credentials c where c.student_id = s.student_id and c.verified_at is not null)));
$$;

-- 4. Sign-in ---------------------------------------------------------------------------------------------
-- As in 010. Numbers without an account count towards the limit, so nobody can list who uses the app.
create or replace function public.student_gate(p_id text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_status text;
begin
  if public.too_many('lookup', 1000) is not null then
    raise exception 'Too many tries from this internet connection. Wait 15 minutes, or use another connection.' using errcode = 'PT429';
  end if;
  v_status := public.student_account_status(p_id);
  if v_status = 'new' then perform public.note_attempt('lookup'); end if;
  return jsonb_build_object(
    'status', case
      when public.school_enforced() and not exists (select 1 from public.school_register where student_number = upper(trim(p_id)) and status = 'active') then 'not_registered'
      else v_status end,
    'proof', case when public.school_enforced() and v_status = 'new' then (select proof_label from public.school_access where id = 1) end);
end;
$$;

-- As in 010, with the password rules and the limits.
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
  v_new    boolean := false;
  v_weak   text;
  v_wait   timestamptz := public.too_many('wrong', 200);
begin
  if v_id !~ '^[0-9A-Za-z]{4,20}$' then return jsonb_build_object('error', 'bad_id'); end if;
  if char_length(coalesce(p_password, '')) < 6 or char_length(p_password) > 72 then
    return jsonb_build_object('error', 'short_password');
  end if;
  if v_wait is not null then return jsonb_build_object('error', 'slow_down', 'until', v_wait); end if;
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
      perform public.note_attempt('wrong');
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
      if bad is not null then
        if bad ->> 'error' in ('wrong_proof', 'proof_locked') then perform public.note_attempt('wrong'); end if;
        return bad;
      end if;
      update public.student_credentials set verified_at = now() where student_id = v_id;
      delete from public.student_sessions where student_id = v_id; -- and anyone else signed in to it
    end if;
  else
    v_weak := public.password_problem(p_password, v_id);
    if v_weak is not null then return jsonb_build_object('error', v_weak); end if;
    if exists (select 1 from public.students where id = v_id) then
      if v_code = '' then return jsonb_build_object('error', 'code_required'); end if;
      select * into c from public.student_codes where student_id = v_id for update;
      if not found or c.expires_at < now() then return jsonb_build_object('error', 'code_expired'); end if;
      if c.locked_until is not null and c.locked_until > now() then
        return jsonb_build_object('error', 'code_locked', 'until', c.locked_until);
      end if;
      if extensions.crypt(v_code, c.code_hash) <> c.code_hash then
        perform public.note_attempt('wrong');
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
      v_wait := public.too_many('signup', 500);
      if v_wait is not null then return jsonb_build_object('error', 'slow_down', 'until', v_wait); end if;
      if v_on then
        bad := public.check_school_proof(v_id, p_proof);
        if bad is not null then
          if bad ->> 'error' in ('wrong_proof', 'proof_locked') then perform public.note_attempt('wrong'); end if;
          return bad;
        end if;
        v_proved := true;
      end if;
      insert into public.students (id, name, campus_id, module_ids, updated_at, history)
      values (v_id, v_name, coalesce(case when v_on then reg.campus_id end, p_campus, 'kwaluseni'), '{}', now(), '[]')
      on conflict (id) do nothing;
      get diagnostics n = row_count;
      if n = 0 then return jsonb_build_object('error', 'try_again'); end if; -- made at the same moment elsewhere
      v_new := true;
    end if;
    insert into public.student_credentials (student_id, password_hash, verified_at)
    values (v_id, extensions.crypt(p_password, extensions.gen_salt('bf', 10)), case when v_proved then now() end)
    on conflict (student_id) do nothing;
    get diagnostics n = row_count;
    if n = 0 then return jsonb_build_object('error', 'try_again'); end if;
  end if;

  if v_new then perform public.note_attempt('signup'); end if;
  if v_name is not null then update public.students set name = v_name where id = v_id; end if;
  delete from public.student_sessions where student_id = v_id and last_used_at < now() - interval '120 days';
  token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.student_sessions (token_hash, student_id) values (encode(extensions.digest(token, 'sha256'), 'hex'), v_id);
  return jsonb_build_object('token', token, 'student', (select to_jsonb(s) from public.students s where s.id = v_id));
end;
$$;

-- 5. For a signed-in student ------------------------------------------------------------------------------
-- Changes the password, and signs out every other device. Returns {} or { error }.
create or replace function public.change_student_password(p_token text, p_old text, p_new text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  v_id   text := public.student_token_owner(p_token);
  cred   public.student_credentials;
  v_weak text;
begin
  if v_id is null then return jsonb_build_object('error', 'signed_out'); end if;
  select * into cred from public.student_credentials where student_id = v_id for update;
  if not found then return jsonb_build_object('error', 'signed_out'); end if;
  if cred.locked_until is not null and cred.locked_until > now() then
    return jsonb_build_object('error', 'locked', 'until', cred.locked_until);
  end if;
  if extensions.crypt(coalesce(p_old, ''), cred.password_hash) <> cred.password_hash then
    if cred.failed_attempts + 1 >= 5 then
      update public.student_credentials set failed_attempts = 0, locked_until = now() + interval '15 minutes' where student_id = v_id;
      return jsonb_build_object('error', 'locked', 'until', now() + interval '15 minutes');
    end if;
    update public.student_credentials set failed_attempts = failed_attempts + 1, locked_until = null where student_id = v_id;
    return jsonb_build_object('error', 'wrong_password', 'attempts_left', 4 - cred.failed_attempts);
  end if;
  v_weak := public.password_problem(p_new, v_id);
  if v_weak is not null then return jsonb_build_object('error', v_weak); end if;
  update public.student_credentials set password_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)),
    failed_attempts = 0, locked_until = null, updated_at = now() where student_id = v_id;
  delete from public.student_sessions where student_id = v_id
    and token_hash <> encode(extensions.digest(p_token, 'sha256'), 'hex');
  return '{}'::jsonb;
end;
$$;

-- For a lost or shared phone: ends every sign-in, this one included.
create or replace function public.student_sign_out_all(p_token text) returns void
language sql volatile security definer set search_path = public as $$
  delete from public.student_sessions where student_id = public.student_token_owner(p_token);
$$;

-- 6. Who may call what ---------------------------------------------------------------------------------------
-- student_account_status answered anyone, without a limit; the app asks student_gate instead.
revoke all on function public.password_problem(text, text), public.request_source(), public.attempt_window(),
  public.too_many(text, int), public.note_attempt(text), public.student_token_owner(text),
  public.student_account_status(text) from public, anon, authenticated;
revoke all on function public.student_gate(text), public.student_sign_in(text, text, text, text, text, text),
  public.change_student_password(text, text, text), public.student_sign_out_all(text) from public;
grant execute on function public.student_gate(text), public.student_sign_in(text, text, text, text, text, text),
  public.change_student_password(text, text, text), public.student_sign_out_all(text) to anon, authenticated;

create or replace function public.app_schema_version() returns int
language sql immutable as $$ select 12 $$;
grant execute on function public.app_schema_version() to anon, authenticated;

commit;
