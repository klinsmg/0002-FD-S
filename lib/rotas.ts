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
//   entrar -> login com senha (Loja com sessão aberta por Google/link; o Dev entra com Google OU senha, sempre + 2FA)
//   mfa    -> código 2FA (ou cadastro dele): senha certa sozinha não abre
//   stepup -> confirmação 2FA nova (ação de alto risco do Dev)
export type Decisao = 'ok' | 'negar' | 'entrar' | 'mfa' | 'stepup';
export type Sessao = { role?: string | null; modo?: string | null; senha: boolean; aal?: string | null } | null;
export function decidir(area: Area, s: Sessao, stepup?: { exigido: boolean; tem: boolean }): Decisao {
  if (!s || s.role !== ROLE_DA_AREA[area] || s.modo !== 'avancado') return 'negar';
  if (!s.senha && area === 'loja') return 'entrar';
  if (s.aal !== 'aal2') return 'mfa';
  if (stepup?.exigido && !stepup.tem) return 'stepup';
  return 'ok';
}

// Funções de cada área, em grupos (menu do painel, início do Dev e Configurações da conta). O Dev tem TODAS: as da loja
// abrem direto no Modo Dev; só as de alto risco (risco: true) pedem um código 2FA novo.
export const GRUPOS = ['Operação', 'Cardápio', 'Resultados', 'Ajustes', 'Dev'] as const;
export type Grupo = (typeof GRUPOS)[number] | '';
export type Funcao = { t: string; h: string; d: string; g: Grupo; risco?: boolean };
export function funcoes(area: Area): Funcao[] {
  const b = PAINEL[area];
  const loja: Funcao[] = [
    { g: 'Operação', t: 'Quadro', h: `${b}/loja`, d: 'Pedidos do dia ao vivo: aceitar, preparar, despachar e dar baixa.' },
    { g: 'Operação', t: 'Pedidos', h: `${b}/pedidos`, d: 'Todos os pedidos, com busca e detalhes.' },
    { g: 'Cardápio', t: 'Produtos', h: `${b}/produtos`, d: 'Preços, fotos e disponibilidade.' },
    { g: 'Cardápio', t: 'Categorias', h: `${b}/categorias`, d: 'Seções do cardápio e a ordem delas.' },
    { g: 'Resultados', t: 'Resumo', h: area === 'dev' ? `${b}/resumo` : b, d: 'Vendas do dia e do mês.' },
    { g: 'Resultados', t: 'Relatórios', h: `${b}/relatorios`, d: 'Vendas por dia e por mês, com exportação em CSV.' },
    { g: 'Ajustes', t: 'Configurações', h: `${b}/configuracoes`, d: 'Horários, entregadores, conta e senha.' },
  ];
  if (area === 'loja') return loja;
  return [
    { g: '', t: 'Início', h: b, d: 'Visão geral da área Dev.' },
    ...loja,
    { g: 'Dev', t: 'Auditoria', h: `${b}/auditoria`, d: 'Acessos ao painel, 2FA, trocas de modo e linha do tempo dos pedidos.', risco: true },
    { g: 'Dev', t: 'Segurança', h: `${b}/seguranca`, d: 'Códigos de recuperação e redefinição do 2FA.', risco: true },
  ];
}
