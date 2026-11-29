// Regras puras (lib/regras.ts). Node 24 roda TypeScript direto (remoção de tipos), sem build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proximos, podeIr, proximoCozinha, enderecoCurto, paraCentavos, doisDec, enderecoTexto } from '../../lib/regras.ts';

test('fluxo: Novo -> caixa confirma -> Em preparo -> Pronto, cancelar sempre que aberto', () => {
  assert.deepEqual(proximos('pending', 'pickup'), ['confirmed', 'cancelled'], 'o caixa confirma e manda para a cozinha');
  assert.ok(!podeIr('pending', 'preparing', 'pickup'), 'o quadro não pula a confirmação');
  assert.deepEqual(proximos('confirmed', 'delivery'), ['preparing', 'cancelled']);
  assert.deepEqual(proximos('preparing', 'delivery'), ['ready', 'cancelled']);
  assert.ok(!podeIr('pending', 'ready', 'pickup'), 'não pula etapa');
  assert.ok(!podeIr('preparing', 'pending', 'pickup'), 'não volta');
});

test('fluxo: retirada fecha com Retirado; entrega sai pelo despacho e o Entregue é baixa do entregador', () => {
  assert.deepEqual(proximos('ready', 'pickup'), ['delivered', 'cancelled']);
  assert.deepEqual(proximos('ready', 'delivery'), ['cancelled'], 'saída só pelo despacho (com entregador)');
  assert.deepEqual(proximos('out_for_delivery', 'delivery'), ['cancelled'], 'entregue só pela baixa do entregador');
  assert.ok(!podeIr('ready', 'out_for_delivery', 'delivery'));
  assert.ok(!podeIr('out_for_delivery', 'delivered', 'delivery'));
  assert.ok(!podeIr('ready', 'out_for_delivery', 'pickup'));
});

test('endereço curto do quadro: rua, número e bairro', () => {
  assert.equal(enderecoCurto({ street: 'Rua Balboa', number: '217', district: 'Jardim Cruzeiro', city: 'Itapevi' }), 'Rua Balboa, 217 – Jardim Cruzeiro');
  assert.equal(enderecoCurto({ street: 'Rua A' }), 'Rua A, s/n');
  assert.equal(enderecoCurto(null), '');
});

test('cozinha: só confirmado -> Em preparo -> Pronto', () => {
  assert.equal(proximoCozinha('confirmed'), 'preparing');
  assert.equal(proximoCozinha('preparing'), 'ready');
  for (const s of ['pending', 'ready', 'out_for_delivery', 'delivered', 'cancelled']) assert.equal(proximoCozinha(s), null, s);
});

test('fluxo: status finais não andam', () => {
  assert.deepEqual(proximos('delivered', 'pickup'), []);
  assert.deepEqual(proximos('cancelled', 'delivery'), []);
});

test('centavos: formatos brasileiros, vazio e inválido', () => {
  assert.equal(paraCentavos('12,50'), 1250);
  assert.equal(paraCentavos('1.234,50'), 123450);
  assert.equal(paraCentavos('R$ 8'), 800);
  assert.equal(paraCentavos('12.5'), 1250);
  assert.equal(paraCentavos(''), null);
  assert.equal(paraCentavos('abc'), undefined);
  assert.equal(paraCentavos('-1'), undefined);
  assert.equal(paraCentavos('10000,01', 1000000), undefined);
  assert.equal(doisDec(1250), '12,50');
  assert.equal(doisDec(null), '');
});

test('endereço em uma linha, tolerante a lixo', () => {
  assert.equal(enderecoTexto({ street: 'Rua A', number: '1', complement: 'ap 2', district: 'Centro', city: 'Itapevi', state: 'SP', reference: 'portão azul' }),
    'Rua A, 1 – ap 2 · Centro · Itapevi/SP · Ref.: portão azul');
  assert.equal(enderecoTexto(null), '');
  assert.equal(enderecoTexto('x'), '');
});

import { agruparHorarios } from '../../lib/regras.ts';
test('horários: junta dias seguidos iguais, como no site', () => {
  const h = (weekday, a, f, closed = false) => ({ weekday, opens_at: a, closes_at: f, closed });
  const atual = [h(0, '18:00:00', '01:00:00'), ...[1, 2, 3, 4, 5].map(d => h(d, '11:00:00', '01:00:00')), h(6, '18:00:00', '01:00:00')];
  assert.deepEqual(agruparHorarios(atual), [['Segunda a sexta', '11h às 01h'], ['Sábado e domingo', '18h às 01h']]);
  const comFolga = atual.map(x => x.weekday === 1 ? { ...x, closed: true } : x.weekday === 3 ? { ...x, opens_at: '11:30:00' } : x);
  assert.deepEqual(agruparHorarios(comFolga), [['Segunda', 'Fechado'], ['Terça', '11h às 01h'], ['Quarta', '11h30 às 01h'], ['Quinta e sexta', '11h às 01h'], ['Sábado e domingo', '18h às 01h']]);
  assert.deepEqual(agruparHorarios([]), []);
});

test('SEO: horário do banco vira OpeningHoursSpecification agrupado; fechado fica de fora', async () => {
  const { horariosSchema } = await import('../../lib/regras.ts');
  const h = (weekday, o, c, closed = false) => ({ weekday, opens_at: o, closes_at: c, closed });
  const r = horariosSchema([h(1, '11:00:00', '01:00:00'), h(2, '11:00:00', '01:00:00'), h(6, '18:00:00', '01:00:00'), h(0, '18:00:00', '01:00:00'), h(3, null, null, true)]);
  assert.deepEqual(r, [
    { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday'], opens: '11:00', closes: '01:00' },
    { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Saturday', 'Sunday'], opens: '18:00', closes: '01:00' },
  ]);
});

test('Dev só com o e-mail em ADMIN_DEV_EMAILS (fechado sem a variável)', async () => {
  const { ehDev } = await import('../../lib/regras.ts');
  assert.equal(ehDev('dev@x.com', ' Dev@X.com , outro@y.com'), true);
  assert.equal(ehDev(' DEV@x.com ', 'dev@x.com'), true);
  assert.equal(ehDev('dono@loja.com', 'dev@x.com'), false);
  assert.equal(ehDev(null, 'dev@x.com'), false);
  assert.equal(ehDev('qualquer@a.com', ''), false);
  assert.equal(ehDev('qualquer@a.com', ' , '), false);
});
