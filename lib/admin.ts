import { cache } from 'react';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ENTRAR, PAINEL, areaDaRole, areaDe, decidir, type Area } from '@/lib/rotas';
import { registrarNegado } from '@/lib/protecao';
import { ehDev } from '@/lib/regras';

// regras puras (fluxo de status, endereço, centavos) vivem em lib/regras.ts, testadas em tests/unit
export { STATUS_LISTA, proximos, podeIr, enderecoTexto, paraCentavos, doisDec, type Status } from '@/lib/regras';
export const PAGAMENTO: Record<string, string> = { cash: 'Dinheiro', pix: 'Pix', credit_card: 'Cartão de crédito', debit_card: 'Cartão de débito', other: 'Outro' };

// Controle de acesso do painel, a CADA requisição (páginas e ações; o layout sozinho não basta):
//  1. sessão: getClaims confere a assinatura do JWT localmente (ES256), já com aal, amr e session_id;
//  2. role e modo vêm do BANCO (profiles), nunca de cookie, URL ou do cliente: mudar a role vale na hora;
//  3. a rota tem que ser a da role (Dev -> PAINEL.dev, Loja -> PAINEL.loja). Qualquer outro caso: 404 genérico + auditoria.
// O RLS do banco (is_admin / is_dev, migração 023) é a trava final, com as mesmas regras.
// Limite conhecido: sessão encerrada em outro lugar vale até o JWT vencer (até 1 h), igual ao que o próprio RLS aceita.
export type Escopo = 'loja' | 'risco';
export const MINUTOS: Record<Escopo, number> = {
  risco: Number(process.env.STEPUP_MINUTOS) || 5,
  loja: Number(process.env.STEPUP_LOJA_MINUTOS) || 30,
};

type Cliente = Awaited<ReturnType<typeof createClient>>;

const sessao = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const c = data?.claims;
  if (!c) return { supabase, c: null, perfil: null };
  const { data: p } = await supabase.from('profiles').select('role, admin_mode').eq('id', c.sub).maybeSingle();
  const perfil = p && { ...p, role: roleEfetiva(p.role, c.email) };
  return { supabase, c, perfil };
});

// role 'dev' do banco só vale com o e-mail em ADMIN_DEV_EMAILS; fora da lista, a conta é tratada como cliente (404 no painel)
export const roleEfetiva = (role: string | null | undefined, email: string | null | undefined) => (role === 'dev' && !ehDev(email) ? null : role ?? null);

// amr pode vir como texto ou como { method }
export const temSenha = (m?: (string | { method: string })[]) => !!m?.some(x => (typeof x === 'string' ? x : x.method) === 'password');

// caminho atual (o proxy grava x-caminho em toda rota do painel, por cima do que vier do navegador)
export const caminhoAtual = async () => (await headers()).get('x-caminho') ?? '';

// Para onde mandar um admin que ainda não está em aal2: tem fator TOTP verificado -> código; não tem -> ativar 2FA.
export async function destinoMfa(supabase: Cliente, area: Area) {
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (data?.currentLevel === 'aal2') return PAINEL[area];
  return data?.nextLevel === 'aal2' ? `${ENTRAR}/2fa` : `${ENTRAR}/seguranca`;
}

// Nível 1: logado com senha e com role de admin (aal1 basta). Só para as telas de 2FA/ativação em ENTRAR.
// Quem não é admin recebe 404 (o login do painel não se revela para clientes).
export const adminLogado = cache(async () => {
  const { supabase, c, perfil } = await sessao();
  if (!c) redirect(ENTRAR);
  const area = areaDaRole(perfil?.role);
  if (!area) notFound();
  if (!temSenha(c.amr)) redirect(ENTRAR); // sessão aberta por Google/link não vale no painel
  return { supabase, user: { id: c.sub, email: c.email ?? '' }, aal: c.aal, area, sessaoId: String(c.session_id ?? '') };
});

// Página do painel: rota certa para a role + Modo Avançado + 2FA concluído (aal2).
export async function exigirPainel(seg: string) {
  const area = areaDe(seg);
  if (!area) notFound(); // segmento qualquer (/xyz): 404 comum, sem registro
  const { supabase, c, perfil } = await sessao();
  const d = decidir(area, c ? { role: perfil?.role, modo: perfil?.admin_mode, senha: temSenha(c.amr), aal: c.aal } : null);
  if (d === 'negar' || !c) {
    await registrarNegado((await caminhoAtual()) || PAINEL[area], c?.sub ?? null);
    notFound();
  }
  if (d === 'entrar') redirect(ENTRAR);
  if (d === 'mfa') redirect(await destinoMfa(supabase, area));
  return { supabase, user: { id: c.sub, email: c.email ?? '' }, area, b: PAINEL[area], sessaoId: String(c.session_id ?? '') };
}

// Confirmação 2FA válida nesta sessão? 'risco' também vale para 'loja' (é a mais forte).
export async function temStepup(supabase: Cliente, uid: string, sessaoId: string, escopo: Escopo) {
  if (!sessaoId) return false;
  const { data } = await supabase.from('admin_stepup').select('id').eq('user_id', uid).eq('session_id', sessaoId)
    .in('scope', escopo === 'loja' ? ['loja', 'risco'] : ['risco']).gt('expires_at', new Date().toISOString()).limit(1);
  return !!data?.length;
}

// sem confirmação válida: vai à tela do código e volta para a mesma página
async function pedirStepup(a: { supabase: Cliente; user: { id: string }; b: string; sessaoId: string }, escopo: Escopo, volta?: string) {
  if (await temStepup(a.supabase, a.user.id, a.sessaoId, escopo)) return;
  volta ??= await caminhoAtual();
  const para = volta === a.b || volta.startsWith(a.b + '/') ? `&para=${encodeURIComponent(volta)}` : '';
  redirect(`${a.b}/confirmar?escopo=${escopo}${para}`);
}

// Telas da loja: Loja direto; Dev só com confirmação 2FA recente (escopo 'loja').
export async function exigirLoja(seg: string) {
  const a = await exigirPainel(seg);
  if (a.area === 'dev') await pedirStepup(a, 'loja');
  return a;
}

// Telas só do Dev. risco = pede um código 2FA novo antes (auditoria, segurança).
export async function exigirDev(seg: string, risco = false) {
  const a = await exigirPainel(seg);
  if (a.area !== 'dev') { await registrarNegado(await caminhoAtual(), a.user.id); notFound(); }
  if (risco) await pedirStepup(a, 'risco');
  return a;
}

// Server Actions e rotas da loja (sem segmento de página): mesma regra, decidida pela role do banco.
// Sem lançar: null = sem acesso (404); stepup = Dev sem a confirmação da loja. Usado também pelo CSV (route handler).
export async function acessoLoja() {
  const { supabase, c, perfil } = await sessao();
  const area = areaDaRole(perfil?.role);
  if (!c || !area || perfil?.admin_mode !== 'avancado' || !temSenha(c.amr) || c.aal !== 'aal2') return null;
  const a = { supabase, user: { id: c.sub, email: c.email ?? '' }, area, b: PAINEL[area], sessaoId: String(c.session_id ?? '') };
  if (area === 'dev' && !(await temStepup(supabase, a.user.id, a.sessaoId, 'loja'))) return { ...a, stepup: true as const };
  return { ...a, stepup: false as const };
}

export async function exigirAcaoLoja() {
  const a = await acessoLoja();
  if (!a) notFound();
  if (a.stepup) redirect(`${a.b}/confirmar?escopo=loja&para=${encodeURIComponent(a.b)}`);
  return a;
}

// Server Actions de risco do Dev (códigos de recuperação, redefinir 2FA)
export async function exigirAcaoRisco() {
  const { supabase, c, perfil } = await sessao();
  if (!c || perfil?.role !== 'dev' || perfil.admin_mode !== 'avancado' || !temSenha(c.amr) || c.aal !== 'aal2') notFound();
  const a = { supabase, user: { id: c.sub, email: c.email ?? '' }, b: PAINEL.dev, sessaoId: String(c.session_id ?? '') };
  await pedirStepup(a, 'risco', `${PAINEL.dev}/seguranca`);
  return a;
}

// data de hoje no fuso de São Paulo (AAAA-MM-DD), o mesmo fuso das views de relatório
export const hojeSP = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
export const diaBr = (d: string | null) => (d ? d.split('-').reverse().join('/') : '');
export const mesBr = (d: string | null) => (d ? d.slice(0, 7).split('-').reverse().join('/') : '');
export const DATA = /^\d{4}-\d{2}-\d{2}$/;
