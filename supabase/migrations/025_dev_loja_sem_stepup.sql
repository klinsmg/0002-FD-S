-- 025: no Modo Dev, as telas da loja abrem sem confirmação 2FA extra. O Modo Dev já exige login com senha + 2FA (aal2),
-- role 'dev' no banco, o e-mail em ADMIN_DEV_EMAILS (servidor) e um código 2FA para ligar o modo (024).
-- A confirmação 2FA (admin_stepup, escopo 'risco') continua só para as ações de alto risco do Dev.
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
       and p.role::text in ('admin', 'dev'));
$$;
