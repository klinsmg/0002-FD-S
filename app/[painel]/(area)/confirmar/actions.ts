'use server';
import { notFound, redirect } from 'next/navigation';
import { exigirPainel, MINUTOS, type Escopo } from '@/lib/admin';
import { auditar, permitir } from '@/lib/protecao';
import { verificarTotp } from '@/lib/mfa';
import { clienteServico } from '@/lib/supabase/servico';
import { PAINEL } from '@/lib/rotas';

// Step-up: confere um código TOTP NOVO (não reaproveita o do login nem um já usado) e grava a confirmação
// para ESTA sessão, este escopo e um prazo curto. Quem decide é o banco (is_admin lê admin_stepup).
export async function confirmarStepup(f: FormData) {
  const a = await exigirPainel(PAINEL.dev.slice(1));
  if (a.area !== 'dev' || !a.sessaoId) notFound();
  const escopo: Escopo = f.get('escopo') === 'risco' ? 'risco' : 'loja';
  const paraRaw = String(f.get('para') ?? '');
  const para = paraRaw === a.b || paraRaw.startsWith(a.b + '/') ? paraRaw : a.b;
  const volta = `${a.b}/confirmar?escopo=${escopo}&para=${encodeURIComponent(para)}`;
  const code = String(f.get('code') ?? '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(code)) redirect(`${volta}&erro=1`);
  if (!(await permitir('stepup'))) redirect(`${volta}&erro=bloqueado`);

  const r = await verificarTotp(a.supabase, a.user.id, code, `${a.b}/confirmar`);
  if (r !== 'ok') {
    if (r !== 'reuso') await auditar('stepup_falha', { user: a.user.id, rota: para, detalhe: { escopo } });
    redirect(`${volta}&erro=${r === 'reuso' ? 'reuso' : '1'}`);
  }
  const servico = clienteServico();
  const { error } = (await servico?.rpc('stepup_grant', { p_user: a.user.id, p_session: a.sessaoId, p_scope: escopo, p_minutes: MINUTOS[escopo] })) ?? { error: { message: 'sem chave do servidor' } };
  if (error) { console.error('[stepup] não gravou', error.message); redirect(`${volta}&erro=1`); }
  await auditar('stepup_ok', { user: a.user.id, rota: para, detalhe: { escopo, minutos: MINUTOS[escopo] } });
  redirect(para);
}
