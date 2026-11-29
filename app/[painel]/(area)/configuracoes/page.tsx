import Link from 'next/link';
import { exigirLoja } from '@/lib/admin';
import { ENTRAR } from '@/lib/rotas';
import { salvarCozinha, salvarEntregador, salvarHorarios, salvarImpressao } from '@/app/[painel]/(area)/actions';
import BotaoEnviar from '@/components/BotaoEnviar';

const MSG: Record<string, string> = {
  email: 'Digite um e-mail válido.', naoachou: 'Não há conta com esse e-mail. Peça para a pessoa entrar uma vez no site com o Google (em /entregador) e tente de novo.',
  naoachou_coz: 'Não há conta com esse e-mail. Peça para a pessoa entrar uma vez em /cozinha com o Google e tente de novo.',
  vias: 'Com a impressão ligada, marque pelo menos uma via.',
  horario: 'Confira os horários: use o formato 18:00 e horários de abrir e fechar diferentes (ou marque Fechado).', falha: 'Não foi possível salvar. Tente novamente.',
};
const OK: Record<string, string> = { cozinha: 'Conta liberada na cozinha.', cozinha_off: 'Conta desativada na cozinha.', impressao: 'Impressão salva.', liberado: 'Entregador liberado.', removido: 'Entregador desativado.', horarios: 'Horários salvos. O site já mostra o novo horário.' };
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const hm = (t: string | null) => (t ?? '').slice(0, 5);

export const metadata = { title: 'Configurações' };

// Configurações do administrador: conta, segurança (2FA) e senha. Só abre com admin + AAL2 (exigirLoja).
// A ativação do 2FA fica em ENTRAR/seguranca, porque precisa abrir antes do AAL2. O Dev redefine o 2FA em PAINEL.dev/seguranca.
export default async function ConfiguracoesAdmin({ params, searchParams }: { params: Promise<{ painel: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const { supabase, user, b } = await exigirLoja((await params).painel);
  const [{ data: fatores }, { data: horas }, { data: entregadores }, { data: cozinha }, { data: loja }] = await Promise.all([
    supabase.auth.mfa.listFactors(),
    supabase.from('business_hours').select('weekday, opens_at, closes_at, closed').order('weekday'),
    supabase.rpc('admin_list_couriers'),
    supabase.rpc('admin_list_kitchen'),
    supabase.from('store_settings').select('print_enabled, print_delivery, print_kitchen').maybeSingle(),
  ]);
  const totp = fatores?.totp.find(t => t.status === 'verified');

  return (
    <main>
      <header className="pg-cab wrap">
        <p className="script">painel</p>
        <h1><em>Configurações</em></h1>
      </header>
      <div className="wrap conta-caixa">
        <nav className="conta-ancoras" aria-label="Seções">
          <a href="#conta">Conta</a><a href="#seguranca">Segurança</a><a href="#horarios">Horários</a><a href="#impressao">Impressão</a><a href="#cozinha">Cozinha</a><a href="#entregadores">Entregadores</a>
        </nav>

        <section id="conta" aria-labelledby="t-conta">
          <h2 className="conta-tit" id="t-conta">Conta</h2>
          <ul className="canais">
            <li><b>E-mail</b><span>{user.email}</span></li>
            <li><b>Forma de entrada</b><span>E-mail e senha + código do autenticador</span></li>
          </ul>
        </section>

        <section id="seguranca" aria-labelledby="t-seg">
          <h2 className="conta-tit" id="t-seg">Segurança</h2>
          <ul className="canais">
            <li><b>Verificação em duas etapas</b><span>{totp ? 'Ativa (obrigatória)' : 'Não ativada'}</span></li>
            {totp && <li><b>Ativada em</b><span>{new Date(totp.created_at).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</span></li>}
          </ul>
          <p className="nota"><Link href={`${ENTRAR}/senha`}>Trocar a senha</Link> (enviamos um link para o seu e-mail).</p>
          <form action={`${ENTRAR}/sair`} method="post"><button type="submit" className="btn btn-o">Sair do painel</button></form>
        </section>

        {ok && OK[ok] && <p className="nota" role="status">{OK[ok]}</p>}
        {erro && MSG[erro] && <p className="nota" role="alert">{MSG[erro]}</p>}

        <section id="horarios" aria-labelledby="t-hor">
          <h2 className="conta-tit" id="t-hor">Horário de funcionamento</h2>
          <p className="nota">Aparece no site (início, contato e rodapé). Fechar depois da meia-noite funciona: ex. 18:00 às 01:00.</p>
          <form className="form hor-form" action={salvarHorarios}>
            {[1, 2, 3, 4, 5, 6, 0].map(d => { const h = horas?.find(x => x.weekday === d); return (
              <fieldset key={d} className="hor-dia">
                <legend>{DIAS[d]}</legend>
                <label><span className="sr">Abre ({DIAS[d]})</span><input type="time" name={`abre-${d}`} defaultValue={hm(h?.opens_at ?? '18:00')} aria-label={`${DIAS[d]}: abre às`} /></label>
                <span aria-hidden="true">às</span>
                <label><span className="sr">Fecha ({DIAS[d]})</span><input type="time" name={`fecha-${d}`} defaultValue={hm(h?.closes_at ?? '01:00')} aria-label={`${DIAS[d]}: fecha às`} /></label>
                <label className="conta-check"><input type="checkbox" name={`fechado-${d}`} defaultChecked={!!h?.closed} /> Fechado</label>
              </fieldset>
            ); })}
            <BotaoEnviar pendente="Salvando…">Salvar horários</BotaoEnviar>
          </form>
        </section>
        <section id="impressao" aria-labelledby="t-imp">
          <h2 className="conta-tit" id="t-imp">Impressão dos pedidos</h2>
          <p className="nota">Ligada, cada pedido do quadro ganha os botões das vias marcadas. A Via Cozinha sai sem preços, com os itens em letra grande; a Via Entrega leva cliente, endereço, pagamento e valores.</p>
          <form className="form" action={salvarImpressao}>
            <label className="conta-check"><input type="checkbox" name="print_enabled" defaultChecked={!!loja?.print_enabled} /> Imprimir pedidos</label>
            <fieldset className="form-grupo imp-vias">
              <legend className="nota">Vias</legend>
              <label className="conta-check"><input type="checkbox" name="print_kitchen" defaultChecked={loja?.print_kitchen ?? true} /> Via para Cozinha</label>
              <label className="conta-check"><input type="checkbox" name="print_delivery" defaultChecked={loja?.print_delivery ?? true} /> Via para Entrega</label>
            </fieldset>
            <BotaoEnviar pendente="Salvando…">Salvar impressão</BotaoEnviar>
          </form>
        </section>

        <section id="cozinha" aria-labelledby="t-coz">
          <h2 className="conta-tit" id="t-coz">Cozinha</h2>
          <p className="nota">Quem é da cozinha entra em <b>/cozinha</b> com a conta Google. Libere o e-mail aqui: a tela mostra só os pedidos que o caixa confirmou (sem telefone, endereço ou valores), com os botões Começar preparo e Pronto.</p>
          {cozinha?.length ? (
            <ul className="canais">
              {cozinha.map(c => (
                <li key={c.user_id}>
                  <b>{c.name || 'Sem nome'}{c.active ? '' : ' (desativado)'}</b>
                  <span>{c.email}</span>
                  <form action={salvarCozinha}>
                    <input type="hidden" name="email" value={c.email ?? ''} /><input type="hidden" name="ativo" value={c.active ? '0' : '1'} />
                    <BotaoEnviar pendente="…" className="btn btn-o">{c.active ? 'Desativar' : 'Reativar'}</BotaoEnviar>
                  </form>
                </li>
              ))}
            </ul>
          ) : <p className="nota">Ninguém liberado na cozinha ainda.</p>}
          <form className="form" action={salvarCozinha}>
            <label htmlFor="coz-email">E-mail da conta Google de quem é da cozinha</label>
            <input id="coz-email" name="email" type="email" required maxLength={254} autoComplete="off" placeholder="nome@gmail.com" />
            <BotaoEnviar pendente="Liberando…">Liberar na cozinha</BotaoEnviar>
          </form>
        </section>

        <section id="entregadores" aria-labelledby="t-ent">
          <h2 className="conta-tit" id="t-ent">Entregadores</h2>
          <p className="nota">O entregador entra em <b>/entregador</b> com a conta Google dele. Depois disso, digite o e-mail aqui para liberar. No quadro da loja, &quot;Saiu para entrega&quot; manda o pedido para ele, e ele dá baixa quando entregar.</p>
          {entregadores?.length ? (
            <ul className="canais">
              {entregadores.map(c => (
                <li key={c.user_id}>
                  <b>{c.name || 'Sem nome'}{c.active ? '' : ' (desativado)'}</b>
                  <span>{c.email}{Number(c.open_deliveries) ? ` · ${c.open_deliveries} em rota` : ''}</span>
                  <form action={salvarEntregador}>
                    <input type="hidden" name="email" value={c.email ?? ''} /><input type="hidden" name="ativo" value={c.active ? '0' : '1'} />
                    <BotaoEnviar pendente="…" className="btn btn-o">{c.active ? 'Desativar' : 'Reativar'}</BotaoEnviar>
                  </form>
                </li>
              ))}
            </ul>
          ) : <p className="nota">Nenhum entregador ainda.</p>}
          <form className="form" action={salvarEntregador}>
            <label htmlFor="ent-email">E-mail da conta Google do entregador</label>
            <input id="ent-email" name="email" type="email" required maxLength={254} autoComplete="off" placeholder="nome@gmail.com" />
            <BotaoEnviar pendente="Liberando…">Liberar entregador</BotaoEnviar>
          </form>
        </section>
      </div>
    </main>
  );
}
