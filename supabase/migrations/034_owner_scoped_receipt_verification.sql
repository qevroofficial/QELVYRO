-- 034: allow a signed-in workspace owner to request verification of their own attached receipt.
-- Additive proposal. Review and test on a disposable database before applying anywhere.
begin;

create or replace function public.my_payment_receipt_path(p_submission uuid)
returns text
language plpgsql
stable
security definer
set search_path=public
as $$
declare v_path text;
begin
  if auth.uid() is null then
    raise exception 'sign in required' using errcode='28000';
  end if;

  select s.receipt_path into v_path
  from public.manual_payment_submissions s
  where s.id = p_submission
    and s.user_id = auth.uid()
    and s.status in ('pending','under_review','more_info')
    and s.receipt_path is not null
    and public.org_role(s.org_id) = 'owner';

  if v_path is null then
    raise exception 'receipt not found or not permitted' using errcode='42501';
  end if;

  return v_path;
end;
$$;

revoke all on function public.my_payment_receipt_path(uuid) from public, anon;
grant execute on function public.my_payment_receipt_path(uuid) to authenticated;


create or replace function public.validate_invitation_email_token(
  p_org uuid, p_email text, p_token text
) returns boolean
language plpgsql
stable
security definer
set search_path=public
as $$
begin
  if auth.uid() is null or not public.is_org_admin(p_org) then
    raise exception 'workspace admin access required' using errcode='42501';
  end if;
  if p_email is null or p_token is null or char_length(p_token) <> 64 then
    return false;
  end if;
  return exists (
    select 1 from public.invitations i
    where i.org_id = p_org
      and lower(i.email) = lower(btrim(p_email))
      and i.token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex')
      and i.status = 'pending'
      and i.expires_at > now()
  );
end;
$$;

revoke all on function public.validate_invitation_email_token(uuid,text,text) from public, anon;
grant execute on function public.validate_invitation_email_token(uuid,text,text) to authenticated;

commit;
