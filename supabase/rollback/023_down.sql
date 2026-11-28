-- Reverte a 023. O valor 'dev' do enum fica (Postgres não remove valor de enum); os Devs voltam a 'admin'.
update public.profiles set role = 'admin' where role::text = 'dev';
drop policy if exists admin_audit_dev on public.admin_audit;
drop function if exists public.set_admin_mode(text);
drop function if exists public.is_dev();
drop function if exists public.stepup_grant(uuid, uuid, text, int);
drop function if exists public.mfa_code_once(uuid, text);
drop function if exists public.mfa_recovery_set(uuid, text[]);
drop function if exists public.mfa_recovery_use(uuid, text);
drop function if exists public.mfa_recovery_left(uuid);
drop function if exists public.audit_log(uuid, text, text, text, jsonb);
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
     where p.id = (select auth.uid()) and p.role = 'admin'
  ) and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2';
$$;

drop table if exists public.admin_stepup, public.mfa_recovery_codes, public.mfa_used_codes, public.admin_audit;
alter table public.profiles drop column if exists admin_mode;
delete from public.access_attempts where action in ('painel', 'stepup');
alter table public.access_attempts drop constraint if exists access_attempts_action_check;
alter table public.access_attempts add constraint access_attempts_action_check check (action in ('pedido', 'login_admin', 'codigo_2fa'));
create or replace function public.access_check(p_action text, p_ip text, p_device text, p_user uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := p_user;  -- informado pelo servidor (JWT já verificado); ninguém chama isto pela API
  v_ip text := nullif(left(btrim(coalesce(p_ip, '')), 64), '');
  v_dev uuid := case when p_device ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then p_device::uuid end;
  v_janela interval; v_bloqueio interval := interval '15 minutes';
  v_max_user int; v_max_dev int; v_max_ip int;
begin
  case p_action
    when 'pedido'      then v_janela := interval '10 minutes'; v_max_user := 6;  v_max_dev := 6;  v_max_ip := 20;
    when 'login_admin' then v_janela := interval '15 minutes'; v_max_user := 10; v_max_dev := 8;  v_max_ip := 15;
    when 'codigo_2fa'  then v_janela := interval '15 minutes'; v_max_user := 6;  v_max_dev := 6;  v_max_ip := 15;
    else raise exception 'invalid_action' using errcode = '22023';
  end case;

  -- já bloqueado (qualquer uma das três chaves): recusa sem gravar de novo
  if exists (select 1 from public.access_attempts a
              where a.action = p_action and a.blocked and a.created_at > now() - v_bloqueio
                and ((v_uid is not null and a.user_id = v_uid) or (v_dev is not null and a.device = v_dev) or (v_ip is not null and a.ip = v_ip))) then
    return false;
  end if;

  if (v_uid is not null and (select count(*) from public.access_attempts a where a.action = p_action and a.user_id = v_uid and a.created_at > now() - v_janela) >= v_max_user)
     or (v_dev is not null and (select count(*) from public.access_attempts a where a.action = p_action and a.device = v_dev and a.created_at > now() - v_janela) >= v_max_dev)
     or (v_ip is not null and (select count(*) from public.access_attempts a where a.action = p_action and a.ip = v_ip and a.created_at > now() - v_janela) >= v_max_ip) then
    insert into public.access_attempts (action, user_id, ip, device, blocked) values (p_action, v_uid, v_ip, v_dev, true);
    return false;
  end if;

  insert into public.access_attempts (action, user_id, ip, device) values (p_action, v_uid, v_ip, v_dev);
  -- faxina ocasional: retenção de 7 dias
  if random() < 0.02 then delete from public.access_attempts where created_at < now() - interval '7 days'; end if;
  return true;
end;
$$;

revoke all on function public.access_check(text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.access_check(text, text, text, uuid) to service_role;

