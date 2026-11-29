'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Menu das áreas logadas (conta e painel): marca a seção atual e, no celular, rola para o lado em vez de quebrar em linhas.
// Itens: [rótulo, caminho] ou [rótulo, caminho, grupo, pede2fa]. Grupos consecutivos viram blocos com título (no computador).
// completo: pré-carrega as seções INTEIRAS (dados incluídos) ao abrir a área, e a troca entre elas fica instantânea.
// Gravações (revalidatePath) descartam o pré-carregamento na hora; sem gravação, ele vale por até 5 min.
type Item = readonly [string, string] | readonly [string, string, string, boolean?];
export default function MenuArea({ itens, rotulo, completo = false, children }: { itens: readonly Item[]; rotulo: string; completo?: boolean; children?: React.ReactNode }) {
  const atual = usePathname();
  // a seção ativa é o item com o prefixo mais longo que casa com a URL (/c113nt3/pedidos/123 -> Pedidos, não Resumo)
  const ativo = itens.map(i => i[1]).filter(h => atual === h || atual.startsWith(`${h}/`)).sort((a, b) => b.length - a.length)[0];
  const blocos: { g: string; itens: Item[] }[] = [];
  for (const i of itens) {
    const g = i[2] ?? '';
    if (blocos.at(-1)?.g === g) blocos.at(-1)!.itens.push(i);
    else blocos.push({ g, itens: [i] });
  }
  const link = ([t, h, , risco]: Item) => (
    <Link key={h} href={h} prefetch={completo ? true : undefined} aria-current={h === ativo ? 'page' : undefined}>
      {t}
      {risco && <svg className="area-2fa" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>}
      {risco && <span className="sr"> (pede código 2FA)</span>}
    </Link>
  );
  return (
    <nav className="area-menu" aria-label={rotulo}>
      <div className="wrap area-menu-in">
        {blocos.map((b, n) => b.g
          ? <div key={b.g + n} className="area-grupo" role="group" aria-label={b.g}><span className="area-grupo-tit" aria-hidden="true">{b.g}</span><span className="area-grupo-it">{b.itens.map(link)}</span></div>
          : b.itens.map(link))}
        {children}
      </div>
    </nav>
  );
}
