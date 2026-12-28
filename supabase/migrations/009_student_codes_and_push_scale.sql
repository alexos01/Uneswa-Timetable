-- 009_student_codes_and_push_scale.sql
-- 1. A student record that already exists can no longer be claimed by whoever types its number
--    first. A campus admin gives the student a one-time code, which is needed to set a password.
-- 2. The minute-by-minute reminder check asks the database who is due, instead of downloading
--    every push subscription each minute.
-- Run 001 to 008 first. Safe to run twice.
begin;

-- 1. One-time codes ----------------------------------------------------------------------
create table if not exists public.student_codes (
  student_id      text primary key references public.students(id) on delete cascade,
  code_hash       text not null,
  failed_attempts int  not null default 0,
  locked_until    timestamptz,
  expires_at      timestamptz not null,
  created_by      uuid default auth.uid(),
  created_at      timestamptz not null default now()
);
alter table public.student_codes enable row level security;
revoke all on public.student_codes from anon, authenticated;

-- A campus admin resets a student's password: signs them out everywhere and returns a code,
-- shown once and valid for 7 days, that the student needs to choose a new password.
create or replace function public.issue_student_code(p_id text) returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- no 0/O, 1/I/L
  bytes bytea := extensions.gen_random_bytes(8);
  v_code text := '';
begin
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

-- What an older copy of the app calls. It cannot show the code, so the admin presses reset again
-- after reloading; meanwhile nobody can claim the record.
create or replace function public.reset_student_password(p_id text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.issue_student_code(p_id);
end;
$$;

-- As in 004, with p_code. A record that exists without a password needs its code:
-- code_required, wrong_code (with attempts_left), code_locked (with until) or code_expired.
drop function if exists public.student_sign_in(text, text, text, text);
create or replace function public.student_sign_in(p_id text, p_password text, p_name text default null, p_campus text default null, p_code text default null)
returns jsonb
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  v_id   text := trim(coalesce(p_id, ''));
  v_name text := nullif(trim(coalesce(p_name, '')), '');
  v_code text := regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g');
  cred   public.student_credentials;
  c      public.student_codes;
  n      int;
  token  text;
begin
  if v_id !~ '^[0-9A-Za-z]{4,20}$' then return jsonb_build_object('error', 'bad_id'); end if;
  if char_length(coalesce(p_password, '')) < 6 or char_length(p_password) > 72 then
    return jsonb_build_object('error', 'short_password');
  end if;
  if char_length(coalesce(v_name, '')) > 100 then v_name := left(v_name, 100); end if;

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
    else
      insert into public.students (id, name, campus_id, module_ids, updated_at, history)
      values (v_id, v_name, coalesce(p_campus, 'kwaluseni'), '{}', now(), '[]')
      on conflict (id) do nothing;
      get diagnostics n = row_count;
      if n = 0 then return jsonb_build_object('error', 'try_again'); end if; -- made at the same moment elsewhere
    end if;
    insert into public.student_credentials (student_id, password_hash)
    values (v_id, extensions.crypt(p_password, extensions.gen_salt('bf', 8)))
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

revoke all on function public.issue_student_code(text) from public, anon;
revoke all on function public.student_sign_in(text, text, text, text, text) from public;
grant execute on function public.issue_student_code(text) to authenticated;
grant execute on function public.student_sign_in(text, text, text, text, text) to anon, authenticated;

-- 2. Reminders due this minute ---------------------------------------------------------------
create or replace function public.hhmm_minutes(t text) returns int
language sql immutable as $$
  select case when t ~ '^\d{1,2}:\d{2}' then split_part(t, ':', 1)::int * 60 + left(split_part(t, ':', 2), 2)::int end;
$$;

-- Subscriptions with a class, a late class, a test or an extra class starting exactly their chosen
-- minutes from p_at, on the campus clock. send-push then works out the message (and drops cancelled classes).
create or replace function public.due_push_subscriptions(p_at timestamptz default now())
returns setof public.push_subscriptions
language sql stable security definer set search_path = public as $$
  with clock as (
    select t::date as d, trim(to_char(t, 'Day')) as dow, extract(hour from t)::int * 60 + extract(minute from t)::int as mins
    from (select p_at at time zone 'Africa/Mbabane' as t) x
  )
  select s.* from public.push_subscriptions s cross join clock k
  where s.reminders and (
    exists (select 1 from public.modules m
            where m.id = any(s.module_ids) and m.day = k.dow
              and (public.hhmm_minutes(m.start_time) - s.minutes_before = k.mins
                   or exists (select 1 from public.class_notices n
                              where n.notice_date = k.d and n.campus_id = m.campus_id and n.code = m.code and n.kind = 'late'
                                and public.hhmm_minutes(m.start_time) + coalesce(n.delay_minutes, 0) - s.minutes_before = k.mins)))
    or exists (select 1 from public.class_notices n
               where n.notice_date = k.d and n.campus_id = s.campus_id and n.code = any(s.codes) and n.kind in ('test', 'extra')
                 and public.hhmm_minutes(n.start_time) - s.minutes_before = k.mins));
$$;
-- Only the send-push function (service_role) may call it: subscriptions are private.
revoke all on function public.due_push_subscriptions(timestamptz) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.due_push_subscriptions(timestamptz) to service_role;
  end if;
end $$;

create or replace function public.app_schema_version() returns int
language sql immutable as $$ select 9 $$;
grant execute on function public.app_schema_version() to anon, authenticated;

commit;
