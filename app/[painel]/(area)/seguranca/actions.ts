'use server';
import { redirect } from 'next/navigation';
import { createClient as clienteSolto } from '@supabase/supabase-js';
import { exigirAcaoRisco } from '@/lib/admin';
import { auditar, permitir } from '@/lib/protecao';
import { gerarRecuperacao } from '@/lib/mfa';
import { ENTRAR } from '@/lib/rotas';

// Ações de risco do Dev. exigirAcaoRisco: role dev no banco + aal2 + confirmação 2FA 'risco' recente nesta sessão.

// Novos códigos de recuperação (os antigos deixam de valer). Mostrados uma única vez.
export async function novosCodigosRecuperacao(): Promise<{ codigos: string[] } | { erro: string }> {
  const { user, b } = await exigirAcaoRisco();
  const codigos = await gerarRecuperacao(user.id);
  if (!codigos) return { erro: 'Não foi possível gerar os códigos agora. Tente novamente.' };
  await auditar('mfa_redefinido', { user: user.id, rota: `${b}/seguranca`, detalhe: { recuperacao: 'novos' } });
  return { codigos };
}

// Redefinir o 2FA (trocar de autenticador): reautenticação forte = senha de novo + a confirmação 2FA 'risco' já exigida.
// Remove o fator atual; a sessão cai para aal1 e o painel só volta a abrir depois de cadastrar o novo.
export async function redefinir2fa(f: FormData) {
  const { supabase, user, b } = await exigirAcaoRisco();
  const senha = String(f.get('senha') ?? '').slice(0, 200);
  if (!senha || !(await permitir('login_admin'))) redirect(`${b}/seguranca?erro=senha`);
  // confere a senha num cliente separado, sem tocar nos cookies desta sessão, e encerra essa sessão de conferência na hora
  const conf = clienteSolto(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await conf.auth.signInWithPassword({ email: user.email, password: senha });
  if (error || data.user?.id !== user.id) { await auditar('mfa_falha', { user: user.id, rota: `${b}/seguranca`, detalhe: { redefinir: 'senha' } }); redirect(`${b}/seguranca?erro=senha`); }
  await conf.auth.signOut({ scope: 'local' });

  const { data: fatores } = await supabase.auth.mfa.listFactors();
  for (const t of fatores?.totp ?? []) {
    const { error: e } = await supabase.auth.mfa.unenroll({ factorId: t.id });
    if (e) redirect(`${b}/seguranca?erro=falha`);
  }
  await supabase.auth.refreshSession(); // novo JWT já sem aal2
  await auditar('mfa_redefinido', { user: user.id, rota: `${b}/seguranca`, detalhe: { fator: 'removido' } });
  redirect(`${ENTRAR}/seguranca`);
}
