'use client';
import { useState } from 'react';
import Link from 'next/link';
import type { Database } from '@/lib/database.types';
import { alternarCategoria, excluirCategoria, salvarCategoria } from '@/app/[painel]/(area)/actions';
import { casa } from '@/lib/busca';
import Confirmar from '@/components/Confirmar';
import BotaoEnviar from '@/components/BotaoEnviar';
import FormModal from '@/components/FormModal';

type Categoria = Database['public']['Tables']['categories']['Row'];
type Situacao = 'todas' | 'ativas' | 'inativas';

// slug sugerido a partir do nome ("Lanches Especiais" -> "lanches-especiais"); a pessoa pode trocar
const slugDe = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

// Categorias do painel: busca + filtro de situação no navegador; adicionar/editar num pop-up; ativar e excluir na linha.
// Excluir só aparece liberado para categoria sem produtos (o servidor também confere). O número de produtos leva à lista deles.
export default function CatalogoCategorias({ cats, secoes, qtd, produtosHref, abrir = null, erro }: {
  cats: Categoria[]; secoes: { id: string; name: string }[]; qtd: Record<string, number>; produtosHref: string; abrir?: string | null; erro?: React.ReactNode;
}) {
  const [q, setQ] = useState('');
  const [sit, setSit] = useState<Situacao>('todas');
  const [sel, setSel] = useState<string | null>(abrir);
  const nomeSecao = new Map(secoes.map(s => [s.id, s.name]));
  const lista = cats.filter(c => (sit === 'todas' || (sit === 'ativas') === c.active) && casa(`${c.name} ${c.slug} ${c.short_label ?? ''} ${nomeSecao.get(c.section_id ?? '') ?? ''}`, q));
  const atual = sel && sel !== 'novo' ? cats.find(c => c.id === sel) ?? null : null;
  const [slug, setSlug] = useState(() => cats.find(c => c.id === abrir)?.slug ?? '');
  const [slugMexido, setSlugMexido] = useState(() => cats.some(c => c.id === abrir));

  function abrirForm(id: string) { setSel(id); const c = cats.find(x => x.id === id); setSlug(c?.slug ?? ''); setSlugMexido(!!c); }

  return (
    <>
      <div className="cat-barra">
        <label className="sr" htmlFor="busca-cat">Buscar categoria</label>
        <input id="busca-cat" type="search" className="cat-busca" value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar pelo nome, slug ou seção…" autoComplete="off" />
        <button type="button" className="btn btn-p" onClick={() => abrirForm('novo')}>+ Nova categoria</button>
      </div>
      <div className="cat-filtros" role="group" aria-label="Filtrar por situação">
        {(['todas', 'ativas', 'inativas'] as const).map(s => <button key={s} type="button" className="chip chip-s" aria-pressed={sit === s} onClick={() => setSit(s)}>{s === 'todas' ? 'Todas' : s === 'ativas' ? 'Ativas' : 'Inativas'}</button>)}
        <p className="nota cat-conta" role="status" aria-live="polite">{lista.length} de {cats.length} categorias</p>
      </div>

      {lista.length ? (
        <ul className="cat-lista">
          {lista.map(c => {
            const n = qtd[c.id] ?? 0;
            return (
              <li key={c.id} className={c.active ? '' : 'cat-off'}>
                <div className="cat-info">
                  <b><span className="cat-ord" title="Ordem no cardápio">{c.sort_order}</span>{c.name}</b>
                  <span>/{c.slug}{c.section_id && nomeSecao.get(c.section_id) ? ` · ${nomeSecao.get(c.section_id)}` : ''}</span>
                </div>
                <Link className="cat-qtd" href={`${produtosHref}?cat=${c.id}`} title="Ver os produtos desta categoria">{n} {n === 1 ? 'produto' : 'produtos'}</Link>
                <Confirmar action={alternarCategoria} quando={{ campo: 'active', valor: '0' }} mensagem={`Desativar a categoria ${c.name}?`} detalhe="Todos os produtos dela somem do cardápio até você ativar de novo." rotulo="Desativar" className="cat-sit">
                  <input type="hidden" name="id" value={c.id} /><input type="hidden" name="active" value={c.active ? '0' : '1'} />
                  <button type="submit" className="sit" aria-pressed={c.active} title={c.active ? 'Ativa: clique para desativar' : 'Inativa: clique para ativar'}>{c.active ? 'Ativa' : 'Inativa'}</button>
                </Confirmar>
                <span className="conta-acoes cat-acoes">
                  <button type="button" onClick={() => abrirForm(c.id)}>Editar</button>
                  {n
                    ? <button type="button" disabled title="Mova ou exclua os produtos antes">Excluir</button>
                    : <Confirmar action={excluirCategoria} mensagem={`Excluir a categoria ${c.name}?`} detalhe="Essa ação não pode ser desfeita." rotulo="Excluir"><input type="hidden" name="id" value={c.id} /><button type="submit">Excluir</button></Confirmar>}
                </span>
              </li>
            );
          })}
        </ul>
      ) : <p className="nota">{cats.length ? 'Nenhuma categoria com esses filtros.' : 'Nenhuma categoria ainda. Use “+ Nova categoria”.'}</p>}

      <FormModal titulo={atual ? `Editar: ${atual.name}` : 'Nova categoria'} aberto={!!sel} aoFechar={() => setSel(null)} foco='input[name="name"]'>
        {erro}
        <form className="form pop-form" action={salvarCategoria} key={sel ?? ''}>
          {atual && <input type="hidden" name="id" value={atual.id} />}
          <div className="end-campo pf-meio"><label htmlFor="c-nome">Nome</label>
            <input id="c-nome" name="name" maxLength={80} required defaultValue={atual?.name ?? ''} onChange={e => { if (!slugMexido) setSlug(slugDe(e.target.value)); }} />
          </div>
          <div className="end-campo pf-meio"><label htmlFor="c-slug">Slug (endereço)</label>
            <input id="c-slug" name="slug" maxLength={60} required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={e => { setSlug(e.target.value); setSlugMexido(true); }} />
          </div>
          <div className="end-campo pf-meio"><label htmlFor="c-sec">Seção</label>
            <select id="c-sec" name="section_id" defaultValue={atual?.section_id ?? ''}>
              <option value="">Sem seção</option>
              {secoes.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="end-campo pf-meio"><label htmlFor="c-curto">Rótulo curto da aba</label><input id="c-curto" name="short_label" maxLength={40} defaultValue={atual?.short_label ?? ''} /></div>
          <div className="end-campo"><label htmlFor="c-desc">Descrição</label><input id="c-desc" name="description" maxLength={300} defaultValue={atual?.description ?? ''} /></div>
          <div className="end-campo pf-img"><label htmlFor="c-nota">Nota</label><input id="c-nota" name="note" maxLength={300} defaultValue={atual?.note ?? ''} /></div>
          <div className="end-campo pf-ord"><label htmlFor="c-ord">Ordem</label><input id="c-ord" name="sort_order" type="number" min={0} max={99999} defaultValue={atual?.sort_order ?? (cats.length ? Math.max(...cats.map(c => c.sort_order)) + 1 : 0)} /></div>
          <label className="conta-check"><input type="checkbox" name="active" defaultChecked={atual?.active ?? true} /> Ativa (aparece para o público)</label>
          <div className="confirmar-acoes">
            <button type="button" className="btn btn-o" onClick={() => setSel(null)}>Cancelar</button>
            <BotaoEnviar pendente="Salvando…">{atual ? 'Salvar alterações' : 'Criar categoria'}</BotaoEnviar>
          </div>
        </form>
      </FormModal>
    </>
  );
}
