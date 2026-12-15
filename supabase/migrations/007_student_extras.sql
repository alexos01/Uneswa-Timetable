-- 007_student_extras.sql
-- Grades, focus sessions, Moodle calendar events and rotating-week settings, kept on the
-- student's record as one document (students.extras). Run 004, 005 and 006 first.
-- Safe to run twice.
begin;

alter table public.students add column if not exists extras jsonb not null default '{}'::jsonb;
alter table public.students drop constraint if exists students_extras_check;
alter table public.students add constraint students_extras_check
  check (jsonb_typeof(extras) = 'object' and pg_column_size(extras) <= 300000);

-- Same function as migration 005, with extras added to the fields a student may save.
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
  if jsonb_typeof(p_student->'extras') = 'object' and pg_column_size(p_student->'extras') > 300000 then
    raise exception 'Too much saved data' using errcode = '22023';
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
    extras           = case when jsonb_typeof(p_student->'extras') = 'object' then p_student->'extras' else extras end,
    updated_at       = coalesce((p_student->>'updated_at')::timestamptz, now())
  where id = v_id;
  return jsonb_build_object('student', (select to_jsonb(s) from public.students s where s.id = v_id));
end;
$$;

create or replace function public.app_schema_version() returns int
language sql immutable as $$ select 7 $$;
grant execute on function public.app_schema_version() to anon, authenticated;

commit;
