-- 024: o Dev fica em Modo Cliente por padrão. Ligar o Modo Avançado do Dev só pelo servidor, depois de conferir
-- um código 2FA novo (na troca de modo ou no login do painel). A Loja continua trocando de modo sozinha.

-- 1) pela API, o Dev só pode IR para o Modo Cliente; o Avançado é gravado pelo servidor (chave de serviço)
create or replace function public.set_admin_mode(p_mode text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_mode not in ('avancado', 'cliente') then raise exception 'invalid_mode' using errcode = '22023'; end if;
  update public.profiles set admin_mode = p_mode
   where id = (select auth.uid())
     and (role::text = 'admin' or (role::text = 'dev' and p_mode = 'cliente'));
  if not found then raise exception 'forbidden' using errcode = '42501'; end if;
  return p_mode;
end;
$$;
revoke all on function public.set_admin_mode(text) from public, anon;
grant execute on function public.set_admin_mode(text) to authenticated;

-- 2) quem vira Dev começa em Modo Cliente
create or replace function public.dev_modo_padrao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role::text = 'dev' and (tg_op = 'INSERT' or old.role::text <> 'dev') then new.admin_mode := 'cliente'; end if;
  return new;
end;
$$;
revoke all on function public.dev_modo_padrao() from public, anon, authenticated;
drop trigger if exists profiles_dev_modo on public.profiles;
create trigger profiles_dev_modo before insert or update of role on public.profiles
  for each row execute function public.dev_modo_padrao();

-- 3) os Devs de hoje passam ao padrão
update public.profiles set admin_mode = 'cliente' where role::text = 'dev';
