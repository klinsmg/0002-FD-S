import { notFound, redirect } from 'next/navigation';
import { roleEfetiva, temSenha } from '@/lib/admin';
import { usuarioAtual } from '@/lib/supabase/server';
import { ENTRAR, PAINEL, areaDaRole } from '@/lib/rotas';
import { entrar } from './actions';
import BotaoEnviar from '@/components/BotaoEnviar';

export const metadata = { title: 'Entrar', robots: { index: false, follow: false } };

// Login do painel: só e-mail e senha (de propósito, sem Google/Apple), depois o código 2FA.
// Cliente logado recebe 404 (a página não se revela); admin já em aal2 vai direto ao seu painel.
export default async function Entrar({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const { supabase, user } = await usuarioAtual();
  if (user) {
    const { data: perfil } = await supabase.from('profiles').select('role, admin_mode').eq('id', user.id).maybeSingle();
    const area = areaDaRole(roleEfetiva(perfil?.role, user.email));
    if (!area) notFound();
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    // Dev em Modo Cliente entra de novo (senha + 2FA) para ligar o Avançado
    const fechado = area === 'dev' && perfil?.admin_mode !== 'avancado';
    if (!fechado && data?.currentLevel === 'aal2' && (area === 'dev' || temSenha(data.currentAuthenticationMethods))) redirect(PAINEL[area]);
  }
  return (
    <main>
      <header className="pg-cab wrap">
        <p className="script">área restrita</p>
        <h1>Painel <em>MDogão</em></h1>
      </header>
      <div className="wrap conta-caixa">
        {erro && <p className="nota" role="alert">{erro === 'bloqueado' ? 'Muitas tentativas seguidas. Por segurança, espere 15 minutos e tente de novo.' : 'E-mail ou senha inválidos.'}</p>}
        <form className="form" action={entrar}>
          <label htmlFor="a-email">E-mail</label>
          <input id="a-email" name="email" type="email" autoComplete="username" required maxLength={254} />
          <label htmlFor="a-senha">Senha</label>
          <input id="a-senha" name="password" type="password" autoComplete="current-password" required maxLength={200} />
          <BotaoEnviar pendente="Entrando…">Continuar</BotaoEnviar>
        </form>
        <p className="nota"><a href={`${ENTRAR}/senha`}>Definir ou recuperar senha</a></p>
      </div>
    </main>
  );
}
