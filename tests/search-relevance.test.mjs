/**
 * v1.4: relevância textual da pesquisa, igual para a base local e para fontes externas.
 * Testes negativos com as respostas reais que a Scento API devolveu em 09/12/2026.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localProvider } from './helpers.mjs';
import { relevanceScore, parseQuery } from '../js/services/relevance.js';
import { CatalogService } from '../js/services/catalog-service.js';
import { ManualProvider } from '../js/providers/manual-provider.js';
import { APP_CONFIG } from '../js/config.js';

const local = localProvider();
await local.init();

// Respostas aproximadas observadas na Scento API para cada consulta (marca, nome).
const API_REPLIES = {
  'amouage outlands': [['Amouage', 'Reflection Man'], ['Amouage', 'Dia Woman'], ['Amouage', 'Guidance'], ['Amouage', 'Decision']],
  'egeo bomb black': [['Yves Saint Laurent', 'Black Opium'], ['Tom Ford', 'Black Orchid'], ['Montale', 'Black Aoud'], ['Lattafa', 'Fakhar Black']],
  'queen of arabia': [['Creed', 'Queen of Silk'], ['Frédéric Malle', 'Portrait of a Lady'], ['Byredo', "Rose of No Man's Land"], ['Narciso Rodriguez', 'all of me']],
  'king of arabia': [['Frédéric Malle', 'Portrait of a Lady'], ['Byredo', "Rose of No Man's Land"]],
  'bleu de chanel edp': [['Parfums de Marly', 'Layton'], ['Parfums de Marly', 'Delina'], ['Yves Saint Laurent', "La Nuit de L'Homme"]],
};

class FakeRemote {
  constructor() { this.id = 'fake'; this.label = 'Fonte externa de teste'; this.enabled = true; }
  isAvailable() { return true; }
  async search(q) {
    const list = API_REPLIES[q] || [];
    return { items: list.map(([brand, name]) => ({ id: `fake:${name}`, brand, name, provider: 'fake', remote: true })), total: list.length };
  }
}

const service = new CatalogService({ providers: { local, manual: new ManualProvider(), remote: [new FakeRemote()], links: [] }, config: APP_CONFIG });

test('pesquisa: resultados só da mesma marca ou com palavra genérica em comum são descartados (todas as fontes)', async () => {
  for (const q of Object.keys(API_REPLIES)) {
    const r = await service.search(q);
    const ext = r.items.filter((x) => x.remote);
    assert.deepEqual(ext.map((x) => x.name), [], `${q}: externos irrelevantes ${ext.map((x) => x.name).join(', ')}`);
  }
  const outlands = await service.search('amouage outlands');
  assert.ok(!outlands.items.some((x) => x.name === 'Reflection Man'));
  const egeo = await service.search('egeo bomb black');
  assert.ok(!egeo.items.some((x) => /Black Opium|Black Orchid|Black Aoud/.test(x.name)));
  const queen = await service.search('queen of arabia');
  assert.ok(!queen.items.some((x) => /Queen of Silk|Portrait of a Lady/.test(x.name)));
});

test('pesquisa: perfumes ausentes em todas as fontes resultam em "não encontrado"', async () => {
  for (const q of ['vulcan', 'voux turquoise', 'effervescent', 'rayhaan terra']) {
    const r = await service.search(q);
    const wrong = r.items.filter((x) => relevanceScore(q, x) === 0);
    assert.deepEqual(wrong.map((x) => x.name), [], q);
  }
});

test('relevância: marca + nome exige o nome; a marca sozinha lista a casa', () => {
  assert.equal(relevanceScore('amouage outlands', { brand: 'Amouage', name: 'Reflection Man' }), 0);
  assert.ok(relevanceScore('amouage outlands', { brand: 'Amouage', name: 'Outlands' }) > 1);
  assert.ok(relevanceScore('amouage', { brand: 'Amouage', name: 'Reflection Man' }) > 0);
  assert.equal(relevanceScore('egeo bomb black', { brand: 'Yves Saint Laurent', name: 'Black Opium' }), 0);
  assert.equal(relevanceScore('queen of arabia', { brand: 'Creed', name: 'Queen of Silk' }), 0);
  assert.ok(relevanceScore('queen of arabia', { brand: 'Lattafa', name: 'Queen of Arabia' }) > 1);
});

test('relevância: concentração ordena sem excluir; pequenos erros de digitação são aceitos', () => {
  const q = parseQuery('bleu de chanel edp');
  assert.equal(q.concentration, 'eau-de-parfum');
  assert.deepEqual(q.hard, ['bleu', 'chanel']);
  const edp = relevanceScore(q, { brand: 'Chanel', name: 'Bleu de Chanel', concentration: 'eau-de-parfum' });
  const edt = relevanceScore(q, { brand: 'Chanel', name: 'Bleu de Chanel', concentration: 'eau-de-toilette' });
  assert.ok(edp > edt && edt > 0);
  assert.ok(relevanceScore('savuage', { brand: 'Dior', name: 'Sauvage' }) > 0);
  assert.equal(relevanceScore('le parfum', { brand: 'X', name: 'Le Parfum' }) > 0, true);
});

test('pesquisa local: prioridade para o nome exato, depois versões e flankers', async () => {
  const first = async (q) => (await local.search(q, { limit: 3 })).items[0];
  assert.equal((await first('sauvage edp')).name, 'Sauvage Eau de Parfum');
  assert.equal((await first('savuage')).name, 'Sauvage');
  assert.equal((await first('ysl libre')).name, 'Libre');
  assert.equal((await first('9pm')).name, '9 PM');
  assert.equal((await first('khamrah')).name, 'Khamrah');
  const outl = await local.search('amouage outlands');
  assert.equal(outl.items.filter((x) => x.name !== 'Outlands').length, 0);
  assert.ok((await local.search('amouage', { limit: 50 })).total >= 30, 'marca sozinha lista a casa');
});

test('relevância: "for men"/"for women" só reordenam; "for" continua obrigatório nos demais nomes', async () => {
  assert.ok(relevanceScore('burberry touch for men', { brand: 'Burberry', name: 'Touch' }) > 0);
  assert.ok(relevanceScore('eternity for men', { brand: 'Calvin Klein', name: 'Eternity for Men' }) > relevanceScore('eternity for men', { brand: 'Calvin Klein', name: 'Eternity' }));
  assert.equal(relevanceScore('oud for glory', { brand: 'Lattafa', name: 'Badee Al Oud Honor & Glory' }), 0);
  assert.equal(relevanceScore('reflection man', { brand: 'Amouage', name: 'Reflection Woman' }), 0, '"man" faz parte do nome');
  assert.equal((await local.search('burberry touch for men', { limit: 3 })).items[0]?.name, 'Touch');
});
