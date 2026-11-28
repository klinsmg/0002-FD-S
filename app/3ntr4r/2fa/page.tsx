import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminLogado, destinoMfa } from '@/lib/admin';
import { ENTRAR } from '@/lib/rotas';
import { verificarCodigo } from '../actions';
import BotaoEnviar from '@/components/BotaoEnviar';

export const metadata = { title: 'Verificação em duas etapas', robots: { index: false, follow: false } };

const ERRO: Record<string, string> = {
  '2': 'Não foi possível iniciar a verificação. Tente novamente.',
  bloqueado: 'Muitas tentativas seguidas. Por segurança, espere 15 minutos e tente de novo.',
  reuso: 'Este código já foi usado. Espere o próximo código aparecer no app.',
};

export default async function Entrar2fa({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const { supabase, area } = await adminLogado();
  const destino = await destinoMfa(supabase, area);
  if (destino !== `${ENTRAR}/2fa`) redirect(destino); // já em aal2 -> painel; sem 2FA ativo -> ativação

  return (
    <main>
      <header className="pg-cab wrap">
        <p className="script">segundo passo</p>
        <h1>Código do <em>autenticador</em></h1>
        <p>Digite o código de 6 dígitos do app autenticador.</p>
      </header>
      <div className="wrap conta-caixa">
        {erro && <p className="nota" role="alert">{ERRO[erro] ?? 'Código inválido ou expirado.'}</p>}
        <form className="form" action={verificarCodigo}>
          <label htmlFor="a-cod">Código</label>
          <input id="a-cod" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus />
          <BotaoEnviar pendente="Verificando…">Verificar</BotaoEnviar>
        </form>
        <p className="nota"><Link href={`${ENTRAR}/recuperar`}>Perdi o acesso ao autenticador</Link></p>
        <form action={`${ENTRAR}/sair`} method="post"><button className="nota" type="submit">Cancelar e sair</button></form>
      </div>
    </main>
  );
}
