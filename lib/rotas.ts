// Caminhos do painel: o ÚNICO lugar com esses nomes no código. Exceções obrigatórias, conferidas por tests/unit/rotas.test.mjs:
//   proxy.ts (o Next exige matcher literal) e a pasta app/3ntr4r (nome da pasta = rota de login).
// O nome só dificulta achar a rota; a proteção de verdade é a guarda (lib/admin.ts) + o RLS do banco.
export const PAINEL = { loja: '/c113nt3', dev: '/br4t5v0' } as const;
export const ENTRAR = '/3ntr4r'; // login, 2FA, ativação do 2FA, senha e sair do painel
export type Area = keyof typeof PAINEL;

// segmento da URL ("c113nt3") -> área; qualquer outro -> null (404)
export const areaDe = (seg: string): Area | null => ('/' + seg === PAINEL.loja ? 'loja' : '/' + seg === PAINEL.dev ? 'dev' : null);
// role do banco -> área do painel ('admin' = Admin Loja; 'dev' = Admin Dev)
export const areaDaRole = (role?: string | null): Area | null => (role === 'admin' ? 'loja' : role === 'dev' ? 'dev' : null);
export const ROLE_DA_AREA: Record<Area, string> = { loja: 'admin', dev: 'dev' };
export const ehPainel = (p: string) => [PAINEL.loja, PAINEL.dev, ENTRAR].some(r => p === r || p.startsWith(r + '/'));

// Decisão da guarda do painel (pura, testada em tests/unit/rotas.test.mjs). s = sessão + perfil lidos do BANCO.
//   negar  -> 404 genérico (deslogado, cliente, role de outra área, Modo Cliente)
//   entrar -> login com senha (sessão aberta por Google/link)
//   mfa    -> código 2FA (ou cadastro dele): senha certa sozinha não abre
//   stepup -> confirmação 2FA nova (Dev na loja / ação de risco)
export type Decisao = 'ok' | 'negar' | 'entrar' | 'mfa' | 'stepup';
export type Sessao = { role?: string | null; modo?: string | null; senha: boolean; aal?: string | null } | null;
export function decidir(area: Area, s: Sessao, stepup?: { exigido: boolean; tem: boolean }): Decisao {
  if (!s || s.role !== ROLE_DA_AREA[area] || s.modo !== 'avancado') return 'negar';
  if (!s.senha) return 'entrar';
  if (s.aal !== 'aal2') return 'mfa';
  if (stepup?.exigido && !stepup.tem) return 'stepup';
  return 'ok';
}
