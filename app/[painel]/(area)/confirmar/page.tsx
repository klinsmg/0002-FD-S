import { exigirDev, MINUTOS, type Escopo } from '@/lib/admin';
import { confirmarStepup } from './actions';
import BotaoEnviar from '@/components/BotaoEnviar';

export const metadata = { title: 'Confirmar com 2FA' };

const TEXTO: Record<Escopo, string> = {
  loja: 'Para abrir as telas da loja, confirme com um código novo do autenticador.',
  risco: 'Esta é uma ação de risco. Confirme com um código novo do autenticador.',
};
const ERRO: Record<string, string> = {
  bloqueado: 'Muitas tentativas seguidas. Por segurança, espere 15 minutos e tente de novo.',
  reuso: 'Este código já foi usado. Espere o próximo código aparecer no app.',
};

// Confirmação 2FA (step-up) do Dev, mesmo com a sessão já autenticada. Vale para esta sessão, por pouco tempo.
export default async function Confirmar({ params, searchParams }: { params: Promise<{ painel: string }>; searchParams: Promise<{ escopo?: string; para?: string; erro?: string }> }) {
  const { b } = await exigirDev((await params).painel);
  const q = await searchParams;
  const escopo: Escopo = q.escopo === 'risco' ? 'risco' : 'loja';
  const para = q.para && (q.para === b || q.para.startsWith(b + '/')) ? q.para : b;
  return (
    <main>
      <header className="pg-cab wrap">
        <p className="script">confirmação</p>
        <h1>Código do <em>autenticador</em></h1>
        <p>{TEXTO[escopo]} Vale por {MINUTOS[escopo]} minutos nesta sessão.</p>
      </header>
      <div className="wrap conta-caixa">
        {q.erro && <p className="nota" role="alert">{ERRO[q.erro] ?? 'Código inválido ou expirado.'}</p>}
        <form className="form" action={confirmarStepup}>
          <input type="hidden" name="escopo" value={escopo} />
          <input type="hidden" name="para" value={para} />
          <label htmlFor="s-cod">Código</label>
          <input id="s-cod" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus />
          <BotaoEnviar pendente="Verificando…">Confirmar</BotaoEnviar>
        </form>
      </div>
    </main>
  );
}
