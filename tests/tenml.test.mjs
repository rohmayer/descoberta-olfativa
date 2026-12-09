/**
 * Adaptador 10ML Fragrance Index: normalização, crédito obrigatório e relevância.
 * Respostas reais gravadas em 09/12/2026 (tests/fixtures/10ml-*.json); nenhuma rede é usada aqui.
 * O teste ao vivo fica em tests/live/.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, localProvider } from './helpers.mjs';
import { TenMlProvider, TENML_CREDIT, tenmlFamily } from '../js/providers/tenml-provider.js';
import { createFeatureModel } from '../js/engine/features.js';
import { CatalogService } from '../js/services/catalog-service.js';
import { ManualProvider } from '../js/providers/manual-provider.js';
import { APP_CONFIG } from '../js/config.js';

const fixture = (f) => JSON.parse(readFileSync(join(ROOT, 'tests/fixtures', f), 'utf8'));
const local = localProvider();
await local.init();
const model = createFeatureModel(local.taxonomy);

function stubFetch(map) {
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    const hit = Object.entries(map).find(([k]) => String(url).includes(k));
    if (!hit) return new Response('{"total":0,"results":[]}', { status: 200, headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify(hit[1]), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  return calls;
}

test('10ML: termos verificados — crédito visível obrigatório e sem redistribuição', () => {
  assert.equal(TENML_CREDIT.text, 'Data: 10ML Fragrance Index');
  assert.equal(TENML_CREDIT.url, 'https://10ml.com/perfume-api');
  const p = new TenMlProvider();
  assert.equal(p.permissions.redistribution, false);
  assert.equal(APP_CONFIG.providers.tenml.enabled, true);
  assert.ok(!JSON.stringify(APP_CONFIG.providers.tenml).match(/key|token|secret/i), 'sem credenciais na configuração');
});

test('10ML: família editorial mapeada para a taxonomia sem inventar', () => {
  assert.equal(tenmlFamily('Spicy amber'), 'ambarada');
  assert.equal(tenmlFamily('Floral fruity'), 'frutada');
  assert.equal(tenmlFamily('Citrus aquatic'), 'aquatica-mineral');
  assert.equal(tenmlFamily('White floral'), 'floral-branca');
  assert.equal(tenmlFamily(''), null);
  assert.equal(tenmlFamily('Something unknown'), null);
});

test('10ML: registro detalhado com concentração, pirâmide, público, clima, ocasião e crédito', async () => {
  stubFetch({ '/perfumes/french-avenue-vulcan-feu': fixture('10ml-detail-vulcan-feu.json') });
  const p = new TenMlProvider();
  p.setContext({ taxonomy: local.taxonomy, model });
  const r = await p.getById('10ml:french-avenue-vulcan-feu');
  assert.equal(r.name, 'Vulcan Feu');
  assert.equal(r.brand, 'French Avenue');
  assert.equal(r.concentration, 'eau-de-parfum');
  assert.equal(r.family, 'ambarada');
  assert.equal(r.audience, 'unissex');
  assert.ok(r.notes.top.length && r.notes.heart.length && r.notes.base.length);
  assert.ok(r.climates.length && r.occasions.length && r.accords.length);
  assert.deepEqual(r.credit, TENML_CREDIT);
  assert.ok(!('price' in r));
  assert.equal(await p.getById('10ml:../../etc'), null, 'id inválido é recusado');
});

test('10ML: pesquisa passa pela mesma regra de relevância (Queen of Arabia ≠ Queen of Silk)', async () => {
  stubFetch({ 'q=queen': fixture('10ml-search-queen-of-arabia.json') });
  const p = new TenMlProvider();
  p.setContext({ taxonomy: local.taxonomy, model });
  const svc = new CatalogService({ providers: { local, manual: new ManualProvider(), remote: [p], links: [] }, config: APP_CONFIG });
  const res = await svc.search('queen of arabia');
  assert.deepEqual(res.items.map((x) => `${x.brand} | ${x.name}`), ['Lattafa | Queen of Arabia']);
  assert.ok(res.items[0].credit, 'resultado carrega o crédito da fonte');
});

test('10ML: "não coberto pelo índice" (HTTP 400) é ausência, não falha — a fonte não é suspensa', async () => {
  const body = '{"error":{"code":"invalid_request","message":"That is not covered by the 10ML Fragrance Index."},"total":0}';
  globalThis.fetch = async () => new Response(body, { status: 400, headers: { 'content-type': 'application/json' } });
  const p = new TenMlProvider({ ...APP_CONFIG.providers.tenml });
  p.setContext({ taxonomy: local.taxonomy, model });
  for (const q of ['bleu de chanel edp', 'chanel no 5', 'coco mademoiselle']) {
    const res = await p.search(q);
    assert.equal(res.items.length, 0);
  }
  assert.equal(p.failures, 0);
  assert.ok(p.isAvailable(), 'continua disponível depois de várias buscas não cobertas');
});
