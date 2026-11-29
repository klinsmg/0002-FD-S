import Link from 'next/link';
import { exigirPainel, temStepup, MINUTOS } from '@/lib/admin';
import { GRUPOS, funcoes } from '@/lib/rotas';
import Resumo from './resumo-loja';

export const metadata = { title: 'Painel' };

// Início do painel. Loja: o resumo de vendas. Dev: TODAS as funções, nos mesmos grupos do menu.
// No Modo Dev a loja abre direto; só o grupo Dev (alto risco) pede um código 2FA novo.
export default async function Inicio({ params, searchParams }: { params: Promise<{ painel: string }>; searchParams: Promise<{ p?: string }> }) {
  const a = await exigirPainel((await params).painel);
  if (a.area === 'loja') return <Resumo params={params} searchParams={searchParams} />;
  const risco = await temStepup(a.supabase, a.user.id, a.sessaoId, 'risco');
  const lista = funcoes('dev');
  return (
    <main>
      <header className="pg-cab wrap"><p className="script">painel</p><h1>Área <em>Dev</em></h1></header>
      <div className="wrap conta-caixa">
        {GRUPOS.map(g => (
          <section key={g} aria-labelledby={`t-${g}`}>
            <h2 className="conta-tit" id={`t-${g}`}>{g}</h2>
            {g === 'Dev' && <p className="nota" role="status">{risco ? 'Confirmação 2FA ativa nesta sessão.' : `Alto risco: pede um código 2FA novo ao abrir (vale ${MINUTOS.risco} min).`}</p>}
            <ul className="canais">
              {lista.filter(f => f.g === g).map(f => <li key={f.h}><b><Link href={f.h}>{f.t}</Link></b><span>{f.d}</span></li>)}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
