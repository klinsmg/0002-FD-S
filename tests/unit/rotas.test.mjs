// Rotas do painel e decisão da guarda (lib/rotas.ts). Roda com: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const R = await import('../../lib/rotas.ts');
const { PAINEL, ENTRAR, areaDe, areaDaRole, decidir, ehPainel } = R;
const raiz = new URL('../../', import.meta.url);

test('caminhos centralizados: proxy (matcher literal) e pasta de login batem com lib/rotas.ts', () => {
  const proxy = readFileSync(new URL('proxy.ts', raiz), 'utf8');
  for (const p of [PAINEL.loja, PAINEL.dev, ENTRAR]) assert.ok(proxy.includes(`'${p}/:path*'`), `proxy.ts sem ${p}`);
  assert.ok(!proxy.includes("'/admin"), 'proxy.ts ainda cita /admin');
  assert.ok(existsSync(new URL(`app${ENTRAR}/page.tsx`, raiz)), 'pasta do login não bate com ENTRAR');
  assert.ok(!existsSync(new URL('app/admin', raiz)), 'app/admin não pode existir (a rota antiga responde 404)');
});

test('segmento da URL -> área; role do banco -> área', () => {
  assert.equal(areaDe(PAINEL.loja.slice(1)), 'loja');
  assert.equal(areaDe(PAINEL.dev.slice(1)), 'dev');
  assert.equal(areaDe('admin'), null);
  assert.equal(areaDe('qualquer'), null);
  assert.equal(areaDaRole('admin'), 'loja');
  assert.equal(areaDaRole('dev'), 'dev');
  assert.equal(areaDaRole('customer'), null);
  assert.equal(areaDaRole(undefined), null);
  assert.ok(ehPainel(PAINEL.dev) && ehPainel(`${PAINEL.loja}/loja`) && ehPainel(`${ENTRAR}/2fa`));
  assert.ok(!ehPainel('/admin') && !ehPainel(`${PAINEL.loja}x`) && !ehPainel('/cardapio'));
});

const loja = { role: 'admin', modo: 'avancado', senha: true, aal: 'aal2' };
const dev = { role: 'dev', modo: 'avancado', senha: true, aal: 'aal2' };

test('guarda: deslogado, cliente e role de outra área recebem 404', () => {
  for (const area of ['loja', 'dev']) {
    assert.equal(decidir(area, null), 'negar', `deslogado em ${area}`);
    assert.equal(decidir(area, { role: 'customer', modo: 'avancado', senha: true, aal: 'aal2' }), 'negar', `cliente em ${area}`);
  }
  assert.equal(decidir('dev', loja), 'negar', 'Loja tentando a rota do Dev');
  assert.equal(decidir('loja', dev), 'negar', 'Dev tentando a rota da Loja');
  assert.equal(decidir('loja', loja), 'ok');
  assert.equal(decidir('dev', dev), 'ok');
});

test('guarda: Modo Cliente fecha o painel; voltar ao Avançado reabre', () => {
  assert.equal(decidir('loja', { ...loja, modo: 'cliente' }), 'negar');
  assert.equal(decidir('dev', { ...dev, modo: 'cliente' }), 'negar');
  assert.equal(decidir('dev', { ...dev, modo: 'avancado' }), 'ok');
});

test('guarda: login do Dev sem 2FA fica bloqueado; com 2FA (aal2) libera', () => {
  assert.equal(decidir('dev', { ...dev, aal: 'aal1' }), 'mfa', 'senha certa sozinha não abre');
  assert.equal(decidir('dev', { ...dev, senha: false }), 'ok', 'Dev: Google + 2FA (aal2) também entra');
  assert.equal(decidir('dev', { ...dev, senha: false, aal: 'aal1' }), 'mfa', 'Dev pelo Google sem o código: pede o 2FA');
  assert.equal(decidir('loja', { ...loja, senha: false }), 'entrar', 'Loja: sessão sem senha (Google) vai ao login');
  assert.equal(decidir('dev', dev), 'ok');
});

test('guarda: ação de risco sem confirmação 2FA é negada; com confirmação passa', () => {
  assert.equal(decidir('dev', dev, { exigido: true, tem: false }), 'stepup');
  assert.equal(decidir('dev', dev, { exigido: true, tem: true }), 'ok');
  assert.equal(decidir('dev', { ...dev, aal: 'aal1' }, { exigido: true, tem: true }), 'mfa', 'confirmação não substitui o 2FA do login');
});

test('guarda: role mudada no banco vale na hora (a decisão usa o perfil lido em cada requisição)', () => {
  assert.equal(decidir('loja', loja), 'ok');
  assert.equal(decidir('loja', { ...loja, role: 'customer' }), 'negar');
  assert.equal(decidir('dev', { ...loja, role: 'dev' }), 'ok');
});

test('funções: o Dev vê TODAS as da loja + as dele; só as de alto risco pedem 2FA; menu em grupos', () => {
  const { funcoes, GRUPOS } = R;
  const nomes = a => funcoes(a).map(f => f.t);
  for (const t of nomes('loja')) assert.ok(nomes('dev').includes(t), `Dev sem ${t}`);
  for (const t of ['Início', 'Auditoria', 'Segurança']) { assert.ok(nomes('dev').includes(t)); assert.ok(!nomes('loja').includes(t)); }
  assert.ok(funcoes('dev').every(f => f.h === PAINEL.dev || f.h.startsWith(PAINEL.dev + '/')), 'links do Dev na rota do Dev');
  assert.ok(funcoes('loja').every(f => f.h === PAINEL.loja || f.h.startsWith(PAINEL.loja + '/')), 'links da Loja na rota da Loja');
  assert.deepEqual(funcoes('dev').filter(f => f.risco).map(f => f.t), ['Auditoria', 'Segurança'], 'só alto risco pede 2FA');
  assert.ok(funcoes('loja').every(f => !f.risco && f.g !== 'Dev'), 'a Loja não tem nada do grupo Dev');
  for (const a of ['loja', 'dev']) {
    const g = funcoes(a).map(f => f.g).filter(Boolean);
    assert.ok(g.every(x => GRUPOS.includes(x)), 'grupo conhecido');
    assert.deepEqual(g, [...g].sort((x, y) => GRUPOS.indexOf(x) - GRUPOS.indexOf(y)), `${a}: cada grupo junto, na ordem do menu`);
  }
});
