export const metadata = { title: 'Painel', robots: { index: false, follow: false } };

// Login do painel (ENTRAR em lib/rotas.ts): login, 2FA, ativação do 2FA, recuperação, senha e sair. Abrem sem AAL2.
// O painel em si fica em app/[painel], cujas páginas chamam exigirLoja/exigirDev.
export default function AdminRaiz({ children }: { children: React.ReactNode }) {
  return children;
}
