import { exigirDev } from '@/lib/admin';
import { recuperacaoRestante } from '@/lib/mfa';
import { redefinir2fa } from './actions';
import NovosCodigos from '@/components/NovosCodigos';
import BotaoEnviar from '@/components/BotaoEnviar';

export const metadata = { title: 'Segurança' };

const ERRO: Record<string, string> = { senha: 'Senha incorreta (ou muitas tentativas: espere 15 minutos).', falha: 'Não foi possível remover o 2FA atual. Tente novamente.' };

// Segurança do Dev (ação de risco: só abre com confirmação 2FA recente).
export default async function SegurancaDev({ params, searchParams }: { params: Promise<{ painel: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { supabase, user } = await exigirDev((await params).painel, true);
  const { erro } = await searchParams;
  const [{ data: fatores }, restantes] = await Promise.all([supabase.auth.mfa.listFactors(), recuperacaoRestante(user.id)]);
  const totp = fatores?.totp.find(t => t.status === 'verified');
  return (
    <main>
      <header className="pg-cab wrap"><p className="script">área dev</p><h1><em>Segurança</em></h1></header>
      <div className="wrap conta-caixa">
        {erro && ERRO[erro] && <p className="nota" role="alert">{ERRO[erro]}</p>}
        <ul className="canais">
          <li><b>E-mail</b><span>{user.email}</span></li>
          <li><b>Verificação em duas etapas</b><span>{totp ? `Ativa desde ${new Date(totp.created_at).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })} (obrigatória)` : 'Não ativada'}</span></li>
          <li><b>Códigos de recuperação</b><span>{restantes} de 10 sem uso</span></li>
        </ul>

        <section aria-labelledby="t-rec">
          <h2 className="conta-tit" id="t-rec">Códigos de recuperação</h2>
          <p className="nota">Gerar novos invalida todos os anteriores.</p>
          <NovosCodigos />
        </section>

        <section aria-labelledby="t-red">
          <h2 className="conta-tit" id="t-red">Redefinir o 2FA</h2>
          <p className="nota">Para trocar de aparelho ou de app autenticador. O 2FA atual é removido e você cadastra um novo em seguida (o painel fica fechado até lá). Não existe desativar: o 2FA é obrigatório.</p>
          <form className="form" action={redefinir2fa}>
            <label htmlFor="r-senha">Sua senha</label>
            <input id="r-senha" name="senha" type="password" autoComplete="current-password" required maxLength={200} />
            <BotaoEnviar pendente="Redefinindo…">Redefinir 2FA</BotaoEnviar>
          </form>
        </section>
      </div>
    </main>
  );
}
