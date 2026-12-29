-- Disposable database only. The fixture represents an approved current schedule.
create function pg_temp.assert_true(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Assertion: %', message; end if; end $$;
create temp table receipts(label text primary key, receipt jsonb);
grant all on receipts to service_role;
set role service_role;
insert into receipts values ('first', public.replace_schedule('Fixture term', 'fixture-term', 'fixture.xlsx', 'Sheet1', '[{"session_raw":"A","session_group":"A Session","subject":"ENC","catalog":"1101","course_code":"ENC 1101","title":"Composition","class_number":"100","enrollment":5,"location_raw":"DEERWOOD","start_date":"2027-01-11","end_date":"2027-05-04","room_raw":"G701F16050","room_display":"F1605","start_time_raw":"08.00.am","end_time_raw":"09.00.am","start_minutes":480,"end_minutes":540,"start_time_display":"8:00 AM","end_time_display":"9:00 AM","meeting_pattern_raw":"M","weekdays":["Monday"],"instructor_first":"","instructor_last":"","instructor_display":"Staff TBA","source_row":2}]', '[]', true));
reset role;
select pg_temp.assert_true((select is_published and is_default from public.academic_terms where slug='fixture-term'), 'approved import activates in the same transaction');
-- Capture all application state and prove both unapproved and failed replacements leave it intact.
do $$
declare before_rows jsonb; before_imports jsonb; before_terms jsonb; before_warnings jsonb;
begin
  select jsonb_agg(to_jsonb(c) order by id) into before_rows from public.schedule_classes c;
  select jsonb_agg(to_jsonb(i) order by id) into before_imports from public.schedule_imports i;
  select jsonb_agg(to_jsonb(t) order by id) into before_terms from public.academic_terms t;
  select jsonb_agg(to_jsonb(w) order by id) into before_warnings from public.import_warnings w;
  begin
    perform public.replace_schedule('Unapproved','unapproved','bad.xlsx','Sheet1','[]','[]',false);
    raise exception 'Unapproved activation accepted';
  exception when raise_exception then
    if sqlerrm <> 'Replacement and activation approval is required' then raise; end if;
  end;
  begin
    perform public.replace_schedule('Next term','next-term','bad.xlsx','Sheet1','[{"start_date":"not-a-date"}]','[]',true);
    raise exception 'Expected replacement failure';
  exception when invalid_datetime_format then null;
  end;
  -- Failure after new rows have been inserted must also restore the old schedule.
  begin
    perform public.replace_schedule('Next term','next-term','bad-warnings.xlsx','Sheet1',
      (select jsonb_agg(to_jsonb(c)) from public.schedule_classes c),'[{"row":2,"code":null,"message":"invalid warning"}]',true);
    raise exception 'Expected warning insertion failure';
  exception when not_null_violation then null;
  end;
  if before_rows is distinct from (select jsonb_agg(to_jsonb(c) order by id) from public.schedule_classes c) then raise exception 'Rows changed after failure'; end if;
  if before_imports is distinct from (select jsonb_agg(to_jsonb(i) order by id) from public.schedule_imports i) then raise exception 'Partial audit remained'; end if;
  if before_terms is distinct from (select jsonb_agg(to_jsonb(t) order by id) from public.academic_terms t) then raise exception 'Term flags changed after failure'; end if;
  if before_warnings is distinct from (select jsonb_agg(to_jsonb(w) order by id) from public.import_warnings w) then raise exception 'Warnings changed after failure'; end if;
end $$;
set role service_role;
insert into receipts select 'second', public.replace_schedule('Next term','next-term','replacement.xlsx','Sheet1',
  (select jsonb_agg(to_jsonb(c)) from public.schedule_classes c), '[]', true);
reset role;
select pg_temp.assert_true((select count(*)=1 from public.schedule_classes), 'replacement must not append');
select pg_temp.assert_true((select count(*)=1 from public.academic_terms where is_published and is_default), 'exactly one active default term');
select pg_temp.assert_true((select not is_published and not is_default from public.academic_terms where slug='fixture-term'), 'old semester deactivated');
select pg_temp.assert_true((select count(*)=2 from public.schedule_imports), 'old import history preserved');
select pg_temp.assert_true(not has_function_privilege('anon','public.replace_schedule(text,text,text,text,jsonb,jsonb,boolean)','execute'), 'anon cannot replace');
select pg_temp.assert_true(not has_function_privilege('authenticated','public.replace_schedule(text,text,text,text,jsonb,jsonb,boolean)','execute'), 'authenticated cannot replace');
select pg_temp.assert_true(has_function_privilege('service_role','public.replace_schedule(text,text,text,text,jsonb,jsonb,boolean)','execute'), 'server can replace');
set role anon;
select pg_temp.assert_true((select count(*)=1 from public.academic_terms), 'only active term public');
select pg_temp.assert_true((select count(*)=1 from public.schedule_classes), 'active records public');
reset role;
