begin;
-- 042: enable the standard seven-day trial policy for all eligible accounts.
-- Account-level one-time claims and existing recorded expiry dates remain authoritative.
insert into public.platform_settings(key,value) values ('trial_enabled','true'::jsonb)
on conflict(key) do update set value=excluded.value;
insert into public.platform_settings(key,value) values ('trial_duration_days','7'::jsonb)
on conflict(key) do update set value=excluded.value;
commit;
