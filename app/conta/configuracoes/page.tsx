import Link from 'next/link';
import { redirect } from 'next/navigation';
import { usuarioAtual } from '@/lib/supabase/server';
import { ERROS, LIMITE_ENDERECOS, cep } from '@/lib/conta';
import CamposEndereco from '@/components/CamposEndereco';
import { salvarPerfil, sair, trocarModo } from '../actions';
import { ENTRAR, funcoes } from '@/lib/rotas';
import { ehDev } from '@/lib/regras';
import { createAddress, deleteAddress, setDefaultAddress, updateAddress } from '../enderecos/actions';
import Confirmar from '@/components/Confirmar';
import BotaoEnviar from '@/components/BotaoEnviar';

export const metadata = { title: 'Configurações' };

// Tudo o que o cliente ajusta numa página só: perfil, endereços e segurança. Leitura aqui; gravação nas Server Actions.
export default async function Configuracoes({ searchParams }: { searchParams: Promise<{ erro?: string; editar?: string; secao?: string }> }) {
  const { erro, editar, secao } = await searchParams;
  const { supabase, user } = await usuarioAtual();
  if (!user) redirect('/login');

  // Filtra pelo dono: o RLS deixa o admin ler todos, e aqui é a área pessoal.
  const [{ data: perfil }, { data: lista }] = await Promise.all([
    supabase.from('profiles').select('full_name, phone, role, admin_mode').eq('id', user.id).maybeSingle(),
    supabase.from('addresses').select('*').eq('user_id', user.id).order('is_default', { ascending: false }).order('created_at'),
  ]);
  const atual = lista?.find(a => a.id === editar);
  const cheio = !atual && (lista?.length ?? 0) >= LIMITE_ENDERECOS; // editar continua liberado no limite
  const provedor = user.app_metadata?.provider === 'google' ? 'Google' : String(user.app_metadata?.provider ?? 'e-mail');
  // Modo Dev completo: role 'dev' no banco + e-mail em ADMIN_DEV_EMAILS + 2FA ativo. Faltando qualquer um, a seção nem aparece.
  const tem2fa = !!(await supabase.auth.mfa.listFactors()).data?.totp.some(t => t.status === 'verified');
  const dev = perfil?.role === 'dev' && ehDev(user.email) && tem2fa;
  const admin = perfil?.role === 'admin' || dev; // Loja e Dev veem o seletor de modo
  const avancado = perfil?.admin_mode !== 'cliente';
  const pedeCodigo = dev && !avancado; // Dev ligando o Modo Dev: código 2FA na hora
  const nomeModo = avancado ? (dev ? 'MODO DEV COMPLETO' : 'MODO AVANÇADO') : 'MODO CLIENTE';
  const msg = (s: string) => (secao === s && erro && ERROS[erro] ? <p className="nota" role="alert">{ERROS[erro]}</p> : null);

  return (
    <main>
      <header className="pg-cab wrap">
        <p className="script">sua conta</p>
        <h1><em>Configurações</em></h1>
      </header>
      <div className="wrap conta-caixa">
        <nav className="conta-ancoras" aria-label="Seções">
          <a href="#perfil">Perfil</a><a href="#enderecos">Endereços</a><a href="#seguranca">Segurança</a>{admin && <a href="#modo">Modo</a>}
        </nav>

        <section id="perfil" aria-labelledby="t-perfil">
          <h2 className="conta-tit" id="t-perfil">Perfil</h2>
          <form className="form" action={salvarPerfil}>
            <label htmlFor="p-nome">Nome</label>
            <input id="p-nome" name="full_name" autoComplete="name" maxLength={120} required defaultValue={perfil?.full_name ?? ''} />
            <label htmlFor="p-fone">Telefone</label>
            <input id="p-fone" name="phone" type="tel" autoComplete="tel" maxLength={20} defaultValue={perfil?.phone ?? ''} placeholder="(11) 90000-0000" />
            {msg('perfil')}
            <BotaoEnviar pendente="Salvando…">Salvar perfil</BotaoEnviar>
          </form>
        </section>

        <section id="enderecos" aria-labelledby="t-end">
          <h2 className="conta-tit" id="t-end">Endereços</h2>
          <p className="nota">Até {LIMITE_ENDERECOS} endereços ({lista?.length ?? 0} de {LIMITE_ENDERECOS} usados). O padrão é o que usamos primeiro nas entregas.</p>
          {lista?.length ? (
            <ul className="canais">
              {lista.map(a => (
                <li key={a.id}>
                  <b>{a.label}{a.is_default ? ' · padrão' : ''}</b>
                  <span>
                    {a.street}, {a.number}{a.complement ? ` – ${a.complement}` : ''} · {a.district} · {a.city}/{a.state} · {cep(a.zip_code)}
                    {a.reference ? ` (${a.reference})` : ''}
                  </span>
                  <span className="conta-acoes">
                    <Link href={`/conta/configuracoes?editar=${a.id}#enderecos`}>Editar</Link>
                    {!a.is_default && <form action={setDefaultAddress}><input type="hidden" name="id" value={a.id} /><button type="submit">Tornar padrão</button></form>}
                    <Confirmar action={deleteAddress} mensagem={`Remover o endereço ${a.street}, ${a.number}?`} detalhe={`"${a.label}" sai da sua lista de endereços.`} rotulo="Remover"><input type="hidden" name="id" value={a.id} /><button type="submit">Remover</button></Confirmar>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="nota">Nenhum endereço salvo ainda.</p>
          )}

          <h3 className="conta-sub">{atual ? 'Editar endereço' : 'Novo endereço'}</h3>
          {msg('enderecos')}
          {/* key: ao trocar de endereço o formulário recomeça com os valores certos */}
          <form className="form" action={atual ? updateAddress : createAddress} key={atual?.id ?? 'novo'}>
            {atual && <input type="hidden" name="id" value={atual.id} />}
            {cheio && <p className="nota" role="status">Você chegou ao limite de {LIMITE_ENDERECOS} endereços. Remova um para adicionar outro.</p>}
            {/* fieldset desabilitado: no limite, nenhum campo nem o botão de adicionar funcionam (o servidor e o banco também recusam) */}
            <fieldset className="form-grupo" disabled={cheio}>
              <CamposEndereco v={{
                label: atual?.label ?? 'Casa', zip_code: atual ? cep(atual.zip_code) : '', street: atual?.street ?? '', number: atual?.number ?? '',
                complement: atual?.complement ?? '', district: atual?.district ?? '', city: atual?.city ?? 'Itapevi', state: atual?.state ?? 'SP', reference: atual?.reference ?? '',
              }} />
              <label className="conta-check"><input type="checkbox" name="is_default" defaultChecked={atual?.is_default ?? !lista?.length} /> Usar como endereço padrão</label>
              <BotaoEnviar pendente="Salvando…">{atual ? 'Salvar alterações' : 'Adicionar endereço'}</BotaoEnviar>
            </fieldset>
            {atual && <Link className="nota" href="/conta/configuracoes#enderecos">Cancelar edição</Link>}
          </form>
        </section>

        <section id="seguranca" aria-labelledby="t-seg">
          <h2 className="conta-tit" id="t-seg">Segurança</h2>
          <ul className="canais">
            <li><b>Forma de entrada</b><span>{provedor}</span></li>
            <li><b>E-mail</b><span>{user.email}</span></li>
            <li><b>Verificação em duas etapas</b><span>{tem2fa ? 'Ativa (app autenticador)' : 'Não ativada'}</span></li>
          </ul>
          <p className="nota">Você entra com a sua conta {provedor}; a senha fica com eles e nunca passa por aqui.</p>
          <form action={sair}><button type="submit" className="btn btn-o">Sair da conta</button></form>
        </section>

        {admin && (
          <section id="modo" aria-labelledby="t-modo">
            <h2 className="conta-tit" id="t-modo">Modo de uso</h2>
            {msg('modo')}
            <form action={trocarModo} className="modo-troca">
              <input type="hidden" name="modo" value={avancado ? 'cliente' : 'avancado'} />
              <span className="modo-atual" aria-hidden="true">
                {avancado
                  ? <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z" /><path d="M9 12l2 2 4-4" /></svg>
                  : <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></svg>}
              </span>
              <span><b>{nomeModo}</b><br /><small className="nota">{avancado ? (dev ? 'Loja inteira e as ferramentas Dev. Só auditoria e segurança pedem um código 2FA novo.' : 'Ferramentas do painel liberadas conforme o seu perfil.') : 'Você vê o site como um cliente; o painel fica fechado.'}</small></span>
              {pedeCodigo && (
                <span className="modo-codigo">
                  <label htmlFor="m-cod">Código 2FA</label>
                  <input id="m-cod" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required placeholder="000000" />
                </span>
              )}
              <BotaoEnviar pendente={pedeCodigo ? 'Conferindo…' : 'Trocando…'}>{avancado ? 'Usar Modo Cliente' : pedeCodigo ? 'Confirmar e usar Modo Dev' : 'Usar Modo Avançado'}</BotaoEnviar>
            </form>
            {pedeCodigo && <p className="nota">Para ligar o Modo Dev completo, digite o código do seu app autenticador. Ao sair do painel, você volta ao Modo Cliente.</p>}
            {avancado && !dev && <p className="nota"><a href={ENTRAR}>Abrir o painel</a></p>}
            {avancado && dev && (
              <ul className="canais">
                {funcoes('dev').map(f => <li key={f.h}><b><Link href={f.h}>{f.t}</Link></b><span>{f.d}{f.risco ? ' Pede um código 2FA novo.' : ''}</span></li>)}
              </ul>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
