-- 020: safe editable transactional email templates.
begin;
create table if not exists public.platform_email_templates(
 event_type text primary key check(event_type in('trial_started','trial_ending','trial_ended')),
 subject text not null check(char_length(subject) between 3 and 160),
 heading text not null check(char_length(heading) between 2 and 120),
 body_text text not null check(char_length(body_text) between 5 and 2000),
 active boolean not null default true,
 updated_by uuid references auth.users(id),
 updated_at timestamptz not null default now()
);
alter table public.platform_email_templates enable row level security;
revoke all on public.platform_email_templates from anon,authenticated;
insert into public.platform_email_templates(event_type,subject,heading,body_text) values
('trial_started','Your QELVYRO 7-day trial has started','Welcome to QELVYRO','Your full-access trial is now active. Explore the workspace and set up your business. Your trial ends {{trial_end}}.'),
('trial_ending','Your QELVYRO trial is ending soon','Your trial is ending soon','Your full-access trial is scheduled to end {{trial_end}}. Choose a plan before expiry to keep creating and updating business records.'),
('trial_ended','Your QELVYRO trial has ended','Your trial has ended','Your workspace data is retained. Choose a paid plan to restore normal workspace operations.')
on conflict(event_type) do nothing;
create or replace function public.platform_list_email_templates()
returns table(event_type text,subject text,heading text,body_text text,active boolean,updated_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.platform_has_permission('notifications.read') then raise exception 'not allowed' using errcode='42501'; end if;
 return query select t.event_type,t.subject,t.heading,t.body_text,t.active,t.updated_at from public.platform_email_templates t order by t.event_type;
end $$;
create or replace function public.platform_save_email_template(p_event_type text,p_subject text,p_heading text,p_body_text text,p_active boolean)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.platform_has_permission('notifications.write') then raise exception 'not allowed' using errcode='42501'; end if;
 if p_event_type not in('trial_started','trial_ending','trial_ended') then raise exception 'unsupported template type' using errcode='22023'; end if;
 if char_length(btrim(coalesce(p_subject,''))) not between 3 and 160 or char_length(btrim(coalesce(p_heading,''))) not between 2 and 120 or char_length(btrim(coalesce(p_body_text,''))) not between 5 and 2000 then raise exception 'template fields are outside allowed lengths' using errcode='22023'; end if;
 if p_body_text ~* '<\s*/?\s*[a-z][^>]*>' then raise exception 'HTML is not allowed in email body text' using errcode='22023'; end if;
 if p_body_text ~ '\{\{(?!trial_end\}\})' then raise exception 'only {{trial_end}} placeholder is supported' using errcode='22023'; end if;
 insert into public.platform_email_templates(event_type,subject,heading,body_text,active,updated_by,updated_at)
 values(p_event_type,btrim(p_subject),btrim(p_heading),btrim(p_body_text),coalesce(p_active,false),auth.uid(),now())
 on conflict(event_type) do update set subject=excluded.subject,heading=excluded.heading,body_text=excluded.body_text,active=excluded.active,updated_by=auth.uid(),updated_at=now();
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'email_template.updated',p_event_type,jsonb_build_object('active',p_active));
end $$;
grant execute on function public.platform_list_email_templates() to authenticated;
grant execute on function public.platform_save_email_template(text,text,text,text,boolean) to authenticated;
commit;
