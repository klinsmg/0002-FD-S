import { exigirLoja } from '@/lib/admin';
import CatalogoCategorias from '@/components/CatalogoCategorias';

export const metadata = { title: 'Categorias' };
const MSG: Record<string, string> = {
  invalido: 'Confira o nome e o endereço (slug): só minúsculas, números e hífens.', duplicado: 'Já existe uma categoria com esse slug.',
  falha: 'Não foi possível salvar. Tente novamente.', vazia: 'Só dá para excluir categoria sem produtos. Mova os produtos ou desative a categoria.',
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Busca, filtro e pop-up de cadastro rodam no navegador (CatalogoCategorias); a contagem de produtos vem daqui.
export default async function Categorias({ params, searchParams }: { params: Promise<{ painel: string }>; searchParams: Promise<{ editar?: string; erro?: string; ok?: string }> }) {
  const { editar, erro, ok } = await searchParams;
  const { supabase, b } = await exigirLoja((await params).painel);
  const [{ data: cats }, { data: secoes }, { data: prods }] = await Promise.all([
    supabase.from('categories').select('*').order('sort_order'),
    supabase.from('sections').select('id, name').order('sort_order'),
    supabase.from('products').select('category_id').limit(1000),
  ]);
  const qtd: Record<string, number> = {};
  for (const p of prods ?? []) if (p.category_id) qtd[p.category_id] = (qtd[p.category_id] ?? 0) + 1;
  const msg = erro && MSG[erro] ? <p className="nota" role="alert">{MSG[erro]}</p> : null;
  const abrir = msg && erro !== 'vazia' ? (editar && UUID.test(editar) ? editar : 'novo') : null;

  return (
    <main>
      <header className="pg-cab wrap">
        <p className="script">painel</p>
        <h1><em>Categorias</em></h1>
      </header>
      <div className="wrap adm-caixa">
        {ok && <p className="nota" role="status">Salvo.</p>}
        {!abrir && msg}
        <CatalogoCategorias cats={cats ?? []} secoes={secoes ?? []} qtd={qtd} produtosHref={`${b}/produtos`} abrir={abrir} erro={abrir ? msg : null} />
      </div>
    </main>
  );
}
