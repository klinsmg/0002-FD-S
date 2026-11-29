import Link from 'next/link';
import { PAGAMENTO, proximos, enderecoTexto, enderecoCurto, exigirLoja, hojeSP, type Status } from '@/lib/admin';
import { PONTO, STATUS, reais } from '@/lib/conta';
import { despacharPedido, moverPedido } from '@/app/[painel]/(area)/actions';
import Confirmar from '@/components/Confirmar';
import BotaoEnviar from '@/components/BotaoEnviar';
import AlertaPedidos from '@/components/AlertaPedidos';

export const metadata = { title: 'Quadro' };

// Colunas do quadro. "mini" = cartões minimizados (nome, endereço e total; o resto abre no clique), para o quadro
// não virar uma parede: Novo (o caixa só confere e confirma), Saiu para entrega e Entregue/Cancelado.
// Em preparo e Pronto ficam abertos: é onde a loja trabalha o pedido.
const COLUNAS: { t: string; s: Status[]; mini?: boolean }[] = [
  { t: 'Novo', s: ['pending'], mini: true },
  { t: 'Na cozinha', s: ['confirmed', 'preparing'] },
  { t: 'Pronto', s: ['ready'] },
  { t: 'Saiu para entrega', s: ['out_for_delivery'], mini: true },
  { t: 'Entregue / Cancelado', s: ['delivered', 'cancelled'], mini: true },
];
// rótulo do botão que avança o pedido. Novo: o caixa CONFIRMA e o pedido vai para a Cozinha (/cozinha), que marca
// Em preparo e Pronto (a Loja também pode, se a cozinha não estiver usando a tela). Entrega: "Saiu para entrega" é o
// despacho (com entregador) e o "Entregue" é a baixa do entregador; por isso só retirada tem "Retirado" aqui.
const ACAO: Partial<Record<Status, string>> = { confirmed: 'Confirmar', preparing: 'Começar preparo', ready: 'Pronto', delivered: 'Retirado' };
const MSG: Record<string, string> = {
  fluxo: 'Esse pedido já mudou de etapa (outro aparelho?). O quadro foi atualizado.', invalido: 'Ação inválida.',
  entregador: 'Escolha um entregador ativo para o pedido sair.',
};

const CAMPOS = 'id, order_number, created_at, customer_name, customer_phone, order_type, status, notes, delivery_address, payment_method, total_cents, has_price_pending, order_items(id, quantity, product_name, variant_label, doneness, notes, order_item_extras(name, quantity))';
const hora = (d: string) => new Date(d).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
const minutos = (d: string) => Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));

export default async function Loja({ params, searchParams }: { params: Promise<{ painel: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const { supabase, b } = await exigirLoja((await params).painel);
  // abertos (de qualquer dia) + encerrados de hoje
  const [{ data: abertos }, { data: fechados }, { data: entregadores }, { data: entregas }, { data: loja }] = await Promise.all([
    supabase.from('orders').select(CAMPOS).in('status', ['pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery']).order('created_at').limit(150),
    supabase.from('orders').select(CAMPOS).in('status', ['delivered', 'cancelled']).gte('created_at', `${hojeSP()}T00:00:00-03:00`).order('created_at', { ascending: false }).limit(40),
    supabase.rpc('admin_list_couriers'),
    supabase.from('deliveries').select('order_id, courier_id').eq('status', 'assigned'),
    supabase.from('store_settings').select('print_enabled, print_delivery, print_kitchen').maybeSingle(),
  ]);
  const ativos = (entregadores ?? []).filter(c => c.active);
  // vias de impressão ligadas em Configurações (nenhuma = sem botão de imprimir)
  const vias = loja?.print_enabled ? ([loja.print_kitchen && ['cozinha', 'Via Cozinha'], loja.print_delivery && ['entrega', 'Via Entrega']].filter(Boolean) as [string, string][]) : [];
  // pedido de entrega que voltou do entregador (recusa/não entregue): mostra o motivo no cartão
  const prontosEntrega = (abertos ?? []).filter(p => p.status === 'ready' && p.order_type === 'delivery').map(p => p.id);
  const { data: voltas } = prontosEntrega.length
    ? await supabase.from('order_events').select('order_id, type, data, created_at').in('order_id', prontosEntrega).in('type', ['ENTREGA_RECUSADA', 'FALHA_NA_ENTREGA']).order('created_at', { ascending: false })
    : { data: [] };
  const MOTIVO: Record<string, string> = { recusada: 'o entregador recusou', cliente_ausente: 'cliente ausente', endereco_nao_encontrado: 'endereço não encontrado', outro: 'outro motivo' };
  const nomeDe = (id: string | null) => { const c = entregadores?.find(x => x.user_id === id); return c?.name || c?.email || 'entregador'; };
  const todos = [...(abertos ?? []), ...(fechados ?? [])];
  const novos = (abertos ?? []).filter(p => p.status === 'pending').map(p => ({ id: p.id, n: p.order_number }));

  return (
    <main>
      <header className="pg-cab wrap">
        <p className="script">painel</p>
        <h1>Quadro da <em>loja</em></h1>
      </header>
      <div className="loja">
        <AlertaPedidos novos={novos} />
        {erro && MSG[erro] && <p className="nota wrap" role="alert">{MSG[erro]}</p>}
        <div className="loja-quadro">
          {COLUNAS.map(col => {
            const lista = todos.filter(p => col.s.includes(p.status));
            return (
              <section key={col.t} className={`loja-col${col.mini ? ' loja-col-mini' : ''}`} aria-label={`${col.t}: ${lista.length}`}>
                <h2>{col.t} <span>{lista.length}</span></h2>
                {lista.length === 0 && <p className="nota">Nada aqui.</p>}
                {lista.map(p => {
                  const entrega = p.order_type === 'delivery';
                  const seguintes = proximos(p.status, p.order_type);
                  const avancar = seguintes.filter(s => s !== 'cancelled');
                  const final = p.status === 'delivered' || p.status === 'cancelled';
                  const qtd = p.order_items.reduce((t, i) => t + i.quantity, 0);
                  // identificação do pedido: número, nome do cliente e endereço (ou retirada), sempre no topo
                  const cabeca = (
                    <>
                      <header className="ped-cab">
                        <b>#{p.order_number}</b>
                        <span>{hora(p.created_at)}{!final ? ` · há ${minutos(p.created_at)} min` : ''}</span>
                        <span className={`ped-tipo ${entrega ? 'ent' : 'ret'}`}>{entrega ? 'Entrega' : 'Retirada'}</span>
                      </header>
                      <p className="ped-quem"><b>{p.customer_name}</b><span>{entrega ? enderecoCurto(p.delivery_address) || 'Endereço não informado' : 'Retira no balcão'}</span></p>
                    </>
                  );
                  const corpo = (
                    <>
                      {p.customer_phone && <p className="ped-cli">{p.customer_phone}</p>}
                      <ul className="ped-itens">
                        {p.order_items.map(i => (
                          <li key={i.id}>
                            <b>{i.quantity}×</b> {i.product_name}{i.variant_label ? ` (${i.variant_label})` : ''}
                            {(i.doneness || i.order_item_extras.length > 0) && <small>{[i.doneness && PONTO[i.doneness], ...i.order_item_extras.map(x => `+${x.quantity}× ${x.name}`)].filter(Boolean).join(' · ')}</small>}
                            {i.notes && <mark>{i.notes}</mark>}
                          </li>
                        ))}
                      </ul>
                      {p.notes && <p className="ped-obs"><b>Obs.:</b> {p.notes}</p>}
                      {entrega && <p className="ped-end">{enderecoTexto(p.delivery_address) || 'Endereço não informado'}</p>}
                      <p className="ped-total"><span>{p.payment_method ? PAGAMENTO[p.payment_method] ?? p.payment_method : 'Pagamento a definir'}</span><b>{reais(p.total_cents)}{p.has_price_pending ? ' +' : ''}</b></p>
                    </>
                  );
                  const impressao = !final && vias.length > 0 && <p className="ped-vias">{vias.map(([v, t]) => <a key={v} className="btn btn-o btn-via" href={`${b}/imprimir/${p.id}?via=${v}`} target="_blank" rel="noopener">{t}</a>)}</p>;
                  const situacao = p.status === 'confirmed' ? 'Aguardando a cozinha'
                    : p.status === 'preparing' ? 'Em preparo'
                    : final ? (p.status === 'delivered' && !entrega ? 'Retirado' : STATUS[p.status]) : '';
                  return (
                    <article key={p.id} className={`ped ped-${p.status}${col.mini ? ' ped-mini' : ''}`}>
                      {col.mini ? (
                        <details>
                          <summary>
                            {cabeca}
                            <p className="ped-resumo"><span>{qtd} {qtd === 1 ? 'item' : 'itens'}{situacao ? ` · ${situacao}` : ''}</span><b>{reais(p.total_cents)}{p.has_price_pending ? ' +' : ''}</b></p>
                          </summary>
                          {corpo}
                          {impressao}
                        </details>
                      ) : (
                        <>
                          {cabeca}
                          {situacao && <p className={`ped-st ped-st-${p.status}`}>{situacao}</p>}
                          {corpo}
                          {impressao}
                        </>
                      )}
                      <div className="ped-acoes">
                        {p.status === 'out_for_delivery' && (() => { const d = entregas?.find(x => x.order_id === p.id); return <p className="ped-st">{d ? `Com ${nomeDe(d.courier_id)}.` : 'Saiu para entrega.'}</p>; })()}
                        {p.status === 'ready' && entrega && (() => { const v = voltas?.find(x => x.order_id === p.id); const m = (v?.data as { motivo?: string } | null)?.motivo; return v ? <p className="ped-st ped-volta" role="note">Voltou da entrega: {MOTIVO[m ?? ''] ?? 'sem motivo'}. Mande de novo ou cancele.</p> : null; })()}
                        {p.status === 'ready' && entrega && (ativos.length ? (
                          <form action={despacharPedido} className="ped-despacho">
                            <input type="hidden" name="id" value={p.id} />
                            <label className="sr" htmlFor={`ent-${p.id}`}>Entregador</label>
                            <select id={`ent-${p.id}`} name="entregador" required defaultValue={ativos.length === 1 ? ativos[0].user_id : ''}>
                              {ativos.length > 1 && <option value="" disabled>Quem leva?</option>}
                              {ativos.map(c => <option key={c.user_id} value={c.user_id}>{c.name || c.email}{Number(c.open_deliveries) ? ` (${c.open_deliveries} em rota)` : ''}</option>)}
                            </select>
                            <BotaoEnviar pendente="Enviando…" className="btn btn-p">Saiu para entrega</BotaoEnviar>
                          </form>
                        ) : <p className="ped-st">Nenhum entregador liberado. <Link href={`${b}/configuracoes#entregadores`}>Liberar em Configurações</Link>.</p>)}
                        {avancar.map(s => (
                          <form key={s} action={moverPedido}>
                            <input type="hidden" name="id" value={p.id} /><input type="hidden" name="para" value={s} />
                            <BotaoEnviar pendente="…" className={`btn ${s === 'confirmed' || p.status !== 'confirmed' ? 'btn-p' : 'btn-o'}`}>{ACAO[s]}</BotaoEnviar>
                          </form>
                        ))}
                        <Link className="ped-link" href={`${b}/pedidos/${p.id}`}>Detalhes</Link>
                        {seguintes.includes('cancelled') && (
                          <Confirmar action={moverPedido} mensagem={`Cancelar o pedido #${p.order_number} de ${p.customer_name}?`} detalhe="O cliente vê o pedido como cancelado e ele sai do faturamento." rotulo="Cancelar pedido">
                            <input type="hidden" name="id" value={p.id} /><input type="hidden" name="para" value="cancelled" />
                            <button type="submit" className="ped-link ped-cancelar">Cancelar</button>
                          </Confirmar>
                        )}
                      </div>
                    </article>
                  );
                })}
              </section>
            );
          })}
        </div>
      </div>
    </main>
  );
}
