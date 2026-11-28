'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient, usuarioAtual } from '@/lib/supabase/server';
import { limpa } from '@/lib/conta';
import { auditar } from '@/lib/protecao';

// Todas as ações: exigem sessão válida e usam o cliente do USUÁRIO (chave publishable + RLS), nunca a service role.
// Além do RLS, cada escrita filtra por user_id.
async function logado() {
  const { supabase, user } = await usuarioAtual();
  if (!user) redirect('/login');
  return { supabase, user };
}

export async function sair() {
  await (await createClient()).auth.signOut();
  redirect('/');
}

export async function salvarPerfil(f: FormData) {
  const { supabase, user } = await logado();
  const nome = limpa(f.get('full_name'), 120);
  const fone = limpa(f.get('phone'), 20);
  if (!nome || (fone && !/^[0-9+()\s.-]{8,20}$/.test(fone))) redirect('/conta/configuracoes?secao=perfil&erro=perfil#perfil');
  const { error } = await supabase.from('profiles').update({ full_name: nome, phone: fone || null }).eq('id', user.id);
  if (error) redirect('/conta/configuracoes?secao=perfil&erro=falha#perfil');
  revalidatePath('/conta');
  revalidatePath('/conta/configuracoes');
  redirect('/conta/configuracoes#perfil');
}

// Modo Avançado / Modo Cliente (só admins). Quem decide é o banco (set_admin_mode confere a role); a escolha fica salva
// no perfil e vale em todo login. No Modo Cliente o painel responde 404 e o banco não dá poder de admin (is_admin/is_dev).
export async function trocarModo(f: FormData) {
  const { supabase, user } = await logado();
  const modo = f.get('modo') === 'cliente' ? 'cliente' : 'avancado';
  const { error } = await supabase.rpc('set_admin_mode', { p_mode: modo });
  if (error) redirect('/conta/configuracoes?secao=modo&erro=falha#modo');
  await auditar('modo', { user: user.id, rota: '/conta/configuracoes', detalhe: { modo } });
  revalidatePath('/', 'layout');
  redirect('/conta/configuracoes#modo');
}
