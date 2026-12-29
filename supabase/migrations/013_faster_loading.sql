-- 013_faster_loading.sql
-- Opens the app with one request instead of about nine, and sends the timetable only when it changed.
--   1. app_start() answers with the campus's whole timetable from a prepared copy, or with "nothing
--      changed" when the device already has that version.
--   2. Indexes for the look-ups that had none.
--   3. Limits on two things a stranger could abuse: reminder addresses and the size of a record.
-- Run 001 to 012 first. Safe to run twice.
begin;

-- 1. The prepared copy ------------------------------------------------------------------------------
-- core: courses, sessions, exams, settings. It changes rarely and is large.
-- news: announcements and class notices. It changes daily and is small, so a late-class notice does
-- not make every phone download the timetable again.
create table if not exists public.campus_feed (
  campus_id    text primary key references public.campuses(id) on delete cascade,
  core_version bigint not null default 1,
  news_version bigint not null default 1,
  built        bigint not null default 0, -- the core_version that body was last checked against
  changed      bigint not null default 0, -- the core_version at which body last became different
  body         json
);
alter table public.campus_feed alter column body set storage external; -- not compressed: it is read far more often than written
alter table public.campus_feed enable row level security;
revoke all on public.campus_feed from public, anon, authenticated;
insert into public.campus_feed (campus_id) select id from public.campuses on conflict (campus_id) do nothing;
update public.campus_feed set core_version = core_version + 1; -- in case this file changed what the copy holds

-- One statement, however many rows it writes, moves the number on once. In campus order, so two
-- people saving at the same moment wait for each other instead of deadlocking.
create or replace function public.touch_campus_feed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- A write that touched no row (one the row rules refused, for example) changes nothing here either.
  if not exists (select 1 from moved) then return null; end if;
  insert into public.campus_feed (campus_id) select id from public.campuses on conflict (campus_id) do nothing;
  perform 1 from public.campus_feed order by campus_id for update;
  if tg_argv[0] = 'news' then update public.campus_feed set news_version = news_version + 1;
  else update public.campus_feed set core_version = core_version + 1; end if;
  return null;
end;
$$;
do $$ declare t text; e text; begin
  foreach t in array array['campuses', 'faculties', 'programmes', 'modules', 'exams', 'campus_settings', 'official_documents', 'grading_scales', 'module_grading', 'announcements', 'class_notices'] loop
    foreach e in array array['insert', 'update', 'delete'] loop
      execute format('drop trigger if exists touch_campus_feed_%s on public.%I', e, t);
      execute format('create trigger touch_campus_feed_%s after %s on public.%I referencing %s table as moved for each statement execute function public.touch_campus_feed(%L)',
        e, e, t, case e when 'delete' then 'old' else 'new' end, case when t in ('announcements', 'class_notices') then 'news' else 'core' end);
    end loop;
    -- Visitors who are not signed in never write here. The row rules already refuse them; this stops them at the door.
    execute format('revoke insert, update, delete, truncate on public.%I from anon', t);
  end loop;
end $$;

-- What everybody may read. Groups still waiting for approval, and their sessions, are left out:
-- this function runs as its owner, so the row rules on programmes do not apply inside it.
create or replace function public.build_campus_feed(p_campus text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare v_body json;
begin
  perform 1 from public.campus_feed where campus_id = p_campus for update; -- one builds, the rest wait for it
  if exists (select 1 from public.campus_feed where campus_id = p_campus and built = core_version) then return; end if;
  -- Writers lock this row before they commit (touch_campus_feed), so nothing newer can slip in between.
  v_body := json_build_object(
    'settings',   (select row_to_json(s) from public.campus_settings s where s.campus_id = p_campus),
    'faculties',  (select coalesce(json_agg(x order by x.name), '[]') from public.faculties x where x.campus_id = p_campus),
    'programmes', (select coalesce(json_agg(x order by x.name), '[]') from public.programmes x where x.campus_id = p_campus and x.status = 'approved'),
    'modules',    (select coalesce(json_agg(x order by x.code, x.id), '[]') from public.modules x where x.campus_id = p_campus
                     and (x.programme_id is null or exists (select 1 from public.programmes p where p.id = x.programme_id and p.status = 'approved'))),
    'exams',      (select coalesce(json_agg(x order by x.exam_date, x.id), '[]') from public.exams x where x.campus_id = p_campus),
    'documents',  (select coalesce(json_agg(x order by x.created_at desc), '[]') from public.official_documents x where x.campus_id = p_campus),
    'scale',      (select row_to_json(g) from public.grading_scales g where g.campus_id = p_campus),
    'grading',    (select coalesce(json_agg(g order by g.code), '[]') from public.module_grading g where g.campus_id = p_campus));
  -- An edit on another campus moves every number on. If this campus reads the same, nobody downloads it again.
  update public.campus_feed set built = core_version, changed = case when body::text is distinct from v_body::text then core_version else changed end, body = v_body
  where campus_id = p_campus;
end;
$$;

-- p_core and p_news are the versions the device has. p_light leaves the timetable out: the sign-in
-- page only needs the campuses.
create or replace function public.app_start(p_campus text, p_core bigint default null, p_news bigint default null, p_light boolean default false)
returns json
language plpgsql volatile security definer set search_path = public as $$
declare f public.campus_feed; v_core json; v_news json;
begin
  select * into f from public.campus_feed where campus_id = p_campus;
  if found and not p_light and f.core_version is distinct from p_core then
    if f.built <> f.core_version then
      perform public.build_campus_feed(p_campus);
      select * into f from public.campus_feed where campus_id = p_campus;
    end if;
    if p_core is null or p_core < f.changed or p_core > f.core_version then v_core := f.body; end if;
  end if;
  if found and not p_light and f.news_version is distinct from p_news then
    v_news := json_build_object(
      'announcements', (select coalesce(json_agg(a), '[]') from (select * from public.announcements where (campus_id is null or campus_id = p_campus)
                          and (expires_at is null or expires_at > now()) order by created_at desc limit 100) a),
      'notices', (select coalesce(json_agg(n), '[]') from (select * from public.class_notices where campus_id = p_campus
                          and notice_date >= current_date - 1 order by notice_date limit 500) n));
  end if;
  return json_build_object('schema', public.app_schema_version(),
    'campuses', (select coalesce(json_agg(c order by c.sort), '[]') from public.campuses c),
    'semester', (select json_build_object('semester', semester, 'semester_version', semester_version, 'updated_at', updated_at) from public.campus_settings where campus_id = p_campus),
    'core_version', f.core_version, 'news_version', f.news_version, 'core', v_core, 'news', v_news);
end;
$$;
revoke all on function public.touch_campus_feed(), public.build_campus_feed(text) from public, anon, authenticated;
revoke all on function public.app_start(text, bigint, bigint, boolean) from public;
grant execute on function public.app_start(text, bigint, bigint, boolean) to anon, authenticated;

-- 2. Indexes --------------------------------------------------------------------------------------------
create index if not exists modules_programme_idx on public.modules (programme_id);
create index if not exists exams_programme_idx on public.exams (programme_id);
create index if not exists programmes_faculty_idx on public.programmes (faculty_id);
create index if not exists class_notices_date_idx on public.class_notices (notice_date);

-- 3. Limits ----------------------------------------------------------------------------------------------
-- The server sends a request to every address saved here, so only the browsers' own notification
-- services are accepted: Chrome, Edge, Samsung and Brave, then Firefox, Windows and Safari.
create or replace function public.is_push_service(p_endpoint text) returns boolean
language sql immutable as $$
  select coalesce(p_endpoint ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com|([a-z0-9-]+\.)*push\.apple\.com)/', false)
$$;
-- A whole hall on the campus Wi-Fi comes from one address, so 012's limits (1,000 look-ups, 500 new
-- accounts, 200 wrong passwords in 15 minutes) would stop real students on the first day of a semester.
-- Every account still locks after 5 wrong passwords, whatever address they come from.
create or replace function public.too_many(p_kind text, p_limit int) returns timestamptz
language sql stable security definer set search_path = public as $$
  select started + interval '15 minutes' from public.sign_in_attempts
  where source = public.request_source() and kind = p_kind and started = public.attempt_window()
    and attempts >= greatest(p_limit, case p_kind when 'lookup' then 5000 when 'signup' then 1500 when 'wrong' then 600 else 0 end);
$$;
revoke all on function public.too_many(text, int) from public, anon, authenticated;

create or replace function public.save_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text, p_campus text, p_student text,
  p_module_ids uuid[], p_minutes_before int default 10, p_reminders boolean default true)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_push_service(p_endpoint) or char_length(coalesce(p_p256dh, '')) not between 40 and 200 or char_length(coalesce(p_auth, '')) not between 10 and 60 then
    raise exception 'Not a notification address' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_module_ids), 0) > 300 or char_length(p_student) > 20 then
    raise exception 'Too many modules' using errcode = '22023';
  end if;
  if public.too_many('push', 3000) is not null then
    raise exception 'Too many tries from this internet connection. Wait 15 minutes, or use another connection.' using errcode = 'PT429';
  end if;
  insert into public.push_subscriptions (endpoint, p256dh, auth, campus_id, student_id, module_ids, codes, minutes_before, reminders, updated_at)
  values (p_endpoint, p_p256dh, p_auth, p_campus, nullif(trim(p_student), ''), coalesce(p_module_ids, '{}'),
          coalesce((select array_agg(distinct m.code) from public.modules m where m.id = any(p_module_ids) and m.campus_id = p_campus), '{}'),
          coalesce(p_minutes_before, 10), coalesce(p_reminders, true), now())
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh, auth = excluded.auth, campus_id = excluded.campus_id,
        student_id = excluded.student_id, module_ids = excluded.module_ids, codes = excluded.codes,
        minutes_before = excluded.minutes_before, reminders = excluded.reminders, updated_at = now();
  perform public.note_attempt('push');
end;
$$;

-- As in 007, with a limit on the size of what is saved.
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
  -- Real records are under 5 KB. Without a limit one account could fill the database.
  if octet_length((p_student->'extras')::text) > 100000 or octet_length((p_student->'tasks')::text) > 100000
     or octet_length((p_student->'study_plan')::text) > 50000 or octet_length((p_student->'history')::text) > 50000 then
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
    updated_at       = least(coalesce((p_student->>'updated_at')::timestamptz, now()), now() + interval '1 day') -- a wrong clock must not win for ever
  where id = v_id;
  return jsonb_build_object('student', (select to_jsonb(s) from public.students s where s.id = v_id));
end;
$$;

revoke all on function public.is_push_service(text) from public, anon, authenticated;

create or replace function public.app_schema_version() returns int
language sql immutable as $$ select 13 $$;
grant execute on function public.app_schema_version() to anon, authenticated;

commit;
