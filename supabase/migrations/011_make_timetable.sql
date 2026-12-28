-- 011_make_timetable.sql
-- Making a timetable from an earlier one (Admin -> Make timetable): drafts that students can't see,
-- who teaches what and when they are away, and publishing a draft in one step.
-- Nothing on the live timetable changes until an admin publishes. Run 001 to 010 first. Safe to run twice.
begin;

-- 1. Drafts, and a copy of each timetable that a published draft replaced. -------------------------
create table if not exists public.timetable_plans (
  id           uuid primary key default gen_random_uuid(),
  campus_id    text not null references public.campuses(id) on delete cascade,
  name         text not null check (char_length(trim(name)) between 1 and 120),
  kind         text not null default 'draft' check (kind in ('draft', 'saved')),
  data         jsonb not null default '{}'::jsonb, -- draft: { classes, accepted }; saved: { rows }
  rev          int not null default 1, -- goes up with each save, so two admins can't overwrite each other unseen
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists timetable_plans_campus_idx on public.timetable_plans (campus_id, updated_at desc);

-- 2. Lecturers for planning. They need no account. -------------------------------------------------
create table if not exists public.teaching_staff (
  id         uuid primary key default gen_random_uuid(),
  campus_id  text not null references public.campuses(id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 140),
  codes      text[] not null default '{}',
  busy       jsonb not null default '[]'::jsonb check (jsonb_typeof(busy) = 'array'), -- [{ day, start, end }]
  updated_at timestamptz not null default now()
);
create unique index if not exists teaching_staff_name_idx on public.teaching_staff (campus_id, lower(name));

-- Only the campus's admins: when a lecturer is away is nobody else's business.
alter table public.timetable_plans enable row level security;
alter table public.teaching_staff enable row level security;
revoke all on public.timetable_plans, public.teaching_staff from anon;
grant select, insert, update, delete on public.timetable_plans, public.teaching_staff to authenticated;
drop policy if exists "timetable_plans: campus admin" on public.timetable_plans;
create policy "timetable_plans: campus admin" on public.timetable_plans for all to authenticated
  using (public.is_campus_admin(campus_id)) with check (public.is_campus_admin(campus_id));
drop policy if exists "teaching_staff: campus admin" on public.teaching_staff;
create policy "teaching_staff: campus admin" on public.teaching_staff for all to authenticated
  using (public.is_campus_admin(campus_id)) with check (public.is_campus_admin(campus_id));

-- 3. Publish: all of it or none of it. -------------------------------------------------------------
-- The app works out which rows change (js/lib/scheduler.js publishDiff), so a class that only moved keeps
-- its id and its students. Group and staff timetables are never touched. p_semester starts a new semester.
create or replace function public.publish_timetable(p_plan uuid, p_insert jsonb, p_update jsonb, p_remove uuid[], p_semester text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_plan   public.timetable_plans;
  v_old    jsonb;
  v_label  text;
  v_ids    uuid[];
  v_added  int; v_changed int; v_removed int;
begin
  select * into v_plan from public.timetable_plans where id = p_plan;
  if not found or not public.is_campus_admin(v_plan.campus_id) then
    raise exception 'Only an admin of this campus can publish its timetable' using errcode = '42501';
  end if;
  if v_plan.kind <> 'draft' then raise exception 'Start a draft from this timetable first' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('publish_timetable:' || v_plan.campus_id));

  -- Every row being changed or removed must still be there, on a course of this campus.
  select coalesce(array_agg(x), '{}') into v_ids from (
    select unnest(coalesce(p_remove, '{}')) as x
    union all select (u ->> 'id')::uuid from jsonb_array_elements(coalesce(p_update, '[]')) u) t;
  if (select count(*) from public.modules m join public.programmes p on p.id = m.programme_id and p.kind = 'course'
      where m.id = any(v_ids) and m.campus_id = v_plan.campus_id) <> coalesce(array_length(v_ids, 1), 0) then
    raise exception 'The timetable changed in the meantime. Check the changes again, then publish.' using errcode = '40001';
  end if;
  if exists (select 1 from jsonb_array_elements(coalesce(p_insert, '[]')) i
             where not exists (select 1 from public.programmes p where p.id = (i ->> 'programme_id')::uuid
                               and p.campus_id = v_plan.campus_id and p.kind = 'course')) then
    raise exception 'A class belongs to a course that is not on this campus' using errcode = '22023';
  end if;

  -- Keep what is being replaced, so it can be used again.
  select jsonb_agg(jsonb_build_object('code', m.code, 'day', m.day, 'start_time', m.start_time, 'end_time', m.end_time,
                                      'venue', m.venue, 'lecturer', m.lecturer, 'programme_id', m.programme_id))
    into v_old from public.modules m join public.programmes p on p.id = m.programme_id and p.kind = 'course'
    where m.campus_id = v_plan.campus_id;
  select semester into v_label from public.campus_settings where campus_id = v_plan.campus_id;
  if v_old is not null then
    insert into public.timetable_plans (campus_id, name, kind, data)
      values (v_plan.campus_id, left(coalesce(nullif(trim(v_label), ''), 'Timetable'), 80) || ', until ' || to_char(now(), 'FMDD Mon YYYY'), 'saved', jsonb_build_object('rows', v_old));
  end if;

  delete from public.modules where id = any(coalesce(p_remove, '{}'));
  get diagnostics v_removed = row_count;
  update public.modules m set day = r.day, start_time = r.start_time, end_time = r.end_time, venue = r.venue, lecturer = r.lecturer
    from jsonb_to_recordset(coalesce(p_update, '[]')) as r(id uuid, day text, start_time text, end_time text, venue text, lecturer text)
    where m.id = r.id;
  get diagnostics v_changed = row_count;
  insert into public.modules (campus_id, code, day, start_time, end_time, venue, lecturer, programme_id)
    select v_plan.campus_id, r.code, r.day, r.start_time, r.end_time, r.venue, r.lecturer, r.programme_id
    from jsonb_to_recordset(coalesce(p_insert, '[]')) as r(code text, day text, start_time text, end_time text, venue text, lecturer text, programme_id uuid);
  get diagnostics v_added = row_count;

  if nullif(trim(p_semester), '') is not null then
    update public.campus_settings set semester = trim(p_semester), semester_version = semester_version + 1, updated_at = now()
      where campus_id = v_plan.campus_id;
  else
    update public.campus_settings set updated_at = now() where campus_id = v_plan.campus_id;
  end if;
  update public.timetable_plans set published_at = now() where id = p_plan;
  return jsonb_build_object('added', v_added, 'changed', v_changed, 'removed', v_removed);
end;
$$;
revoke all on function public.publish_timetable(uuid, jsonb, jsonb, uuid[], text) from public, anon;
grant execute on function public.publish_timetable(uuid, jsonb, jsonb, uuid[], text) to authenticated;

create or replace function public.app_schema_version() returns int
language sql immutable as $$ select 11 $$;
grant execute on function public.app_schema_version() to anon, authenticated;

commit;
