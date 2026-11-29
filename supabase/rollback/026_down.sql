-- Reverte a 026: tira a cozinha e a impressão; o fluxo volta ao da 015 (sem pending -> confirmed).
-- Pedidos que estiverem em 'confirmed' continuam válidos (o quadro antigo trata confirmed como Novo).
alter table public.store_settings drop column if exists print_enabled;
alter table public.store_settings drop column if exists print_delivery;
alter table public.store_settings drop column if exists print_kitchen;
drop policy if exists tempo_real_ler on realtime.messages;
create policy tempo_real_ler on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and (
      ((select public.is_admin()) and (realtime.topic() = 'loja' or realtime.topic() like 'pedido:%'))
      or (realtime.topic() like 'pedido:%' and exists (
            select 1 from public.orders o
             where o.user_id = (select auth.uid()) and o.id::text = substr(realtime.topic(), 8)))
    )
  );
drop function if exists public.kitchen_move(uuid, public.order_status);
drop function if exists public.kitchen_orders();
drop function if exists public.admin_list_kitchen();
drop function if exists public.admin_set_kitchen(text, boolean);
drop function if exists public.is_kitchen();
drop table if exists public.kitchen_staff;
create or replace function public.order_status_ok(p_de public.order_status, p_para public.order_status, p_tipo text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_de = p_para
      or (p_para = 'cancelled' and p_de not in ('delivered', 'cancelled'))
      or (p_de in ('pending', 'confirmed') and p_para = 'preparing')
      or (p_de = 'preparing' and p_para = 'ready')
      or (p_de = 'ready' and p_tipo <> 'delivery' and p_para = 'delivered');
$$;
