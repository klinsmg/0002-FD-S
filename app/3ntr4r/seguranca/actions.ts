'use server';
import { adminLogado } from '@/lib/admin';
import { auditar } from '@/lib/protecao';
import { gerarRecuperacao, gravarModoDev } from '@/lib/mfa';
import { ENTRAR, PAINEL } from '@/lib/rotas';

// Cadastro do TOTP no servidor (a sessão fica em cookie httpOnly, invisível ao navegador).
// Só abre para quem ainda não tem 2FA confirmado (o Supabase exige aal2 para mexer num fator já verificado).
export async function gerarTotp(): Promise<{ id: string; qr: string; segredo: string } | { erro: string }> {
  const { supabase } = await adminLogado();
  // fator iniciado e nunca confirmado bloqueia um novo enroll com o mesmo nome: remove os pendentes
  const { data: lista } = await supabase.auth.mfa.listFactors();
  if (lista?.totp.some(t => t.status === 'verified')) return { erro: 'O 2FA já está ativo.' };
  for (const f of lista?.all ?? []) if (f.factor_type === 'totp' && f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `painel-${Date.now()}` });
  if (error || !data) return { erro: 'Não foi possível gerar o QR Code. Tente novamente.' };
  return { id: data.id, qr: data.totp.qr_code, segredo: data.totp.secret };
}

// Confirma com o 1º código (a sessão vira aal2) e gera os 10 códigos de recuperação, mostrados uma única vez.
export async function confirmarTotp(id: string, codigo: string): Promise<{ erro: string } | { codigos: string[]; painel: string }> {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id) || typeof codigo !== 'string' || !/^\d{6}$/.test(codigo)) return { erro: 'Digite os 6 dígitos.' };
  const { supabase, user, area } = await adminLogado();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code: codigo });
  if (error) { await auditar('mfa_falha', { user: user.id, rota: `${ENTRAR}/seguranca`, detalhe: { cadastro: true } }); return { erro: 'Código inválido ou expirado.' }; }
  const codigos = await gerarRecuperacao(user.id);
  if (area === 'dev') await gravarModoDev(user.id, 'avancado', user.email); // 2FA acabou de ser confirmado
  await auditar('mfa_cadastro', { user: user.id, rota: `${ENTRAR}/seguranca`, detalhe: { recuperacao: !!codigos } });
  return { codigos: codigos ?? [], painel: PAINEL[area] };
}
