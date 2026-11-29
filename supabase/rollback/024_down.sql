-- Reverte a 024: volta o set_admin_mode da 023 (Dev troca de modo sozinho) e remove o padrão Modo Cliente do Dev.
drop trigger if exists profiles_dev_modo on public.profiles;
drop function if exists public.dev_modo_padrao();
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
