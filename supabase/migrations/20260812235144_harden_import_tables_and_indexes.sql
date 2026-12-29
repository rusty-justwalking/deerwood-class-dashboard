create index schedule_imports_term_idx on public.schedule_imports(term_id);
create index schedule_classes_import_idx on public.schedule_classes(import_id);
create index import_warnings_import_idx on public.import_warnings(import_id);
create policy "Import records are private" on public.schedule_imports for all to anon, authenticated using (false) with check (false);
create policy "Import warnings are private" on public.import_warnings for all to anon, authenticated using (false) with check (false);;