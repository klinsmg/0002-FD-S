import Link from 'next/link';
import { exigirPainel, temStepup, MINUTOS } from '@/lib/admin';
import { funcoes } from '@/lib/rotas';
import Resumo from './resumo-loja';

export const metadata = { title: 'Painel' };

// Início do painel. Loja: o resumo de vendas. Dev: TODAS as funções (loja + Dev), com o estado da confirmação 2FA de cada grupo.
export default async function Inicio({ params, searchParams }: { params: Promise<{ painel: string }>; searchParams: Promise<{ p?: string }> }) {
  const a = await exigirPainel((await params).painel);
  if (a.area === 'loja') return <Resumo params={params} searchParams={searchParams} />;
  const [loja, risco] = await Promise.all([temStepup(a.supabase, a.user.id, a.sessaoId, 'loja'), temStepup(a.supabase, a.user.id, a.sessaoId, 'risco')]);
  const lista = funcoes('dev').filter(f => f[3]);
  const grupos = [
    { tit: 'Loja', itens: lista.filter(f => f[3] === 'loja'), livre: loja, prazo: MINUTOS.loja },
    { tit: 'Dev', itens: lista.filter(f => f[3] === 'risco'), livre: risco, prazo: MINUTOS.risco },
  ];
  return (
    <main>
      <header className="pg-cab wrap"><p className="script">painel</p><h1>Área <em>Dev</em></h1></header>
      <div className="wrap conta-caixa">
        {grupos.map(g => (
          <section key={g.tit} aria-labelledby={`t-${g.tit}`}>
            <h2 className="conta-tit" id={`t-${g.tit}`}>{g.tit}</h2>
            <p className="nota" role="status">{g.livre ? 'Confirmação 2FA ativa nesta sessão.' : `Pede um código 2FA novo ao abrir (vale ${g.prazo} min).`}</p>
            <ul className="canais">
              {g.itens.map(([t, h, d]) => <li key={h}><b><Link href={h}>{t}</Link></b><span>{d}</span></li>)}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
