import { cache } from 'react';
import { usuarioAtual } from '@/lib/supabase/server';

// Quem está usando a tela da cozinha: logado (Google) e liberado pela Loja (tabela kitchen_staff, ativo).
// O banco confere o mesmo de novo (is_kitchen em kitchen_orders/kitchen_move), então isto só decide o que mostrar.
export const cozinhaAtual = cache(async () => {
  const { supabase, user } = await usuarioAtual();
  if (!user) return { supabase, user: null, liberado: false };
  const { data } = await supabase.rpc('is_kitchen');
  return { supabase, user, liberado: data === true };
});

export type ItemCozinha = { id: string; quantity: number; product_name: string; variant_label: string; doneness: string | null; notes: string | null; extras: { name: string; quantity: number }[] };
