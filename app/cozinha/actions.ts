'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cozinhaAtual } from '@/lib/cozinha';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Cozinha: Começar preparo (confirmado -> em preparo) e Pronto (em preparo -> pronto). Quem decide é o banco (kitchen_move).
export async function moverCozinha(f: FormData) {
  const { supabase, liberado } = await cozinhaAtual();
  if (!liberado) redirect('/cozinha');
  const id = String(f.get('id') ?? ''), para = String(f.get('para') ?? '');
  if (!UUID.test(id) || (para !== 'preparing' && para !== 'ready')) redirect('/cozinha?erro=1');
  const { error } = await supabase.rpc('kitchen_move', { p_order: id, p_to: para });
  revalidatePath('/cozinha');
  redirect(error ? '/cozinha?erro=1' : '/cozinha');
}
