import { redirect } from 'next/navigation';
import { usuarioAtual } from '@/lib/supabase/server';
import MenuArea from '@/components/MenuArea';
import ConviteAvaliacao from '@/components/ConviteAvaliacao';
import { avaliarNoGoogle } from '@/lib/info';
import { PAINEL } from '@/lib/rotas';
import { ehDev } from '@/lib/regras';

export const metadata = { title: 'Minha conta', robots: { index: false, follow: false } };

const menu = [['Resumo', '/conta'], ['Pedidos', '/conta/pedidos'], ['Configurações', '/conta/configuracoes']] as const;

// atalho para o painel quando a conta está no Modo Avançado/Dev (as travas de verdade ficam na guarda do painel e no banco)
async function atalhoPainel(supabase: Awaited<ReturnType<typeof usuarioAtual>>['supabase'], id: string, email?: string) {
  const { data: p } = await supabase.from('profiles').select('role, admin_mode').eq('id', id).maybeSingle();
  if (p?.admin_mode !== 'avancado') return null;
  if (p.role === 'admin') return ['Painel da loja', PAINEL.loja] as const;
  if (p.role === 'dev' && ehDev(email)) return ['Área Dev', PAINEL.dev] as const;
  return null;
}

// Protege toda a área do cliente: sem sessão válida, vai para /login.
export default async function ContaLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await usuarioAtual();
  if (!user) redirect('/login');
  const painel = await atalhoPainel(supabase, user.id, user.email);
  return (
    <div className="area">
      <MenuArea itens={painel ? [...menu, painel] : menu} rotulo="Minha conta" completo />
      {children}
      <ConviteAvaliacao google={avaliarNoGoogle} />
    </div>
  );
}
