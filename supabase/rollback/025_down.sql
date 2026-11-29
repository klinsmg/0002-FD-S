-- Reverte a 025: o Dev volta a precisar da confirmação 2FA (admin_stepup) para as telas da loja (is_admin da 023).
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
