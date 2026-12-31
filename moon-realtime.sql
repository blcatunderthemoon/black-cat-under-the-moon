-- Run as postgres in Supabase SQL Editor. No chat tables or publication required.
begin;
create or replace function public.moon_inbox_allowed()
returns boolean language sql stable security invoker set search_path = ''
as $$
  select coalesce(
    auth.uid() is not null and
    split_part(realtime.topic(), ':', 3) ~ '^[0-9a-f]{64}$' and
    realtime.topic() = 'moon:v1:' || split_part(realtime.topic(), ':', 3) || ':' ||
      case when auth.jwt()->'app_metadata'->>'eros_test_pair' is not null then
        'qa:' || (auth.jwt()->'app_metadata'->>'eros_test_pair') || ':' ||
          (auth.jwt()->'app_metadata'->>'eros_side')
      else 'user:' || auth.uid()::text end, false);
$$;
revoke all on function public.moon_inbox_allowed() from public;
grant execute on function public.moon_inbox_allowed() to authenticated, anon;
drop policy if exists moon_inbox_read on realtime.messages;
drop policy if exists moon_inbox_guard on realtime.messages;
drop policy if exists moon_inbox_no_send on realtime.messages;
create policy moon_inbox_read on realtime.messages for select to authenticated
using (extension='broadcast' and (select public.moon_inbox_allowed()));
-- Restrict this namespace even if another application grants broad access.
create policy moon_inbox_guard on realtime.messages as restrictive for select to anon,authenticated
using ((select realtime.topic()) not like 'moon:v1:%'
  or (extension='broadcast' and (select public.moon_inbox_allowed())));
create policy moon_inbox_no_send on realtime.messages as restrictive for insert to anon,authenticated
with check ((select realtime.topic()) not like 'moon:v1:%');
commit;

select policyname, permissive, cmd from pg_policies
where schemaname='realtime' and tablename='messages' and policyname like 'moon_inbox_%';
