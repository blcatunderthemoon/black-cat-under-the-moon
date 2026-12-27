-- Supabase SQL Editor: first-round private media only. No legacy tables changed.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('moon-reveal-001','moon-reveal-001',false,2097152,array['image/jpeg']),
       ('moon-check-001','moon-check-001',false,2097152,array['image/jpeg'])
on conflict (id) do nothing;
do $$
begin
  if (select count(*) from storage.buckets where id in ('moon-reveal-001','moon-check-001')
      and not public and name=id and allowed_mime_types=array['image/jpeg'] and file_size_limit=2097152) <> 2 then
    raise exception 'Bucket name collision: review existing configuration before continuing';
  end if;
end $$;
-- Restrictive guard even if a previous app policy permitted all authenticated users.
drop policy if exists moon_round_001_server_only on storage.objects;
create policy moon_round_001_server_only on storage.objects as restrictive for all to anon,authenticated
using (bucket_id not in ('moon-reveal-001','moon-check-001'))
with check (bucket_id not in ('moon-reveal-001','moon-check-001'));
commit;
select id,public,file_size_limit,allowed_mime_types from storage.buckets
where id in ('moon-reveal-001','moon-check-001');
