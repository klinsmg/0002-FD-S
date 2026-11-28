import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminLogado, destinoMfa } from '@/lib/admin';
import { ENTRAR } from '@/lib/rotas';
import { entrarComRecuperacao } from '../actions';
import BotaoEnviar from '@/components/BotaoEnviar';

export const metadata = { title: 'Código de recuperação', robots: { index: false, follow: false } };

// Depois da senha (aal1): um código de recuperação remove o 2FA perdido e leva direto ao cadastro de um novo.
export default async function Recuperar({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const { supabase, area } = await adminLogado();
  const destino = await destinoMfa(supabase, area);
  if (destino !== `${ENTRAR}/2fa`) redirect(destino);

  return (
    <main>
      <header className="pg-cab wrap">
        <p className="script">perdeu o autenticador?</p>
        <h1>Código de <em>recuperação</em></h1>
        <p>Use um dos códigos que você guardou ao ativar o 2FA. Cada código vale uma vez; depois você cadastra o autenticador de novo.</p>
      </header>
      <div className="wrap conta-caixa">
        {erro && <p className="nota" role="alert">{erro === 'bloqueado' ? 'Muitas tentativas seguidas. Por segurança, espere 15 minutos e tente de novo.' : 'Código inválido ou já usado.'}</p>}
        <form className="form" action={entrarComRecuperacao}>
          <label htmlFor="r-cod">Código de recuperação</label>
          <input id="r-cod" name="codigo" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXXX-XXXXX" maxLength={11} required autoFocus />
          <BotaoEnviar pendente="Conferindo…">Usar código</BotaoEnviar>
        </form>
        <p className="nota"><Link href={`${ENTRAR}/2fa`}>Voltar ao código do autenticador</Link></p>
      </div>
    </main>
  );
}
