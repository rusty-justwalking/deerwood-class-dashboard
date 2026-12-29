grant usage on schema public to service_role;
grant select, insert, update, delete on public.academic_terms, public.schedule_imports, public.schedule_classes, public.import_warnings to service_role;
grant usage, select on all sequences in schema public to service_role;;