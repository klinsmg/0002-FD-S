import 'server-only';
import { createHash, randomInt } from 'node:crypto';
import type { createClient } from '@/lib/supabase/server';
import { clienteServico } from '@/lib/supabase/servico';
import { auditar } from '@/lib/protecao';
import { ehDev } from '@/lib/regras';

// 2FA do painel: o TOTP em si é do Supabase Auth (segredo guardado e criptografado por eles, em auth.mfa_factors).
// Aqui ficam as camadas que o Supabase não tem: anti-reuso do código, códigos de recuperação (só hash) e auditoria.
type Cliente = Awaited<ReturnType<typeof createClient>>;

// hash com o id do usuário como sal; nunca guardamos nem registramos o código em si
export const hashCodigo = (uid: string, codigo: string) => createHash('sha256').update(`${uid}:${codigo.toUpperCase().replace(/[^0-9A-Z]/g, '')}`).digest('hex');

export type ResultadoTotp = 'ok' | 'invalido' | 'reuso' | 'sem_fator';

// Confere um código TOTP NOVO: o mesmo código não passa duas vezes (replay), nem no login, nem numa confirmação.
// O código é "gasto" antes de ir ao Supabase: um código interceptado não serve para uma segunda sessão.
export async function verificarTotp(supabase: Cliente, uid: string, codigo: string, rota: string): Promise<ResultadoTotp> {
  const { data: fatores } = await supabase.auth.mfa.listFactors();
  const fator = fatores?.totp.find(t => t.status === 'verified');
  if (!fator) return 'sem_fator';
  const servico = clienteServico();
  if (servico) {
    const { data: novo, error } = await servico.rpc('mfa_code_once', { p_user: uid, p_hash: hashCodigo(uid, codigo) });
    if (error) console.error('[mfa] anti-reuso falhou', error.message);
    else if (novo === false) { await auditar('mfa_reuso', { user: uid, rota }); return 'reuso'; }
  }
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fator.id, code: codigo });
  return error ? 'invalido' : 'ok';
}

// 10 códigos de uso único (50 bits cada), formato XXXXX-XXXXX, sem letras que confundem (0/O, 1/I/L).
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function novosCodigos() {
  return Array.from({ length: 10 }, () => {
    const s = Array.from({ length: 10 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');
    return `${s.slice(0, 5)}-${s.slice(5)}`;
  });
}

// grava só os hashes (troca os anteriores) e devolve os códigos para mostrar UMA vez
export async function gerarRecuperacao(uid: string): Promise<string[] | null> {
  const servico = clienteServico();
  if (!servico) return null;
  const codigos = novosCodigos();
  const { error } = await servico.rpc('mfa_recovery_set', { p_user: uid, p_hashes: codigos.map(c => hashCodigo(uid, c)) });
  return error ? null : codigos;
}

export async function recuperacaoRestante(uid: string) {
  const { data } = (await clienteServico()?.rpc('mfa_recovery_left', { p_user: uid })) ?? {};
  return typeof data === 'number' ? data : 0;
}

// Código de recuperação: vale uma vez; se certo, remove o TOTP perdido (pela chave do servidor) e a pessoa cadastra outro.
export async function usarRecuperacao(uid: string, codigo: string): Promise<boolean> {
  const servico = clienteServico();
  if (!servico) return false;
  const { data: ok } = await servico.rpc('mfa_recovery_use', { p_user: uid, p_hash: hashCodigo(uid, codigo) });
  if (ok !== true) return false;
  const { data } = await servico.auth.admin.mfa.listFactors({ userId: uid });
  for (const f of data?.factors ?? []) await servico.auth.admin.mfa.deleteFactor({ id: f.id, userId: uid });
  return true;
}

// Modo do Dev (migração 024): pela API o Dev só vai ao Modo Cliente; o Avançado é gravado aqui, pela chave do servidor,
// e SÓ depois de um código 2FA novo (troca de modo ou login do painel). Sair do painel volta ao Cliente.
// O Avançado também exige o e-mail em ADMIN_DEV_EMAILS: fora da lista o banco nunca chega a dar is_dev() para a conta.
export async function gravarModoDev(uid: string, modo: 'avancado' | 'cliente', email?: string | null) {
  if (modo === 'avancado' && !ehDev(email)) return false;
  const r = await clienteServico()?.from('profiles').update({ admin_mode: modo }).eq('id', uid).eq('role', 'dev').select('id');
  if (!r || r.error || !r.data.length) return false; // não é Dev (ou falhou): nada muda
  await auditar('modo', { user: uid, detalhe: { modo, mfa: modo === 'avancado' } });
  return true;
}
