-- 005_levels_groups_study_documents.sql
-- 1. Study levels (certificate ... PhD, IDE) on every programme.
-- 2. Extra groups and staff timetables that lecturers, class reps and admins can add.
--    Staff submissions stay hidden from students until a campus admin approves them,
--    and every module in such a timetable must name its lecturer.
-- 3. A personal study plan on each student record.
-- 4. Official released PDF timetables (composite, room, class, exam), kept in Storage.
-- Requires 001 to 004.
--
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to run again.

begin;

-- 1. Levels -----------------------------------------------------------------------
alter table public.programmes add column if not exists level text not null default 'undergraduate';
alter table public.programmes drop constraint if exists programmes_level_check;
alter table public.programmes add constraint programmes_level_check
  check (level in ('certificate', 'diploma', 'undergraduate', 'ide', 'postgraduate', 'masters', 'phd'));

-- Work out the level of existing programmes from their names. Only rows still on the
-- default are touched, so a level an admin has set by hand is never overwritten.
update public.programmes set level = 'ide'           where level = 'undergraduate' and name ~* '\mIDE\M';
update public.programmes set level = 'certificate'   where level = 'undergraduate' and name ~* 'certificate';
update public.programmes set level = 'diploma'       where level = 'undergraduate' and name ~* 'diploma';
update public.programmes set level = 'postgraduate' where level = 'undergraduate' and name ~* '(\mp\.?g\.?c\.?e\M|\mpostgraduate)';
update public.programmes set level = 'masters'       where level = 'undergraduate' and name ~* '(^m\.|\mmaster)';
update public.programmes set level = 'phd'           where level = 'undergraduate' and name ~* '\m(ph\.?d|doctor)';
create index if not exists programmes_level_idx on public.programmes (campus_id, level);

-- 2. Groups and staff timetables -----------------------------------------------------
-- A "programme" with kind 'group' or 'staff' is a timetable that is not a degree: a
-- society, a repeat group, a lecturer's own week. Its sessions are ordinary rows in
-- public.modules, so students pick them, and get reminders for them, like any course.
alter table public.programmes add column if not exists kind text not null default 'course';
alter table public.programmes drop constraint if exists programmes_kind_check;
alter table public.programmes add constraint programmes_kind_check check (kind in ('course', 'group', 'staff'));
alter table public.programmes add column if not exists status text not null default 'approved';
alter table public.programmes drop constraint if exists programmes_status_check;
alter table public.programmes add constraint programmes_status_check check (status in ('pending', 'approved', 'rejected'));
alter table public.programmes add column if not exists note text check (note is null or char_length(note) <= 500);
alter table public.programmes add column if not exists created_by uuid default auth.uid() references auth.users(id) on delete set null;
alter table public.modules add column if not exists lecturer text check (lecturer is null or char_length(lecturer) <= 140);

-- Admins, lecturers and class reps of a campus (super admins everywhere).
create or replace function public.is_campus_staff(c text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_super_admin()
      or exists (select 1 from public.staff
                 where user_id = auth.uid() and campus_id = c
                   and role in ('campus_admin', 'lecturer', 'class_rep'));
$$;

-- Every module of a group or staff timetable names its lecturer.
create or replace function public.modules_require_lecturer() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.programmes p where p.id = new.programme_id and p.kind in ('group', 'staff'))
     and nullif(trim(coalesce(new.lecturer, '')), '') is null then
    raise exception 'Name the lecturer for every module in a group or staff timetable' using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists modules_require_lecturer on public.modules;
create trigger modules_require_lecturer before insert or update on public.modules
  for each row execute function public.modules_require_lecturer();

-- Students see approved programmes only. The author and the campus admins also see
-- their pending and rejected ones.
drop policy if exists "programmes: read" on public.programmes;
create policy "programmes: read" on public.programmes for select
  using (status = 'approved' or created_by = auth.uid() or public.is_campus_admin(campus_id));

-- Staff may propose a group or staff timetable. It starts pending, and only an admin
-- (the existing "campus admin writes" policy) can approve it.
drop policy if exists "programmes: staff propose" on public.programmes;
create policy "programmes: staff propose" on public.programmes for insert to authenticated
  with check (kind in ('group', 'staff') and status = 'pending' and created_by = auth.uid()
              and faculty_id is null and public.is_campus_staff(campus_id));
drop policy if exists "programmes: author edits pending" on public.programmes;
create policy "programmes: author edits pending" on public.programmes for update to authenticated
  using (created_by = auth.uid() and status = 'pending' and kind in ('group', 'staff'))
  with check (created_by = auth.uid() and status = 'pending' and kind in ('group', 'staff')
              and faculty_id is null and public.is_campus_staff(campus_id));
drop policy if exists "programmes: author withdraws" on public.programmes;
create policy "programmes: author withdraws" on public.programmes for delete to authenticated
  using (created_by = auth.uid() and status in ('pending', 'rejected') and kind in ('group', 'staff'));

-- The author fills in their own pending timetable. To change a row they delete it and
-- add it again (the existing update rules stop non-admins relabelling a session).
drop policy if exists "modules: author adds to own pending group" on public.modules;
create policy "modules: author adds to own pending group" on public.modules for insert to authenticated
  with check (exists (select 1 from public.programmes p
                      where p.id = modules.programme_id and p.campus_id = modules.campus_id
                        and p.created_by = auth.uid() and p.status = 'pending' and p.kind in ('group', 'staff')));
drop policy if exists "modules: author removes from own pending group" on public.modules;
create policy "modules: author removes from own pending group" on public.modules for delete to authenticated
  using (exists (select 1 from public.programmes p
                 where p.id = modules.programme_id and p.created_by = auth.uid()
                   and p.status in ('pending', 'rejected') and p.kind in ('group', 'staff')));

-- 3. Personal study plan -------------------------------------------------------------
-- A list of { id, title, day, start, end, note } blocks. Students have no login, so it
-- is as private as the rest of the student record (see README, "Known limitation").
alter table public.students add column if not exists study_plan jsonb not null default '[]'::jsonb;
alter table public.students drop constraint if exists students_study_plan_check;
alter table public.students add constraint students_study_plan_check
  check (jsonb_typeof(study_plan) = 'array' and jsonb_array_length(study_plan) <= 200);

-- Migration 004 saves a student's record through student_save(), which copies a fixed
-- list of fields. Same function with study_plan added.
create or replace function public.student_save(p_token text, p_student jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions as $$
declare v_id text := public.student_token_owner(p_token);
begin
  if v_id is null or v_id is distinct from p_student->>'id' then return jsonb_build_object('error', 'signed_out'); end if;
  if jsonb_typeof(p_student->'module_ids') = 'array' and jsonb_array_length(p_student->'module_ids') > 300 then
    raise exception 'Too many modules' using errcode = '22023';
  end if;
  if jsonb_typeof(p_student->'history') = 'array' and jsonb_array_length(p_student->'history') > 50 then
    raise exception 'History too long' using errcode = '22023';
  end if;
  if jsonb_typeof(p_student->'study_plan') = 'array' and jsonb_array_length(p_student->'study_plan') > 200 then
    raise exception 'Study plan too long' using errcode = '22023';
  end if;
  if jsonb_typeof(p_student->'tasks') = 'array' and jsonb_array_length(p_student->'tasks') > 300 then
    raise exception 'Too many tasks' using errcode = '22023';
  end if;
  update public.students set
    name             = case when p_student ? 'name' then left(nullif(trim(p_student->>'name'), ''), 100) else name end,
    campus_id        = coalesce(p_student->>'campus_id', campus_id),
    module_ids       = case when jsonb_typeof(p_student->'module_ids') = 'array'
                         then array(select jsonb_array_elements_text(p_student->'module_ids')::uuid) else module_ids end,
    semester_version = coalesce((p_student->>'semester_version')::int, semester_version),
    history          = case when jsonb_typeof(p_student->'history') = 'array' then p_student->'history' else history end,
    study_plan       = case when jsonb_typeof(p_student->'study_plan') = 'array' then p_student->'study_plan' else study_plan end,
    tasks            = case when jsonb_typeof(p_student->'tasks') = 'array' then p_student->'tasks' else tasks end,
    updated_at       = coalesce((p_student->>'updated_at')::timestamptz, now())
  where id = v_id;
  return jsonb_build_object('student', (select to_jsonb(s) from public.students s where s.id = v_id));
end;
$$;

-- Homework, assignments and revision with a due date (see js/lib/tasks.js).
alter table public.students add column if not exists tasks jsonb not null default '[]'::jsonb;
alter table public.students drop constraint if exists students_tasks_check;
alter table public.students add constraint students_tasks_check
  check (jsonb_typeof(tasks) = 'array' and jsonb_array_length(tasks) <= 300);

-- 4. Official released timetables ----------------------------------------------------
create table if not exists public.official_documents (
  id          uuid primary key default gen_random_uuid(),
  campus_id   text not null references public.campuses(id) on delete cascade,
  kind        text not null check (kind in ('composite', 'room', 'class', 'exam')),
  title       text not null check (char_length(title) between 1 and 140),
  semester    text check (semester is null or char_length(semester) <= 80),
  file_path   text not null check (char_length(file_path) <= 300),   -- inside the storage bucket
  file_name   text not null check (char_length(file_name) <= 200),
  size_bytes  bigint check (size_bytes is null or size_bytes >= 0),
  uploaded_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists official_documents_lookup_idx on public.official_documents (campus_id, kind, created_at desc);
alter table public.official_documents enable row level security;
drop policy if exists "official_documents: read" on public.official_documents;
create policy "official_documents: read" on public.official_documents for select using (true);
drop policy if exists "official_documents: campus admin writes" on public.official_documents;
create policy "official_documents: campus admin writes" on public.official_documents for all
  using (public.is_campus_admin(campus_id)) with check (public.is_campus_admin(campus_id));
grant select on public.official_documents to anon, authenticated;
grant insert, update, delete on public.official_documents to authenticated;

-- The PDF files live in a public Storage bucket, in a folder named after the campus,
-- so a campus admin can write only into their own campus's folder. (Skipped where
-- Storage does not exist, such as the plain Postgres used by tests/db.)
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('official-timetables', 'official-timetables', true, 26214400, array['application/pdf'])
    on conflict (id) do update
      set public = true, file_size_limit = 26214400, allowed_mime_types = array['application/pdf'];

    drop policy if exists "official timetables: read" on storage.objects;
    create policy "official timetables: read" on storage.objects for select
      using (bucket_id = 'official-timetables');
    drop policy if exists "official timetables: admins upload" on storage.objects;
    create policy "official timetables: admins upload" on storage.objects for insert to authenticated
      with check (bucket_id = 'official-timetables' and public.is_campus_admin((storage.foldername(name))[1]));
    drop policy if exists "official timetables: admins replace" on storage.objects;
    create policy "official timetables: admins replace" on storage.objects for update to authenticated
      using (bucket_id = 'official-timetables' and public.is_campus_admin((storage.foldername(name))[1]))
      with check (bucket_id = 'official-timetables' and public.is_campus_admin((storage.foldername(name))[1]));
    drop policy if exists "official timetables: admins delete" on storage.objects;
    create policy "official timetables: admins delete" on storage.objects for delete to authenticated
      using (bucket_id = 'official-timetables' and public.is_campus_admin((storage.foldername(name))[1]));
  end if;
end $$;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'official_documents') then
    alter publication supabase_realtime add table public.official_documents;
  end if;
end $$;

-- 5. Schema version ---------------------------------------------------------------------
create or replace function public.app_schema_version() returns int
language sql immutable as $$ select 5 $$;
grant execute on function public.app_schema_version() to anon, authenticated;

commit;
