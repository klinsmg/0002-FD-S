import Link from 'next/link';
import { exigirDev } from '@/lib/admin';

export const metadata = { title: 'Auditoria' };

const EVENTO: Record<string, string> = {
  PEDIDO_CRIADO: 'Pedido recebido', PEDIDO_CONFIRMADO: 'Confirmado', EM_PREPARO: 'Em preparo', PRONTO: 'Pronto', PRONTO_PARA_RETIRADA: 'Pronto para retirada',
  ENTREGADOR_ATRIBUIDO: 'Entregador escolhido', SAIU_PARA_ENTREGA: 'Saiu para entrega', ENTREGUE: 'Entregue (baixa do entregador)',
  RETIRADO: 'Retirado', CANCELADO: 'Cancelado', FALHA_NA_ENTREGA: 'Entrega não concluída', ENTREGA_RECUSADA: 'Entregador recusou',
};
const ACAO: Record<string, string> = { pedido: 'Criar pedido', login_admin: 'Login do painel', codigo_2fa: 'Código 2FA', stepup: 'Confirmação 2FA', painel: 'Acesso negado ao painel' };
const PAINEL_EV: Record<string, string> = {
  acesso_negado: 'Acesso negado (404)', login_ok: 'Login com senha', login_falha: 'Login recusado', mfa_ok: 'Código 2FA aceito', mfa_falha: 'Código 2FA errado',
  mfa_reuso: 'Código 2FA reutilizado (barrado)', mfa_cadastro: '2FA cadastrado', mfa_redefinido: '2FA redefinido', mfa_recuperacao: 'Código de recuperação usado',
  stepup_ok: 'Confirmação 2FA', stepup_falha: 'Confirmação 2FA recusada', modo: 'Troca de modo',
};
const quando = (d: string) => new Date(d).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
// IP pela metade na tela (o registro completo fica no banco por 7 dias)
const ipCurto = (ip: string | null) => (ip ? ip.replace(/(\d+\.\d+)\.\d+\.\d+$/, '$1.x.x').replace(/^([0-9a-f]+:[0-9a-f]+):.*$/i, '$1:…') : '—');

// Auditoria: o que aconteceu com cada pedido (linha do tempo gravada pelo banco) e as tentativas barradas pelos limites.
export default async function Auditoria({ params }: { params: Promise<{ painel: string }> }) {
  const { supabase, b } = await exigirDev((await params).painel, true);
  const [{ data: eventos }, { data: barradas }, { data: painel }] = await Promise.all([
    supabase.from('order_events').select('id, type, data, created_at, orders(id, order_number)').order('created_at', { ascending: false }).limit(80),
    supabase.from('access_attempts').select('id, action, ip, device, user_id, created_at').eq('blocked', true).order('created_at', { ascending: false }).limit(50),
    supabase.from('admin_audit').select('id, created_at, user_id, event, route, ip, detail').order('created_at', { ascending: false }).limit(100),
  ]);

  return (
    <main>
      <header className="pg-cab wrap"><p className="script">painel</p><h1><em>Auditoria</em></h1></header>
      <div className="wrap conta-caixa">
        <nav className="conta-ancoras" aria-label="Seções"><a href="#painel">Painel</a><a href="#pedidos">Pedidos</a><a href="#seguranca">Limites</a></nav>

        <section id="painel" aria-labelledby="t-painel">
          <h2 className="conta-tit" id="t-painel">Acessos ao painel e 2FA (180 dias)</h2>
          {!painel?.length ? <p className="nota">Nada registrado ainda.</p> : (
            <ol className="aud-lista">
              {painel.map(e => (
                <li key={e.id}>
                  <time dateTime={e.created_at}>{quando(e.created_at)}</time>
                  <span>{PAINEL_EV[e.event] ?? e.event}{e.detail ? <small> · {Object.entries(e.detail as Record<string, unknown>).map(([k, v]) => `${k}: ${String(v)}`).join(', ')}</small> : null}</span>
                  <small>{e.route ?? '—'} · IP {ipCurto(e.ip)}{e.user_id ? ` · conta ${e.user_id.slice(0, 8)}` : ' · sem login'}</small>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section id="pedidos" aria-labelledby="t-ped">
          <h2 className="conta-tit" id="t-ped">Linha do tempo dos pedidos</h2>
          {!eventos?.length ? <p className="nota">Nada registrado ainda.</p> : (
            <ol className="aud-lista">
              {eventos.map(e => (
                <li key={e.id}>
                  <time dateTime={e.created_at}>{quando(e.created_at)}</time>
                  {e.orders ? <Link href={`${b}/pedidos/${e.orders.id}`}>#{e.orders.order_number}</Link> : <span>—</span>}
                  <span>{EVENTO[e.type] ?? e.type}{(e.data as { motivo?: string } | null)?.motivo && <small> · {String((e.data as { motivo: string }).motivo).replace(/_/g, ' ')}</small>}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section id="seguranca" aria-labelledby="t-seg">
          <h2 className="conta-tit" id="t-seg">Tentativas barradas (últimos 7 dias)</h2>
          <p className="nota">Excesso de tentativas bloqueia por 15 minutos. Muitas linhas do mesmo IP ou aparelho podem indicar ataque.</p>
          {!barradas?.length ? <p className="nota">Nenhuma tentativa barrada.</p> : (
            <ol className="aud-lista">
              {barradas.map(b => (
                <li key={b.id}>
                  <time dateTime={b.created_at}>{quando(b.created_at)}</time>
                  <span>{ACAO[b.action] ?? b.action}</span>
                  <small>IP {ipCurto(b.ip)}{b.device ? ` · aparelho ${b.device.slice(0, 8)}` : ''}{b.user_id ? ' · conta logada' : ''}</small>
                </li>
              ))}
            </ol>
          )}
        </section>

      </div>
    </main>
  );
}
