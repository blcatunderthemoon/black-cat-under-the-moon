-- STAGING ONLY. One-time draft for the formal Alpha. Not used by the Redis test room.
begin;
create table public.eros_rounds (
 id text primary key, capacity int not null check(capacity between 2 and 40 and capacity%2=0),
 rules jsonb not null, open boolean not null default false
);
insert into public.eros_rounds values ('001',40,'{"minAge":18,"maxAge":35,"days":7,"reveal":true,"prompts":true}',false);
create table public.eros_entries (
 round_id text references public.eros_rounds, user_id uuid references auth.users,
 answers jsonb not null, consent_version text not null, joined_at timestamptz default now(),
 primary key(round_id,user_id)
);
create table public.eros_pairs (
 id uuid primary key default gen_random_uuid(), round_id text not null references public.eros_rounds,
 state text not null check(state in ('invited','active','ended')),
 started_at timestamptz, ended_at timestamptz, unique(round_id,id)
);
create table public.eros_members (
 round_id text not null, pair_id uuid not null, user_id uuid not null,
 accepted_at timestamptz, reveal_consent_at timestamptz,
 primary key(round_id,user_id), unique(pair_id,user_id),
 foreign key(round_id,user_id) references public.eros_entries,
 foreign key(round_id,pair_id) references public.eros_pairs(round_id,id)
);
create table public.eros_messages (
 seq bigint generated always as identity primary key, pair_id uuid not null,
 sender uuid not null, client_id uuid not null, body text not null check(length(trim(body)) between 1 and 500),
 created_at timestamptz not null default now(),
 foreign key(pair_id,sender) references public.eros_members(pair_id,user_id),
 unique(pair_id,sender,client_id)
);
create index on public.eros_messages(pair_id,seq);
create table public.eros_events (
 id uuid primary key default gen_random_uuid(), round_id text not null references public.eros_rounds,
 pseudonym uuid not null, event_day date not null,
 kind text not null check(kind in ('accepted','first_reply','mutual_day','prompt_used','revealed','ended','continued'))
);
do $$
declare t text;
begin
 foreach t in array array['eros_rounds','eros_entries','eros_pairs','eros_members','eros_messages','eros_events'] loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on public.%I from public, anon, authenticated',t);
   execute format('grant select,insert,update,delete on public.%I to service_role',t);
 end loop;
end $$;
-- Only a notification is broadcast. Recipients must fetch the text through the authorised API.
create function public.eros_notify() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform realtime.send(jsonb_build_object('seq',new.seq),'refresh','eros:'||new.pair_id::text,true);
 return new;
end $$;
revoke all on function public.eros_notify() from public,anon,authenticated;
create trigger eros_after_insert after insert on public.eros_messages
 for each row execute function public.eros_notify();
create function public.eros_can_receive(topic_name text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.eros_members m join public.eros_pairs p on m.pair_id=p.id
 where m.user_id=auth.uid() and p.state='active' and topic_name='eros:'||p.id::text);
$$;
revoke all on function public.eros_can_receive(text) from public,anon;
grant execute on function public.eros_can_receive(text) to authenticated;
create policy eros_receive on realtime.messages for select to authenticated
 using (extension='broadcast' and public.eros_can_receive((select realtime.topic())));
commit;
