import Link from 'next/link';
import { exigirPainel, MINUTOS } from '@/lib/admin';
import Resumo from './resumo-loja';

export const metadata = { title: 'Painel' };

// Início do painel. Loja: o resumo de vendas. Dev: a área Dev (sem dados da loja; cada parte pede a sua confirmação 2FA).
export default async function Inicio({ params, searchParams }: { params: Promise<{ painel: string }>; searchParams: Promise<{ p?: string }> }) {
  const a = await exigirPainel((await params).painel);
  if (a.area === 'loja') return <Resumo params={params} searchParams={searchParams} />;
  const b = a.b;
  return (
    <main>
      <header className="pg-cab wrap"><p className="script">painel</p><h1>Área <em>Dev</em></h1></header>
      <div className="wrap conta-caixa">
        <ul className="canais">
          <li><b><Link href={`${b}/loja`}>Loja</Link></b><span>Quadro, pedidos, produtos, relatórios e configurações. Pede um código 2FA novo (vale {MINUTOS.loja} min).</span></li>
          <li><b><Link href={`${b}/auditoria`}>Auditoria</Link></b><span>Acessos ao painel, 2FA e linha do tempo dos pedidos. Ação de risco: código novo (vale {MINUTOS.risco} min).</span></li>
          <li><b><Link href={`${b}/seguranca`}>Segurança</Link></b><span>Códigos de recuperação e redefinição do 2FA. Ação de risco: código novo (vale {MINUTOS.risco} min).</span></li>
        </ul>
      </div>
    </main>
  );
}
