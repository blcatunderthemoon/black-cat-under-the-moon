begin;
create table if not exists public.moon_domain_import_001(domain text primary key);
alter table public.moon_domain_import_001 enable row level security;
revoke all on public.moon_domain_import_001 from public, anon, authenticated;
commit;
select count(*) as imported from public.moon_domain_import_001;
