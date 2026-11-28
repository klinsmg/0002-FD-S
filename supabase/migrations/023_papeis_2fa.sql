-- 023: Admin Loja x Admin Dev no BANCO, Modo Avançado/Cliente, confirmação 2FA (step-up), códigos de recuperação,
-- anti-reuso de código TOTP e log de auditoria do painel.
--   profiles.role: 'customer' | 'admin' (= Admin Loja) | 'dev' (= Admin Dev: loja + área Dev). Antes o Dev vinha de uma
--     variável de ambiente (ADMIN_DEV_EMAILS); agora é o banco que decide, e mudar a role vale na próxima requisição.
--   is_admin() (todo o RLS da loja): aal2 + Modo Avançado + (Loja, ou Dev com confirmação 2FA recente nesta sessão).
--   O segredo TOTP continua no Supabase Auth (auth.mfa_factors, criptografado por eles); aqui só ficam hashes e registros.
-- Comparações de role usam ::text: o valor 'dev' acabou de entrar no enum e não pode ser usado como literal nesta transação.
-- Volta atrás: supabase/rollback/023_down.sql

alter type public.app_role add value if not exists 'dev';
comment on column public.profiles.role is 'customer (padrão), admin (Admin Loja) ou dev (Admin Dev). Só muda por SQL manual: nenhuma política nem permissão deixa o app alterar.';

-- 1) Modo Avançado / Modo Cliente (só admins usam; fica salvo e volta no próximo login)
alter table public.profiles add column if not exists admin_mode text not null default 'avancado';
alter table public.profiles drop constraint if exists profiles_admin_mode_check;
alter table public.profiles add constraint profiles_admin_mode_check check (admin_mode in ('avancado', 'cliente'));
-- (o grant de update de profiles continua só em full_name e phone: o modo muda só pela função abaixo)

create or replace function public.set_admin_mode(p_mode text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_mode not in ('avancado', 'cliente') then raise exception 'invalid_mode' using errcode = '22023'; end if;
  update public.profiles set admin_mode = p_mode
   where id = (select auth.uid()) and role::text in ('admin', 'dev');
  if not found then raise exception 'forbidden' using errcode = '42501'; end if;
  return p_mode;
end;
$$;
revoke all on function public.set_admin_mode(text) from public, anon;
grant execute on function public.set_admin_mode(text) to authenticated;

-- 2) confirmação 2FA (step-up): vale para a sessão (session_id do JWT), um escopo e um prazo curto. Só o servidor grava,
--    depois de conferir um código NOVO. 'loja' = Dev entrando nas telas da loja; 'risco' = ações de risco do Dev.
create table if not exists public.admin_stepup (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  session_id  uuid not null,
  scope       text not null check (scope in ('loja', 'risco')),
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);
create index if not exists admin_stepup_busca on public.admin_stepup (user_id, session_id, scope, expires_at desc);
revoke all on public.admin_stepup from anon, authenticated;
grant select on public.admin_stepup to authenticated;
alter table public.admin_stepup enable row level security;
drop policy if exists admin_stepup_dono on public.admin_stepup;
create policy admin_stepup_dono on public.admin_stepup for select to authenticated using (user_id = (select auth.uid()));

-- 3) códigos de recuperação (só o hash; cada um vale uma vez) e códigos TOTP já usados (anti-replay)
create table if not exists public.mfa_recovery_codes (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  code_hash   text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  used_at     timestamptz,
  created_at  timestamptz not null default now(),
  unique (user_id, code_hash)
);
create table if not exists public.mfa_used_codes (
  user_id     uuid not null references auth.users (id) on delete cascade,
  code_hash   text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  used_at     timestamptz not null default now(),
  primary key (user_id, code_hash)
);
revoke all on public.mfa_recovery_codes, public.mfa_used_codes from anon, authenticated;
alter table public.mfa_recovery_codes enable row level security;
alter table public.mfa_used_codes enable row level security;

-- 4) log de auditoria do painel (acessos negados, login, 2FA, confirmações, modo). Só o servidor grava; só o Dev lê.
create table if not exists public.admin_audit (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  user_id     uuid references auth.users (id) on delete set null,
  event       text not null check (event in ('acesso_negado', 'login_ok', 'login_falha', 'mfa_ok', 'mfa_falha', 'mfa_reuso',
                'mfa_cadastro', 'mfa_redefinido', 'mfa_recuperacao', 'stepup_ok', 'stepup_falha', 'modo')),
  route       text check (route is null or char_length(route) <= 200),
  ip          text check (ip is null or char_length(ip) <= 64),
  detail      jsonb
);
create index if not exists admin_audit_data on public.admin_audit (created_at desc);
create index if not exists admin_audit_user on public.admin_audit (user_id);
revoke all on public.admin_audit from anon, authenticated;
grant select on public.admin_audit to authenticated;
alter table public.admin_audit enable row level security;

-- 5) papéis
create or replace function public.is_dev()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2' and exists (
    select 1 from public.profiles p
     where p.id = (select auth.uid()) and p.role::text = 'dev' and p.admin_mode = 'avancado');
$$;

-- Acesso à loja (todo o RLS do painel passa por aqui).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2' and exists (
    select 1 from public.profiles p
     where p.id = (select auth.uid()) and p.admin_mode = 'avancado'
       and (p.role::text = 'admin'
            or (p.role::text = 'dev' and exists (
                  select 1 from public.admin_stepup s
                   where s.user_id = p.id and s.expires_at > now()
                     and s.session_id::text = (select auth.jwt()) ->> 'session_id'))));
$$;

revoke all on function public.is_dev() from public, anon;
grant execute on function public.is_dev() to authenticated;

drop policy if exists admin_audit_dev on public.admin_audit;
create policy admin_audit_dev on public.admin_audit for select to authenticated using ((select public.is_dev()));

-- 6) funções do servidor (service_role): o servidor já conferiu sessão, código e IP antes de chamar
create or replace function public.stepup_grant(p_user uuid, p_session uuid, p_scope text, p_minutes int)
returns timestamptz
language sql
security definer
set search_path = ''
as $$
  with lixo as (delete from public.admin_stepup where expires_at < now() - interval '1 day')
  insert into public.admin_stepup (user_id, session_id, scope, expires_at)
  values (p_user, p_session, p_scope, now() + make_interval(mins => least(greatest(p_minutes, 1), 240)))
  returning expires_at;
$$;

-- true = código ainda não usado (e agora fica marcado); false = reuso. Guarda 10 min (o TOTP vale ~90 s).
create or replace function public.mfa_code_once(p_user uuid, p_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.mfa_used_codes where used_at < now() - interval '10 minutes';
  insert into public.mfa_used_codes (user_id, code_hash) values (p_user, p_hash) on conflict do nothing;
  return found;
end;
$$;

create or replace function public.mfa_recovery_set(p_user uuid, p_hashes text[])
returns int
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(array_length(p_hashes, 1), 0) <> 10 then raise exception 'invalid_codes' using errcode = '22023'; end if;
  delete from public.mfa_recovery_codes where user_id = p_user;
  insert into public.mfa_recovery_codes (user_id, code_hash) select p_user, h from unnest(p_hashes) h;
  return 10;
end;
$$;

create or replace function public.mfa_recovery_use(p_user uuid, p_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.mfa_recovery_codes set used_at = now()
   where user_id = p_user and code_hash = p_hash and used_at is null;
  return found;
end;
$$;

create or replace function public.mfa_recovery_left(p_user uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.mfa_recovery_codes where user_id = p_user and used_at is null;
$$;

create or replace function public.audit_log(p_user uuid, p_event text, p_route text, p_ip text, p_detail jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.admin_audit (user_id, event, route, ip, detail)
  values (p_user, p_event, left(p_route, 200), nullif(left(btrim(coalesce(p_ip, '')), 64), ''), p_detail);
  if random() < 0.01 then delete from public.admin_audit where created_at < now() - interval '180 days'; end if;
end;
$$;

revoke all on function public.stepup_grant(uuid, uuid, text, int), public.mfa_code_once(uuid, text),
  public.mfa_recovery_set(uuid, text[]), public.mfa_recovery_use(uuid, text), public.mfa_recovery_left(uuid),
  public.audit_log(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.stepup_grant(uuid, uuid, text, int), public.mfa_code_once(uuid, text),
  public.mfa_recovery_set(uuid, text[]), public.mfa_recovery_use(uuid, text), public.mfa_recovery_left(uuid),
  public.audit_log(uuid, text, text, text, jsonb) to service_role;

-- 7) limite de tentativas: 'painel' (acessos negados às rotas do painel) e 'stepup' (códigos de confirmação)
alter table public.access_attempts drop constraint if exists access_attempts_action_check;
alter table public.access_attempts add constraint access_attempts_action_check
  check (action in ('pedido', 'login_admin', 'codigo_2fa', 'painel', 'stepup'));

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
    when 'stepup'      then v_janela := interval '15 minutes'; v_max_user := 6;  v_max_dev := 6;  v_max_ip := 15;
    when 'painel'      then v_janela := interval '15 minutes'; v_max_user := 30; v_max_dev := 30; v_max_ip := 60;
    else raise exception 'invalid_action' using errcode = '22023';
  end case;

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
  if random() < 0.02 then delete from public.access_attempts where created_at < now() - interval '7 days'; end if;
  return true;
end;
$$;
revoke all on function public.access_check(text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.access_check(text, text, text, uuid) to service_role;
