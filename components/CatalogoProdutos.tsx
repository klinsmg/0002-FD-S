'use client';
import { useMemo, useState } from 'react';
import type { Database } from '@/lib/database.types';
import { alternarProduto, excluirProduto, salvarProduto } from '@/app/[painel]/(area)/actions';
import { casa } from '@/lib/busca';
import { reais } from '@/lib/conta';
import { doisDec } from '@/lib/regras';
import Confirmar from '@/components/Confirmar';
import BotaoEnviar from '@/components/BotaoEnviar';
import FormModal from '@/components/FormModal';

type Produto = Database['public']['Tables']['products']['Row'];
type Cat = { id: string; name: string };
type Situacao = 'todos' | 'ativos' | 'inativos';

// Produtos do painel: busca instantânea + filtros (categoria, situação) no navegador, sem recarregar a página.
// Adicionar e editar num pop-up; ativar/desativar e excluir na própria linha. Quem grava continua sendo a Server Action.
export default function CatalogoProdutos({ prods, cats, catInicial = '', abrir = null, erro }: {
  prods: Produto[]; cats: Cat[]; catInicial?: string; abrir?: string | null; erro?: React.ReactNode;
}) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState(catInicial);
  const [sit, setSit] = useState<Situacao>('todos');
  const [sel, setSel] = useState<string | null>(abrir); // 'novo' | id do produto | null
  const nomeCat = useMemo(() => new Map(cats.map(c => [c.id, c.name])), [cats]);
  const porCat = useMemo(() => { const m = new Map<string, number>(); for (const p of prods) m.set(p.category_id ?? '', (m.get(p.category_id ?? '') ?? 0) + 1); return m; }, [prods]);

  const lista = prods.filter(p =>
    (!cat || (cat === 'sem' ? !p.category_id : p.category_id === cat)) &&
    (sit === 'todos' || (sit === 'ativos') === p.active) &&
    casa(`${p.name} ${p.group_label} ${nomeCat.get(p.category_id ?? '') ?? ''}`, q));
  const atual = sel && sel !== 'novo' ? prods.find(p => p.id === sel) ?? null : null;

  return (
    <>
      <div className="cat-barra">
        <label className="sr" htmlFor="busca-prod">Buscar produto</label>
        <input id="busca-prod" type="search" className="cat-busca" value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar pelo nome, subgrupo ou categoria…" autoComplete="off" />
        <button type="button" className="btn btn-p" onClick={() => setSel('novo')}>+ Novo produto</button>
      </div>
      <div className="cat-filtros" role="group" aria-label="Filtrar por categoria">
        <button type="button" className="chip" aria-pressed={!cat} onClick={() => setCat('')}>Todas <small>{prods.length}</small></button>
        {cats.map(c => <button key={c.id} type="button" className="chip" aria-pressed={cat === c.id} onClick={() => setCat(cat === c.id ? '' : c.id)}>{c.name} <small>{porCat.get(c.id) ?? 0}</small></button>)}
        {!!porCat.get('') && <button type="button" className="chip" aria-pressed={cat === 'sem'} onClick={() => setCat(cat === 'sem' ? '' : 'sem')}>Sem categoria <small>{porCat.get('')}</small></button>}
      </div>
      <div className="cat-filtros" role="group" aria-label="Filtrar por situação">
        {(['todos', 'ativos', 'inativos'] as const).map(s => <button key={s} type="button" className="chip chip-s" aria-pressed={sit === s} onClick={() => setSit(s)}>{s === 'todos' ? 'Todos' : s === 'ativos' ? 'Ativos' : 'Inativos'}</button>)}
        <p className="nota cat-conta" role="status" aria-live="polite">{lista.length} de {prods.length} produtos</p>
      </div>

      {lista.length ? (
        <ul className="cat-lista">
          {lista.map(p => (
            <li key={p.id} className={p.active ? '' : 'cat-off'}>
              <div className="cat-info">
                <b>{p.name}</b>
                <span>{p.group_label ? `${p.group_label} · ` : ''}{p.category_id ? nomeCat.get(p.category_id) : 'Sem categoria'}{p.is_informational ? ' · informativo' : ''}</span>
              </div>
              <span className="cat-preco">{p.price_cents == null ? <small>a confirmar / variantes</small> : reais(p.price_cents)}</span>
              <Confirmar action={alternarProduto} quando={{ campo: 'active', valor: '0' }} mensagem={`Desativar o produto ${p.name}?`} detalhe="Ele some do cardápio e não pode ser pedido até você ativar de novo." rotulo="Desativar" className="cat-sit">
                <input type="hidden" name="id" value={p.id} /><input type="hidden" name="active" value={p.active ? '0' : '1'} />
                <button type="submit" className="sit" aria-pressed={p.active} title={p.active ? 'Ativo: clique para desativar' : 'Inativo: clique para ativar'}>{p.active ? 'Ativo' : 'Inativo'}</button>
              </Confirmar>
              <span className="conta-acoes cat-acoes">
                <button type="button" onClick={() => setSel(p.id)}>Editar</button>
                <Confirmar action={excluirProduto} mensagem={`Excluir o produto ${p.name}?`} detalhe="Essa ação não pode ser desfeita. Pedidos antigos continuam com o nome do produto." rotulo="Excluir"><input type="hidden" name="id" value={p.id} /><button type="submit">Excluir</button></Confirmar>
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="nota">{prods.length ? 'Nenhum produto com esses filtros.' : 'Nenhum produto ainda. Use “+ Novo produto”.'}</p>}

      <FormModal titulo={atual ? `Editar: ${atual.name}` : 'Novo produto'} aberto={!!sel} aoFechar={() => setSel(null)} foco='input[name="name"]'>
        {erro}
        <form className="form pop-form" action={salvarProduto} key={sel ?? ''}>
          {atual && <input type="hidden" name="id" value={atual.id} />}
          <div className="end-campo pf-nome"><label htmlFor="p-nome">Nome</label><input id="p-nome" name="name" maxLength={120} required defaultValue={atual?.name ?? ''} /></div>
          <div className="end-campo pf-preco"><label htmlFor="p-preco">Preço (R$)</label><input id="p-preco" name="price" inputMode="decimal" defaultValue={doisDec(atual?.price_cents ?? null)} placeholder="23,00" /></div>
          <div className="end-campo pf-meio"><label htmlFor="p-cat">Categoria</label>
            <select id="p-cat" name="category_id" defaultValue={atual ? atual.category_id ?? '' : cat !== 'sem' ? cat : ''}>
              <option value="">Sem categoria</option>
              {cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="end-campo pf-meio"><label htmlFor="p-grupo">Subgrupo (opcional)</label><input id="p-grupo" name="group_label" maxLength={120} defaultValue={atual?.group_label ?? ''} /></div>
          <div className="end-campo"><label htmlFor="p-desc">Descrição</label><textarea id="p-desc" name="description" maxLength={500} rows={3} defaultValue={atual?.description ?? ''} /></div>
          <div className="end-campo pf-img"><label htmlFor="p-img">Imagem (https://… ou /img/…)</label><input id="p-img" name="image_url" maxLength={300} defaultValue={atual?.image_url ?? ''} /></div>
          <div className="end-campo pf-ord"><label htmlFor="p-ord">Ordem</label><input id="p-ord" name="sort_order" type="number" min={0} max={99999} defaultValue={atual?.sort_order ?? 0} /></div>
          <p className="nota">Preço vazio = valor a confirmar. Produto com variantes (P/G, 500 ml/1 L) usa o preço de cada variante.</p>
          <label className="conta-check"><input type="checkbox" name="active" defaultChecked={atual?.active ?? true} /> Ativo (aparece para o público)</label>
          <label className="conta-check"><input type="checkbox" name="requires_doneness" defaultChecked={atual?.requires_doneness ?? true} /> Exige ponto da carne</label>
          <label className="conta-check"><input type="checkbox" name="is_informational" defaultChecked={atual?.is_informational ?? false} /> Só informativo (não vira item de pedido)</label>
          <div className="confirmar-acoes">
            <button type="button" className="btn btn-o" onClick={() => setSel(null)}>Cancelar</button>
            <BotaoEnviar pendente="Salvando…">{atual ? 'Salvar alterações' : 'Criar produto'}</BotaoEnviar>
          </div>
        </form>
      </FormModal>
    </>
  );
}
