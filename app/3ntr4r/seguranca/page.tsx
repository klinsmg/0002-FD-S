import { redirect } from 'next/navigation';
import AtivarTotp from '@/components/AtivarTotp';
import { adminLogado, destinoMfa } from '@/lib/admin';
import { ENTRAR, PAINEL } from '@/lib/rotas';

export const metadata = { title: 'Ativar 2FA', robots: { index: false, follow: false } };

// Cadastro obrigatório do 2FA: sem ele, o painel não abre (nem Loja, nem Dev).
export default async function AtivarDoisFatores() {
  const { supabase, user, area } = await adminLogado();
  const { data: fatores } = await supabase.auth.mfa.listFactors();
  // 2FA já ativo: com a sessão em aal2 vai ao painel; sem o código ainda, vai pedir o código (não dá para trocar o fator sem provar o atual)
  if (fatores?.totp.some(t => t.status === 'verified')) redirect((await destinoMfa(supabase, area)) === PAINEL[area] ? PAINEL[area] : `${ENTRAR}/2fa`);

  return (
    <main>
      <header className="pg-cab wrap">
        <p className="script">painel</p>
        <h1>Ativar o <em>2FA</em></h1>
      </header>
      <div className="wrap conta-caixa">
        <ul className="canais">
          <li><b>E-mail</b><span>{user.email}</span></li>
          <li><b>Verificação em duas etapas</b><span>Não ativada</span></li>
        </ul>
        <p className="nota">O painel só abre depois de ativar o 2FA. Leia o QR Code com Google Authenticator, Authy ou similar e confirme com o código de 6 dígitos. Em seguida você recebe 10 códigos de recuperação.</p>
        <AtivarTotp />
      </div>
    </main>
  );
}
