'use server';
import { notFound, redirect } from 'next/navigation';
import { adminLogado, destinoMfa, roleEfetiva } from '@/lib/admin';
import { createClient } from '@/lib/supabase/server';
import { auditar, permitir } from '@/lib/protecao';
import { gravarModoDev, verificarTotp, usarRecuperacao } from '@/lib/mfa';
import { ENTRAR, PAINEL, areaDaRole } from '@/lib/rotas';

// Etapa 1: e-mail + senha. A mensagem de erro é a mesma para senha errada e para quem não é admin (não revela quem é admin).
// Senha certa sozinha não abre nada: a sessão fica em aal1 e o banco só dá poder de Loja/Dev em aal2 (is_admin/is_dev).
export async function entrar(f: FormData) {
  const email = String(f.get('email') ?? '').trim().slice(0, 254);
  const password = String(f.get('password') ?? '').slice(0, 200);
  if (!email || !password) redirect(`${ENTRAR}?erro=1`);
  if (!(await permitir('login_admin'))) redirect(`${ENTRAR}?erro=bloqueado`);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) { await auditar('login_falha', { rota: ENTRAR }); redirect(`${ENTRAR}?erro=1`); }

  const { data: perfil } = await supabase.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
  const area = areaDaRole(roleEfetiva(perfil?.role, data.user.email));
  if (!area) {
    await supabase.auth.signOut();
    await auditar('login_falha', { user: data.user.id, rota: ENTRAR, detalhe: { motivo: 'sem_role' } });
    redirect(`${ENTRAR}?erro=1`);
  }
  await auditar('login_ok', { user: data.user.id, rota: ENTRAR, detalhe: { area } });
  redirect(await destinoMfa(supabase, area)); // aal1 -> código 2FA (ou ativação, se ainda não tem)
}

// Etapa 2: código TOTP, em TODO login (não existe "confiar neste dispositivo"). Código repetido é recusado.
export async function verificarCodigo(f: FormData) {
  const code = String(f.get('code') ?? '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(code)) redirect(`${ENTRAR}/2fa?erro=1`);
  const { supabase, user, area } = await adminLogado();
  if (!(await permitir('codigo_2fa'))) redirect(`${ENTRAR}/2fa?erro=bloqueado`);

  const r = await verificarTotp(supabase, user.id, code, `${ENTRAR}/2fa`);
  if (r === 'sem_fator') redirect(`${ENTRAR}/seguranca`);
  if (r !== 'ok') {
    if (r === 'invalido') await auditar('mfa_falha', { user: user.id, rota: `${ENTRAR}/2fa` });
    redirect(`${ENTRAR}/2fa?erro=${r === 'reuso' ? 'reuso' : '1'}`);
  }
  await auditar('mfa_ok', { user: user.id, rota: `${ENTRAR}/2fa` });
  if (area === 'dev') await gravarModoDev(user.id, 'avancado', user.email); // login do painel com 2FA = Modo Avançado
  redirect(PAINEL[area]);
}

// Perdeu o autenticador: um código de recuperação (uso único) remove o 2FA antigo e leva ao cadastro de um novo.
export async function entrarComRecuperacao(f: FormData) {
  const codigo = String(f.get('codigo') ?? '').trim().slice(0, 20);
  if (!/^[0-9A-Za-z]{5}-?[0-9A-Za-z]{5}$/.test(codigo)) redirect(`${ENTRAR}/recuperar?erro=1`);
  const { user, aal } = await adminLogado();
  if (aal === 'aal2') notFound(); // já passou pelo 2FA: redefinir é na área de segurança, com confirmação
  if (!(await permitir('codigo_2fa'))) redirect(`${ENTRAR}/recuperar?erro=bloqueado`);
  if (!(await usarRecuperacao(user.id, codigo))) {
    await auditar('mfa_falha', { user: user.id, rota: `${ENTRAR}/recuperar`, detalhe: { recuperacao: true } });
    redirect(`${ENTRAR}/recuperar?erro=1`);
  }
  await auditar('mfa_recuperacao', { user: user.id, rota: `${ENTRAR}/recuperar` });
  redirect(`${ENTRAR}/seguranca`);
}
