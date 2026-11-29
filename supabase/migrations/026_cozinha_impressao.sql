-- 026: Cozinha e impressão.
--   Fluxo: Novo (pending) -> caixa CONFIRMA (confirmed) -> Cozinha: Em preparo -> Pronto. A Loja continua podendo tudo.
--   Cozinha: conta Google liberada pela Loja (tabela kitchen_staff, como os entregadores). Vê SÓ os pedidos confirmados e
--   em preparo, sem telefone, endereço ou valores (kitchen_orders), e só move confirmed->preparing->ready (kitchen_move).
--   Impressão: a Loja liga/desliga e escolhe as vias (entrega, cozinha) em store_settings.

-- 1) o caixa confirma o pedido (pending -> confirmed); o resto do fluxo continua igual (012/015)
create or replace function public.order_status_ok(p_de public.order_status, p_para public.order_status, p_tipo text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_de = p_para
      or (p_para = 'cancelled' and p_de not in ('delivered', 'cancelled'))
      or (p_de = 'pending' and p_para = 'confirmed')
      or (p_de in ('pending', 'confirmed') and p_para = 'preparing')
      or (p_de = 'preparing' and p_para = 'ready')
      or (p_de = 'ready' and p_tipo <> 'delivery' and p_para = 'delivered');
$$;

-- 2) quem é da cozinha
create table if not exists public.kitchen_staff (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
comment on table public.kitchen_staff is 'Quem pode usar a tela da cozinha (/cozinha). Gerido pela Loja (admin_set_kitchen).';
alter table public.kitchen_staff enable row level security;
revoke all on public.kitchen_staff from anon, authenticated;
grant select on public.kitchen_staff to authenticated;
drop policy if exists kitchen_admin on public.kitchen_staff;
drop policy if exists kitchen_self on public.kitchen_staff;
create policy kitchen_admin on public.kitchen_staff for select to authenticated using ((select public.is_admin()));
create policy kitchen_self  on public.kitchen_staff for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.is_kitchen()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.kitchen_staff k where k.user_id = (select auth.uid()) and k.active);
$$;

-- Loja libera (ou tira) alguém da cozinha pelo e-mail da conta
create or replace function public.admin_set_kitchen(p_email text, p_active boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select u.id into v_id from auth.users u where lower(u.email) = lower(btrim(p_email)) limit 1;
  if v_id is null then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  insert into public.kitchen_staff (user_id, active) values (v_id, p_active)
  on conflict (user_id) do update set active = excluded.active;
  return v_id;
end;
$$;

create or replace function public.admin_list_kitchen()
returns table (user_id uuid, name text, email text, active boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select k.user_id, p.full_name, u.email::text, k.active
    from public.kitchen_staff k
    join auth.users u on u.id = k.user_id
    left join public.profiles p on p.id = k.user_id
   where public.is_admin()
   order by k.active desc, p.full_name nulls last;
$$;

-- 3) a fila da cozinha: só o necessário para preparar (sem telefone, endereço ou preços)
create or replace function public.kitchen_orders()
returns table (id uuid, order_number bigint, created_at timestamptz, order_type text, status public.order_status,
               customer_name text, notes text, items jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, o.order_number, o.created_at, o.order_type::text, o.status, o.customer_name, o.notes,
         coalesce((select jsonb_agg(jsonb_build_object(
                    'id', i.id, 'quantity', i.quantity, 'product_name', i.product_name, 'variant_label', i.variant_label,
                    'doneness', i.doneness, 'notes', i.notes,
                    'extras', coalesce((select jsonb_agg(jsonb_build_object('name', x.name, 'quantity', x.quantity))
                                          from public.order_item_extras x where x.order_item_id = i.id), '[]'::jsonb))
                    order by i.product_name)
                     from public.order_items i where i.order_id = o.id), '[]'::jsonb)
    from public.orders o
   where (public.is_kitchen() or public.is_admin())
     and o.status in ('confirmed', 'preparing')
   order by o.created_at
   limit 100;
$$;

-- a cozinha só anda confirmed -> preparing -> ready
create or replace function public.kitchen_move(p_order uuid, p_to public.order_status)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v_de public.order_status;
begin
  if not (public.is_kitchen() or public.is_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  select status into v_de from public.orders where id = p_order for update;
  if v_de is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not ((v_de = 'confirmed' and p_to = 'preparing') or (v_de = 'preparing' and p_to = 'ready')) then
    raise exception 'invalid_status_transition' using errcode = '23514';
  end if;
  update public.orders set status = p_to where id = p_order;
  return 'ok';
end;
$$;

revoke all on function public.is_kitchen(), public.admin_set_kitchen(text, boolean), public.admin_list_kitchen(),
  public.kitchen_orders(), public.kitchen_move(uuid, public.order_status) from public, anon;
grant execute on function public.is_kitchen(), public.admin_set_kitchen(text, boolean), public.admin_list_kitchen(),
  public.kitchen_orders(), public.kitchen_move(uuid, public.order_status) to authenticated;

-- 4) tempo real: a cozinha também escuta o canal 'loja' (a mensagem leva só id, número e status)
drop policy if exists tempo_real_ler on realtime.messages;
create policy tempo_real_ler on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and (
      ((select public.is_admin()) and (realtime.topic() = 'loja' or realtime.topic() like 'pedido:%'))
      or ((select public.is_kitchen()) and realtime.topic() = 'loja')
      or (realtime.topic() like 'pedido:%' and exists (
            select 1 from public.orders o
             where o.user_id = (select auth.uid()) and o.id::text = substr(realtime.topic(), 8)))
    )
  );

-- 5) impressão (a Loja liga/desliga e escolhe as vias)
alter table public.store_settings add column if not exists print_enabled  boolean not null default true;
alter table public.store_settings add column if not exists print_delivery boolean not null default true;
alter table public.store_settings add column if not exists print_kitchen  boolean not null default true;
