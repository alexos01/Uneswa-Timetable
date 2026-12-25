-- 008_grading_rules.sql
-- Official marking schemes. Staff have the final say on how marks count:
--   * grading_scales: one GPA scale per campus, set by campus admins (and super admins).
--   * module_grading: per module, its credits (how much it counts towards the GPA) and how much each
--     kind of work counts (assignments, quizzes, tests, exams, practicals), set by the module's lecturer,
--     its class rep, or a campus admin. A class rep cannot overrule a lecturer or admin.
-- Students read both; where staff set nothing, a student's own scheme (in students.extras) applies.
-- Run 001 to 007 first. Safe to run twice.
begin;

-- 1. Campus GPA scale ------------------------------------------------------------------
create table if not exists public.grading_scales (
  campus_id       text primary key references public.campuses(id) on delete cascade,
  bands           jsonb not null,
  updated_by      uuid default auth.uid(),
  updated_by_name text,
  updated_at      timestamptz not null default now()
);
alter table public.grading_scales drop constraint if exists grading_scales_bands_check;
alter table public.grading_scales add constraint grading_scales_bands_check
  check (jsonb_typeof(bands) = 'array' and jsonb_array_length(bands) between 2 and 20 and pg_column_size(bands) <= 4000);

-- 2. Per-module scheme -----------------------------------------------------------------
create table if not exists public.module_grading (
  campus_id   text not null references public.campuses(id) on delete cascade,
  code        text not null check (char_length(code) between 1 and 20),
  credits     numeric check (credits is null or (credits > 0 and credits <= 60)),
  weights     jsonb not null default '{}'::jsonb,
  set_by      uuid default auth.uid(),
  set_by_role text,
  set_by_name text,
  updated_at  timestamptz not null default now(),
  primary key (campus_id, code)
);

-- Weights: only known kinds, each 0-100, adding up to 100 (half a percent either way for rounding).
create or replace function public.valid_grading_weights(w jsonb) returns boolean
language sql immutable as $$
  select jsonb_typeof(w) = 'object'
    and not exists (select 1 from jsonb_each(w) e
                    where e.key not in ('test', 'assignment', 'quiz', 'exam', 'practical', 'other')
                       or jsonb_typeof(e.value) <> 'number'
                       or (e.value)::numeric <= 0 or (e.value)::numeric > 100)
    and (select coalesce(sum((e.value)::numeric), 0) from jsonb_each(w) e) between 99.5 and 100.5;
$$;
alter table public.module_grading drop constraint if exists module_grading_weights_check;
alter table public.module_grading add constraint module_grading_weights_check check (public.valid_grading_weights(weights));

-- 3. Who set it: filled in by the database, never trusted from the browser --------------
create or replace function public.grading_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role text;
  v_name text;
  v_rank int;
  v_old_rank int;
begin
  select role, coalesce(nullif(display_name, ''), email) into v_role, v_name from public.staff where user_id = auth.uid();
  if public.is_campus_admin(new.campus_id) then
    v_role := case when public.is_super_admin() then 'super_admin' else 'campus_admin' end;
  end if;
  if tg_table_name = 'grading_scales' then
    new.updated_by := auth.uid(); new.updated_by_name := v_name; new.updated_at := now();
    return new;
  end if;
  v_rank := case v_role when 'class_rep' then 1 when 'lecturer' then 2 else 3 end;
  if tg_op = 'UPDATE' then
    v_old_rank := case when old.set_by_role is null then 0 when old.set_by_role = 'class_rep' then 1 when old.set_by_role = 'lecturer' then 2 else 3 end;
    if v_rank < least(2, v_old_rank) then
      raise exception 'This scheme was set by a lecturer or admin. Ask them to change it.' using errcode = '42501';
    end if;
  end if;
  new.set_by := auth.uid(); new.set_by_role := v_role; new.set_by_name := v_name; new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists grading_scales_stamp on public.grading_scales;
create trigger grading_scales_stamp before insert or update on public.grading_scales
  for each row execute function public.grading_stamp();
drop trigger if exists module_grading_stamp on public.module_grading;
create trigger module_grading_stamp before insert or update on public.module_grading
  for each row execute function public.grading_stamp();

-- A class rep may not delete a scheme a lecturer or admin set.
create or replace function public.module_grading_delete_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_campus_admin(old.campus_id)
     and exists (select 1 from public.staff where user_id = auth.uid() and role = 'class_rep')
     and old.set_by_role in ('lecturer', 'campus_admin', 'super_admin') then
    raise exception 'This scheme was set by a lecturer or admin. Ask them to change it.' using errcode = '42501';
  end if;
  return old;
end;
$$;
drop trigger if exists module_grading_delete on public.module_grading;
create trigger module_grading_delete before delete on public.module_grading
  for each row execute function public.module_grading_delete_guard();

-- 4. Row-level security ------------------------------------------------------------------
alter table public.grading_scales enable row level security;
alter table public.module_grading enable row level security;

drop policy if exists "grading_scales: everyone reads" on public.grading_scales;
create policy "grading_scales: everyone reads" on public.grading_scales for select using (true);
drop policy if exists "grading_scales: campus admin writes" on public.grading_scales;
create policy "grading_scales: campus admin writes" on public.grading_scales for all
  using (public.is_campus_admin(campus_id)) with check (public.is_campus_admin(campus_id));

drop policy if exists "module_grading: everyone reads" on public.module_grading;
create policy "module_grading: everyone reads" on public.module_grading for select using (true);
drop policy if exists "module_grading: staff of the module write" on public.module_grading;
create policy "module_grading: staff of the module write" on public.module_grading for all
  using (public.is_campus_admin(campus_id) or public.teaches(campus_id, code))
  with check (public.is_campus_admin(campus_id) or public.teaches(campus_id, code));

grant select on public.grading_scales, public.module_grading to anon, authenticated;
grant insert, update, delete on public.grading_scales, public.module_grading to authenticated;

-- Live updates: a lecturer's change reaches students' open apps.
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['grading_scales', 'module_grading'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

create or replace function public.app_schema_version() returns int
language sql immutable as $$ select 8 $$;
grant execute on function public.app_schema_version() to anon, authenticated;

commit;
