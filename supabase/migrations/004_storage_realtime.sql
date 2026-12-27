-- Realtime: lets other devices and teammates see changes immediately (RLS still applies).
do $$ begin
  begin alter publication supabase_realtime add table public.records;
  exception when duplicate_object then null; when undefined_object then null; end;
end $$;

-- Private file bucket for future attachments. Path layout: <org_id>/<anything>.
-- Used by the Files page inside the workspace app.
do $$ begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('org-files', 'org-files', false, 5242880, array['image/jpeg','image/png','image/webp','image/gif','application/pdf','text/plain','text/csv',
      'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
    on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types, public = false;

    execute 'drop policy if exists org_files_read on storage.objects';
    execute $p$create policy org_files_read on storage.objects for select to authenticated
      using (bucket_id = 'org-files' and public.is_active_member(((storage.foldername(name))[1])::uuid))$p$;
    execute 'drop policy if exists org_files_write on storage.objects';
    execute $p$create policy org_files_write on storage.objects for insert to authenticated
      with check (bucket_id = 'org-files' and public.can_write(((storage.foldername(name))[1])::uuid, 'meta'))$p$;
    execute 'drop policy if exists org_files_update on storage.objects';
    execute $p$create policy org_files_update on storage.objects for update to authenticated
      using (bucket_id = 'org-files' and public.can_write(((storage.foldername(name))[1])::uuid, 'meta'))$p$;
    execute 'drop policy if exists org_files_delete on storage.objects';
    execute $p$create policy org_files_delete on storage.objects for delete to authenticated
      using (bucket_id = 'org-files' and public.is_org_admin(((storage.foldername(name))[1])::uuid))$p$;
  end if;
end $$;
