-- Prepared locally only. Apply to an isolated database before any promotion.
-- Defines one approved current-semester activation operation. Applying this file alone changes no schedule data.
create or replace function public.replace_schedule(
  p_name text, p_slug text, p_filename text, p_sheet text,
  p_classes jsonb, p_warnings jsonb, p_approved boolean
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_term uuid;
  v_import uuid;
  v_count integer;
begin
  if p_approved is distinct from true then raise exception 'Replacement and activation approval is required'; end if;
  if nullif(btrim(p_name), '') is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     or nullif(p_filename, '') is null or nullif(p_sheet, '') is null then
    raise exception 'Term and source metadata are required';
  end if;
  if p_classes is null or jsonb_typeof(p_classes) <> 'array' or jsonb_array_length(p_classes) = 0
     or p_warnings is null or jsonb_typeof(p_warnings) <> 'array' then
    raise exception 'Schedule rows and warning array are required';
  end if;
  -- All semesters share one activation lock: exactly one current schedule survives.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('fscj-current-schedule', 0));
  insert into public.academic_terms(name, slug, is_default, is_published)
    values (p_name, p_slug, false, false)
    on conflict (slug) do update set name = excluded.name
    returning id into v_term;
  insert into public.schedule_imports(term_id, source_filename, source_sheet, row_count, warning_count, status)
    values (v_term, p_filename, p_sheet, jsonb_array_length(p_classes), jsonb_array_length(p_warnings), 'processing')
    returning id into v_import;
  -- Retain term/import/warning metadata for audit; replace only the live meeting records.
  delete from public.schedule_classes;
  insert into public.schedule_classes(id, term_id, import_id, session_raw, session_group, subject, catalog, course_code, title, class_number, enrollment, location_raw, start_date, end_date, room_raw, room_display, start_time_raw, end_time_raw, start_minutes, end_minutes, start_time_display, end_time_display, meeting_pattern_raw, weekdays, instructor_first, instructor_last, instructor_display, source_row)
    select v_term::text || '-' || c.class_number || '-' || c.source_row::text, v_term, v_import, c.session_raw, c.session_group, c.subject, c.catalog, c.course_code, c.title, c.class_number, c.enrollment, c.location_raw, c.start_date, c.end_date, c.room_raw, c.room_display, c.start_time_raw, c.end_time_raw, c.start_minutes, c.end_minutes, c.start_time_display, c.end_time_display, c.meeting_pattern_raw, c.weekdays, c.instructor_first, c.instructor_last, c.instructor_display, c.source_row
    from jsonb_to_recordset(p_classes) as c(
      session_raw text,
      session_group text,
      subject text,
      catalog text,
      course_code text,
      title text,
      class_number text,
      enrollment integer,
      location_raw text,
      start_date date,
      end_date date,
      room_raw text,
      room_display text,
      start_time_raw text,
      end_time_raw text,
      start_minutes integer,
      end_minutes integer,
      start_time_display text,
      end_time_display text,
      meeting_pattern_raw text,
      weekdays text[],
      instructor_first text,
      instructor_last text,
      instructor_display text,
      source_row integer
    );
  get diagnostics v_count = row_count;
  if v_count <> jsonb_array_length(p_classes) or exists (
    select 1 from public.schedule_classes c where c.term_id = v_term and (
      nullif(c.class_number, '') is null or nullif(c.subject, '') is null or nullif(c.catalog, '') is null
      or nullif(c.title, '') is null or nullif(c.session_raw, '') is null or c.source_row < 2
      or c.start_date > c.end_date or c.enrollment < 0
      or coalesce(upper(btrim(c.location_raw)), '') not in ('CECIL','DEERWOOD','DOWNTOWN','KENT','NASSAU','NORTH','SOUTH','ONLINE')
      or (upper(btrim(coalesce(c.location_raw, ''))) <> 'ONLINE' and upper(btrim(coalesce(c.room_raw, ''))) <> 'ONLINE' and
        (c.start_minutes < 0 or c.end_minutes <= c.start_minutes or c.end_minutes >= 1440 or cardinality(c.weekdays) = 0
         or not c.weekdays <@ array['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']::text[]))
    )
  ) then raise exception 'Invalid schedule records'; end if;
  insert into public.import_warnings(import_id, source_row, code, message)
    select v_import, w.row, w.code, w.message
    from jsonb_to_recordset(p_warnings) as w(row integer, code text, message text);
  update public.academic_terms set is_published = (id = v_term), is_default = (id = v_term), updated_at = clock_timestamp();
  update public.schedule_imports set status = 'completed' where id = v_import;
  -- No exception handler: any error rolls back every write, including deletion.
  return jsonb_build_object('termId', v_term, 'importId', v_import, 'recordCount', v_count, 'active', true);
end;
$$;
revoke all on function public.replace_schedule(text,text,text,text,jsonb,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.replace_schedule(text,text,text,text,jsonb,jsonb,boolean) to service_role;
