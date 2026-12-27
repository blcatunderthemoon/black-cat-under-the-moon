begin;
insert into moon_email_private.blocked(domain)
values ('useburnermail.com') on conflict (domain) do nothing;
commit;
select public.moon_before_user_created('{"user":{"email":"test@useburnermail.com"}}'::jsonb) as should_reject,
       public.moon_before_user_created('{"user":{"email":"test@gmail.com"}}'::jsonb) as should_allow;
