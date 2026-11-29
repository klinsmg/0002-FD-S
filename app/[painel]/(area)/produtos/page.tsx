import { exigirLoja } from '@/lib/admin';
import CatalogoProdutos from '@/components/CatalogoProdutos';

export const metadata = { title: 'Produtos' };
const MSG: Record<string, string> = {
  invalido: 'Confira o nome, o preço (use vírgula: 12,50) e a imagem (começa com https:// ou /).',
  duplicado: 'Já existe um produto com esse nome nesta categoria e subgrupo.', falha: 'Não foi possível salvar. Tente novamente.',
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Lista inteira (até 1000) vem do servidor; busca e filtros rodam no navegador (CatalogoProdutos).
export default async function Produtos({ params, searchParams }: { params: Promise<{ painel: string }>; searchParams: Promise<{ editar?: string; cat?: string; erro?: string; ok?: string }> }) {
  const { editar, cat, erro, ok } = await searchParams;
  const { supabase } = await exigirLoja((await params).painel);
  const [{ data: cats }, { data: prods }] = await Promise.all([
    supabase.from('categories').select('id, name').order('sort_order'),
    supabase.from('products').select('*').order('sort_order').order('name').limit(1000),
  ]);
  const msg = erro && MSG[erro] ? <p className="nota" role="alert">{MSG[erro]}</p> : null;
  // erro ao salvar: o pop-up reabre (no produto que estava editando, ou no "novo")
  const abrir = erro && msg ? (editar && UUID.test(editar) ? editar : 'novo') : null;

  return (
    <main>
      <header className="pg-cab wrap">
        <p className="script">painel</p>
        <h1><em>Produtos</em></h1>
      </header>
      <div className="wrap adm-caixa">
        {ok && <p className="nota" role="status">Salvo.</p>}
        {!abrir && msg}
        <CatalogoProdutos prods={prods ?? []} cats={cats ?? []} catInicial={cat && UUID.test(cat) ? cat : ''} abrir={abrir} erro={abrir ? msg : null} />
      </div>
    </main>
  );
}
