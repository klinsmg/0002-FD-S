import Link from 'next/link';
import { doisDec, exigirLoja } from '@/lib/admin';
import { reais } from '@/lib/conta';
import { alternarProduto, excluirProduto, salvarProduto } from '@/app/[painel]/(area)/actions';
import Confirmar from '@/components/Confirmar';
import BotaoEnviar from '@/components/BotaoEnviar';
import BuscaLista from '@/components/BuscaLista';

export const metadata = { title: 'Produtos' };
const MSG: Record<string, string> = {
  invalido: 'Confira o nome, o preço (use vírgula: 12,50) e a imagem (começa com https:// ou /).',
  duplicado: 'Já existe um produto com esse nome nesta categoria e subgrupo.', falha: 'Não foi possível salvar. Tente novamente.',
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function Produtos({ params, searchParams }: { params: Promise<{ painel: string }>; searchParams: Promise<{ editar?: string; cat?: string; erro?: string; ok?: string }> }) {
  const { editar, cat, erro, ok } = await searchParams;
  const { supabase, b } = await exigirLoja((await params).painel);
  let q = supabase.from('products').select('id, name, group_label, category_id, price_cents, active').order('sort_order').order('name').limit(300);
  if (cat && UUID.test(cat)) q = q.eq('category_id', cat);
  // as três consultas em paralelo (antes eram em sequência)
  const [{ data: cats }, { data: prods }, { data: atual }] = await Promise.all([
    supabase.from('categories').select('id, name').order('sort_order'),
    q,
    editar && UUID.test(editar) ? supabase.from('products').select('*').eq('id', editar).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const nomeCat = new Map(cats?.map(c => [c.id, c.name]));

  return (
    <main>
      <header className="pg-cab wrap">
        <p className="script">painel</p>
        <h1><em>Produtos</em></h1>
      </header>
      <div className="wrap adm-caixa">
        {ok && <p className="nota" role="status">Salvo.</p>}
        {erro && MSG[erro] && <p className="nota" role="alert">{MSG[erro]}</p>}
        <form className="adm-filtro" method="get">
          <label>Categoria
            <select name="cat" defaultValue={cat ?? ''}>
              <option value="">Todas</option>
              {cats?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <button className="btn btn-p" type="submit">Filtrar</button>
        </form>
        <p className="nota">Preço da variante (P/G, 500 ml/1 L) não é editado aqui: produto com variantes usa o preço de cada uma.</p>
        <BuscaLista alvo="#lista-produtos" rotulo="Buscar produto" placeholder="Buscar produto pelo nome…" />
        {!prods?.length && <p className="nota">Nenhum produto nesta categoria.</p>}

        <div className="adm-rolagem" id="lista-produtos">
          <table className="adm-tab">
            <thead><tr><th>Nome</th><th>Categoria</th><th>Preço</th><th>Ativo</th><th>Ações</th></tr></thead>
            <tbody>
              {prods?.map(p => (
                <tr key={p.id} data-busca={`${p.name} ${p.group_label ?? ''} ${p.category_id ? nomeCat.get(p.category_id) ?? '' : ''}`}>
                  <td>{p.name}{p.group_label ? <small className="nota"> · {p.group_label}</small> : null}</td>
                  <td>{p.category_id ? nomeCat.get(p.category_id) : '—'}</td>
                  <td>{p.price_cents == null ? 'a confirmar / variantes' : reais(p.price_cents)}</td>
                  <td>{p.active ? 'Sim' : 'Não'}</td>
                  <td className="conta-acoes">
                    <Link href={`${b}/produtos?editar=${p.id}${cat ? `&cat=${cat}` : ''}`}>Editar</Link>
                    <Confirmar action={alternarProduto} quando={{ campo: 'active', valor: '0' }} mensagem={`Desativar o produto ${p.name}?`} detalhe="Ele some do cardápio e não pode ser pedido até você ativar de novo." rotulo="Desativar"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="active" value={p.active ? '0' : '1'} /><button type="submit">{p.active ? 'Desativar' : 'Ativar'}</button></Confirmar>
                    <Confirmar action={excluirProduto} mensagem={`Excluir o produto ${p.name}?`} detalhe="Essa ação não pode ser desfeita. Pedidos antigos continuam com o nome do produto." rotulo="Excluir"><input type="hidden" name="id" value={p.id} /><button type="submit">Excluir</button></Confirmar>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* formulário recolhido: abre no botão, ou já aberto ao editar / quando deu erro */}
        <details className="adm-novo" open={!!atual || !!erro} id="form-produto">
          <summary className="btn btn-p">{atual ? `Editando: ${atual.name}` : '+ Adicionar produto'}</summary>
        <h2 className="conta-tit">{atual ? 'Editar produto' : 'Novo produto'}</h2>
        <form className="form" action={salvarProduto} key={atual?.id ?? 'novo'}>
          {atual && <input type="hidden" name="id" value={atual.id} />}
          <label htmlFor="p-nome">Nome</label>
          <input id="p-nome" name="name" maxLength={120} required defaultValue={atual?.name ?? ''} />
          <label htmlFor="p-cat">Categoria</label>
          <select id="p-cat" name="category_id" defaultValue={atual?.category_id ?? cat ?? ''}>
            <option value="">Sem categoria</option>
            {cats?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <label htmlFor="p-grupo">Subgrupo (opcional)</label>
          <input id="p-grupo" name="group_label" maxLength={120} defaultValue={atual?.group_label ?? ''} />
          <label htmlFor="p-desc">Descrição</label>
          <textarea id="p-desc" name="description" maxLength={500} defaultValue={atual?.description ?? ''} />
          <label htmlFor="p-preco">Preço (R$) — vazio = valor a confirmar</label>
          <input id="p-preco" name="price" inputMode="decimal" defaultValue={doisDec(atual?.price_cents ?? null)} placeholder="23,00" />
          <label htmlFor="p-img">Imagem (https://… ou /img/…)</label>
          <input id="p-img" name="image_url" maxLength={300} defaultValue={atual?.image_url ?? ''} />
          <label htmlFor="p-ord">Ordem</label>
          <input id="p-ord" name="sort_order" type="number" min={0} max={99999} defaultValue={atual?.sort_order ?? 0} />
          <label className="conta-check"><input type="checkbox" name="active" defaultChecked={atual?.active ?? true} /> Ativo (aparece para o público)</label>
          <label className="conta-check"><input type="checkbox" name="requires_doneness" defaultChecked={atual?.requires_doneness ?? true} /> Exige ponto da carne</label>
          <label className="conta-check"><input type="checkbox" name="is_informational" defaultChecked={atual?.is_informational ?? false} /> Só informativo (não vira item de pedido)</label>
          <BotaoEnviar pendente="Salvando…">{atual ? 'Salvar alterações' : 'Criar produto'}</BotaoEnviar>
          {atual && <Link className="nota" href={`${b}/produtos`}>Cancelar edição</Link>}
        </form>
        </details>
      </div>
    </main>
  );
}
