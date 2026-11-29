import { exigirPainel } from '@/lib/admin';
import { ENTRAR, funcoes } from '@/lib/rotas';
import MenuArea from '@/components/MenuArea';
import AoVivo from '@/components/AoVivo';
import { trocarModo } from '@/app/conta/actions';

export const metadata = { robots: { index: false, follow: false } };

// Painel em PAINEL.loja (Admin Loja) ou PAINEL.dev (Admin Dev). A guarda roda aqui E em cada página/ação.
// Menu em grupos (lib/rotas.ts: funcoes): Operação, Cardápio, Resultados, Ajustes; o Dev tem tudo isso + Início e o grupo Dev.
export default async function PainelLayout({ children, params }: { children: React.ReactNode; params: Promise<{ painel: string }> }) {
  const a = await exigirPainel((await params).painel);
  const b = a.b;
  const menu = funcoes(a.area).map(f => [f.t, f.h, f.g, f.risco] as const);
  return (
    <div className="area area-adm">
      <MenuArea itens={menu} rotulo="Painel administrativo">
        {/* pedidos novos e mudanças de status chegam na hora em todas as telas do painel */}
        <AoVivo topico="loja" reserva={15} alertaNovo lojaHref={`${b}/loja`} />
        {/* volta ao site como cliente, sem sair da conta (o Modo Dev só volta com um código 2FA) */}
        <form action={trocarModo}><input type="hidden" name="modo" value="cliente" /><button type="submit">Modo Cliente</button></form>
        <form action={`${ENTRAR}/sair`} method="post"><button type="submit">Sair</button></form>
      </MenuArea>
      {children}
    </div>
  );
}
