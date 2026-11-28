import { exigirPainel, temStepup } from '@/lib/admin';
import { ENTRAR } from '@/lib/rotas';
import MenuArea from '@/components/MenuArea';
import AoVivo from '@/components/AoVivo';

export const metadata = { robots: { index: false, follow: false } };

// Painel em PAINEL.loja (Admin Loja) ou PAINEL.dev (Admin Dev). A guarda roda aqui E em cada página/ação.
// Ordem do menu: o quadro da loja primeiro; consulta no meio; ajustes no fim. O Dev tem a loja inteira + a área Dev.
export default async function PainelLayout({ children, params }: { children: React.ReactNode; params: Promise<{ painel: string }> }) {
  const a = await exigirPainel((await params).painel);
  const b = a.b;
  const loja = [['Loja', `${b}/loja`], ['Pedidos', `${b}/pedidos`], ['Painel', a.area === 'dev' ? `${b}/resumo` : b], ['Produtos', `${b}/produtos`],
    ['Categorias', `${b}/categorias`], ['Relatórios', `${b}/relatorios`], ['Configurações', `${b}/configuracoes`]] as const;
  const menu = a.area === 'dev' ? [['Dev', b], ...loja, ['Auditoria', `${b}/auditoria`], ['Segurança', `${b}/seguranca`]] as const : loja;
  // tempo real da loja: o banco só deixa o Dev assinar depois da confirmação 2FA da loja
  const vivo = a.area === 'loja' || (await temStepup(a.supabase, a.user.id, a.sessaoId, 'loja'));
  return (
    <div className="area area-adm">
      <MenuArea itens={menu} rotulo="Painel administrativo">
        {/* pedidos novos e mudanças de status chegam na hora em todas as telas do painel */}
        {vivo && <AoVivo topico="loja" reserva={15} alertaNovo lojaHref={`${b}/loja`} />}
        <form action={`${ENTRAR}/sair`} method="post"><button type="submit">Sair</button></form>
      </MenuArea>
      {children}
    </div>
  );
}
