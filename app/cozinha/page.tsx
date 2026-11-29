import { cozinhaAtual, type ItemCozinha } from '@/lib/cozinha';
import { proximoCozinha, type Status } from '@/lib/regras';
import { PONTO } from '@/lib/conta';
import { moverCozinha } from './actions';
import { sair } from '@/app/conta/actions';
import SocialLoginButtons from '@/components/SocialLoginButtons';
import BotaoEnviar from '@/components/BotaoEnviar';
import AoVivo from '@/components/AoVivo';

export const metadata = { title: 'Cozinha', robots: { index: false, follow: false } };

const hora = (d: string) => new Date(d).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
const minutos = (d: string) => Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
const BOTAO: Record<string, string> = { preparing: 'Começar preparo', ready: 'Pronto' };

// Tela da cozinha (tablet/TV na cozinha). Entra com Google; a Loja libera o e-mail em Configurações > Cozinha.
// Mostra SÓ os pedidos que o caixa confirmou e os em preparo, com o pedido completo e todas as opções do cliente
// (ponto, adicionais, observações) em letra grande. Sem telefone, endereço ou valores (o banco nem entrega isso aqui).
export default async function Cozinha({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const { supabase, user, liberado } = await cozinhaAtual();

  if (!user || !liberado) {
    return (
      <main className="wrap conta-caixa coz">
        <header className="pg-cab"><p className="script">área da</p><h1><em>Cozinha</em></h1></header>
        {!user ? (
          <><p>Entre com a sua conta Google para ver os pedidos confirmados.</p><SocialLoginButtons destino="cozinha" /></>
        ) : (
          <><p>Sua conta ainda não está liberada na cozinha.</p>
            <p className="nota">Peça para a loja liberar o e-mail <b>{user.email}</b> em Configurações › Cozinha. Depois, é só atualizar esta página.</p></>
        )}
      </main>
    );
  }

  const { data } = await supabase.rpc('kitchen_orders');
  const pedidos = data ?? [];
  const grupos: { t: string; s: Status }[] = [{ t: 'Para preparar', s: 'confirmed' }, { t: 'Em preparo', s: 'preparing' }];

  return (
    <main className="coz">
      <header className="coz-cab wrap">
        <h1>Cozinha</h1>
        <div className="coz-cab-dir">
          <AoVivo topico="loja" reserva={15} />
          <form action={sair}><button type="submit" className="ped-link">Sair</button></form>
        </div>
      </header>
      {erro && <p className="nota wrap" role="alert">Esse pedido já mudou de etapa (outro aparelho?). A tela foi atualizada.</p>}
      <div className="coz-grupos">
        {grupos.map(g => {
          const lista = pedidos.filter(p => p.status === g.s);
          return (
            <section key={g.s} className={`coz-grupo coz-${g.s}`} aria-label={`${g.t}: ${lista.length}`}>
              <h2>{g.t} <span>{lista.length}</span></h2>
              {!lista.length && <p className="nota">{g.s === 'confirmed' ? 'Nenhum pedido esperando. Os confirmados pelo caixa aparecem aqui na hora.' : 'Nada em preparo.'}</p>}
              <div className="coz-lista">
                {lista.map(p => {
                  const itens = (p.items ?? []) as ItemCozinha[];
                  const para = proximoCozinha(p.status);
                  const espera = minutos(p.created_at);
                  return (
                    <article key={p.id} className={`coz-ped${espera >= 30 ? ' coz-atraso' : ''}`}>
                      <header className="coz-ped-cab">
                        <b>#{p.order_number}</b>
                        <span className={`ped-tipo ${p.order_type === 'delivery' ? 'ent' : 'ret'}`}>{p.order_type === 'delivery' ? 'Entrega' : 'Retirada'}</span>
                        <span className="coz-tempo">{hora(p.created_at)} · há {espera} min</span>
                      </header>
                      <p className="coz-nome">{p.customer_name}</p>
                      <ul className="coz-itens">
                        {itens.map(i => (
                          <li key={i.id}>
                            <p className="coz-item"><b>{i.quantity}×</b> {i.product_name}{i.variant_label ? ` (${i.variant_label})` : ''}</p>
                            {i.doneness && <p className="coz-ponto">Ponto: {PONTO[i.doneness] ?? i.doneness}</p>}
                            {!!i.extras?.length && <ul className="coz-extras">{i.extras.map(x => <li key={x.name}>+ {x.quantity}× {x.name}</li>)}</ul>}
                            {i.notes && <p className="coz-obs">{i.notes}</p>}
                          </li>
                        ))}
                      </ul>
                      {p.notes && <p className="coz-obs coz-obs-ped"><b>Obs. do pedido:</b> {p.notes}</p>}
                      {para && (
                        <form action={moverCozinha}>
                          <input type="hidden" name="id" value={p.id} /><input type="hidden" name="para" value={para} />
                          <BotaoEnviar pendente="…" className={`btn ${para === 'ready' ? 'btn-p' : 'btn-o'} coz-btn`}>{BOTAO[para]}</BotaoEnviar>
                        </form>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
