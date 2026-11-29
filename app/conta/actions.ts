'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient, usuarioAtual } from '@/lib/supabase/server';
import { limpa } from '@/lib/conta';
import { auditar, permitir } from '@/lib/protecao';
import { gravarModoDev, verificarTotp } from '@/lib/mfa';
import { PAINEL } from '@/lib/rotas';
import { ehDev } from '@/lib/regras';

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
// Dev ligando o Modo Avançado: só com um código 2FA novo, conferido aqui (anti-reuso + limite); o banco recusa o resto.
export async function trocarModo(f: FormData) {
  const { supabase, user } = await logado();
  const modo = f.get('modo') === 'cliente' ? 'cliente' : 'avancado';
  const { data: perfil } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (perfil?.role === 'dev' && modo === 'avancado') {
    const volta = (e: string) => redirect(`/conta/configuracoes?secao=modo&erro=${e}#modo`);
    if (!ehDev(user.email)) volta('falha'); // fora de ADMIN_DEV_EMAILS: o Modo Dev não existe para esta conta
    const code = String(f.get('code') ?? '').replace(/\s/g, '');
    if (!/^\d{6}$/.test(code)) volta('codigo');
    if (!(await permitir('stepup'))) volta('bloqueado');
    const r = await verificarTotp(supabase, user.id, code, '/conta/configuracoes');
    if (r === 'sem_fator') volta('sem2fa');
    if (r !== 'ok') { if (r === 'invalido') await auditar('mfa_falha', { user: user.id, rota: '/conta/configuracoes', detalhe: { modo } }); volta(r === 'reuso' ? 'reuso' : 'codigo'); }
    if (!(await gravarModoDev(user.id, 'avancado', user.email))) volta('falha');
    revalidatePath('/', 'layout');
    redirect(PAINEL.dev); // sessão sem senha (Google) cai no login do painel: senha + 2FA de novo
  }
  const { error } = await supabase.rpc('set_admin_mode', { p_mode: modo });
  if (error) redirect('/conta/configuracoes?secao=modo&erro=falha#modo');
  await auditar('modo', { user: user.id, rota: '/conta/configuracoes', detalhe: { modo } });
  revalidatePath('/', 'layout');
  redirect('/conta/configuracoes#modo');
}
