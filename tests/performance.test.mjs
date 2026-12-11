/**
 * v1.4.5 — desempenho estimado (fixação, projeção e duração da projeção) nos cards.
 * Campo informativo: só o declarado por fonte; nunca deduzido da concentração; não altera afinidade nem seleção.
 * Nenhuma rede é usada aqui (a 10ML é simulada).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { model, find, allRecords } from './helpers.mjs';
import { normalizePerformance, performanceTexts, projectionLevelFromLabel, projectionLevelFromScale, NO_DATA } from '../js/services/performance.js';
import { parseDeclaredPerformance } from '../tools/lib/store-facts.mjs';
import { TenMlProvider, tenmlPerformance, baseName } from '../js/providers/tenml-provider.js';
import { CatalogService } from '../js/services/catalog-service.js';
import { computeProfile } from '../js/engine/olfactory-profile.js';
import { rankRecommendations } from '../js/engine/recommendation.js';

test('desempenho: sem dado da fonte, os três campos mostram "Sem dados suficientes"', () => {
  assert.deepEqual(performanceTexts(null), { longevity: NO_DATA, projection: NO_DATA, projectionDuration: NO_DATA });
  // A concentração sozinha não gera estimativa: um registro só com concentração não tem desempenho.
  assert.equal(normalizePerformance({ concentration: 'extrait' }), null);
  assert.equal(normalizePerformance({}), null);
  assert.equal(normalizePerformance({ longevity: { label: 'Alta' } }), null, 'rótulo sem horas nem escala não basta');
});

test('desempenho: projeção em quatro níveis (discreta, moderada, forte, muito forte)', () => {
  assert.equal(projectionLevelFromLabel('Suave'), 'discreta');
  assert.equal(projectionLevelFromLabel('Moderada'), 'moderada');
  assert.equal(projectionLevelFromLabel('Alta'), 'forte');
  assert.equal(projectionLevelFromLabel('Muito alta'), 'muito-forte');
  assert.equal(projectionLevelFromLabel('Inesquecível'), null, 'rótulo desconhecido não é convertido');
  assert.deepEqual([1, 2, 3, 4, 5].map(projectionLevelFromScale), ['discreta', 'discreta', 'moderada', 'forte', 'muito-forte']);
  assert.equal(projectionLevelFromScale(0), null);
  assert.equal(projectionLevelFromScale(7), null);
});

test('desempenho: textos do card (horas declaradas pela marca; escala 1–5 sem converter em horas)', () => {
  const marca = normalizePerformance({ longevity: { label: 'Alta', hoursUpTo: 8 }, projection: { label: 'Moderada', level: 'moderada' } }, 'marca');
  assert.deepEqual(performanceTexts(marca), { longevity: 'Até 8 h · alta', projection: 'Moderada', projectionDuration: NO_DATA });
  const tenml = tenmlPerformance({ longevity: 4, projection: 5 });
  assert.equal(tenml.source, '10ml');
  const t = performanceTexts(tenml);
  assert.equal(t.longevity, 'Longa (4 de 5) · horas não informadas pela fonte');
  assert.equal(t.projection, 'Muito forte (5 de 5)');
  assert.equal(t.projectionDuration, NO_DATA, 'nenhuma fonte informa a duração da projeção: não é inventada');
  assert.equal(tenmlPerformance({}), null);
  assert.equal(tenmlPerformance({ longevity: 3.5 }), null, 'valor fora da escala inteira não é arredondado');
});

test('desempenho declarado pela marca: leitura do bloco "Desempenho" da página oficial (Adel)', () => {
  const lines = ['Desempenho', 'Termômetro de fixação', 'Extrema', '· até 12h', 'Muito alta', '· até 10h', 'Alta', '· até 8h',
    '◀', 'Moderada', '· até 6h', 'Leve', '· até 4h', 'Fixação na medida certa: presente sem ser invasivo.', 'Projeção', 'Suave', 'Estimativa média na pele.'];
  assert.deepEqual(parseDeclaredPerformance(lines), { longevity: { label: 'Moderada', hoursUpTo: 6 }, projection: { label: 'Suave' } });
  assert.deepEqual(parseDeclaredPerformance(['Termômetro de fixação', '◀ Alta · até 8h']), { longevity: { label: 'Alta', hoursUpTo: 8 } });
  // Sem marcação explícita do nível, nada é deduzido.
  assert.equal(parseDeclaredPerformance(['Termômetro de fixação', 'Extrema', '· até 12h', 'Alta', '· até 8h']), null);
  assert.equal(parseDeclaredPerformance(['Notas de topo', 'Bergamota']), null);
});

test('catálogo: só registros com desempenho declarado pela marca, com revisão de campo aprovada', () => {
  const withPerf = allRecords().filter((r) => r.performance);
  assert.ok(withPerf.length >= 100, `esperado ≥ 100 registros Adel, veio ${withPerf.length}`);
  for (const r of withPerf) {
    assert.equal(r.brand, 'Adel Perfumes', r.id);
    assert.equal(r.performance.source, 'marca');
    assert.equal(r.provenance.fieldReview.performance.status, 'fato-verificado');
    const p = normalizePerformance(r.performance, 'marca');
    assert.ok(p?.longevity?.hoursUpTo && p.projection, r.id);
  }
});

test('desempenho não altera afinidade, ranking nem seleção das recomendações', () => {
  const base = [
    { record: find('Sauvage', 'Dior'), rating: 'amo', relation: null },
    { record: allRecords().find((r) => r.brand === 'Adel Perfumes' && r.performance && !r.searchOnly), rating: 'gosto', relation: null },
  ];
  const strip = (r) => { const { performance, ...rest } = r; return rest; };
  const records = allRecords();
  const withPerf = rankRecommendations(computeProfile(base, {}, model), records, {}, model, base.map((e) => e.record));
  const without = rankRecommendations(computeProfile(base.map((e) => ({ ...e, record: strip(e.record) })), {}, model), records.map(strip), {}, model, base.map((e) => strip(e.record)));
  const view = (res) => res.items.map((i) => `${i.record.id}:${i.affinity}`);
  assert.ok(withPerf.items.length > 0);
  assert.deepEqual(view(withPerf), view(without));
});

/** 10ML simulada: respostas por caminho (sem rede). */
function fakeTenml(routes) {
  const p = new TenMlProvider({ enabled: true });
  p.calls = [];
  p.request = async (path, params = {}) => {
    p.calls.push(`${path}${params.house ? `?house=${params.house}` : ''}`);
    return routes[decodeURIComponent(path)] || { found: false };
  };
  return p;
}
const SAUVAGE_EDP = { id: 'dior-sauvage-edp', name: 'Sauvage Eau de Parfum', house: 'Dior', concentration: 'EDP', longevity: 4, projection: 4, other_versions: ['dior-sauvage-edt', 'dior-sauvage-elixir'] };
const SAUVAGE_EDT = { id: 'dior-sauvage-edt', name: 'Sauvage Eau de Toilette', house: 'Dior', concentration: 'EDT', longevity: 4, projection: 5, other_versions: ['dior-sauvage-edp'] };
const SAUVAGE_ELIXIR = { id: 'dior-sauvage-elixir', name: 'Sauvage Elixir', house: 'Dior', concentration: 'Elixir', longevity: 5, projection: 5 };
const routes = {
  '/perfumes/Sauvage': { found: true, exact: true, perfume: SAUVAGE_EDP },
  '/perfumes/dior-sauvage-edt': { found: true, perfume: SAUVAGE_EDT },
  '/perfumes/dior-sauvage-edp': { found: true, perfume: SAUVAGE_EDP },
  '/perfumes/dior-sauvage-elixir': { found: true, perfume: SAUVAGE_ELIXIR },
};

test('10ML: escolhe a versão com a MESMA concentração do registro (Sauvage EDT ≠ EDP)', async () => {
  assert.equal(baseName('Sauvage Eau de Toilette'), 'sauvage');
  assert.equal(baseName('Shalimar EDP'), 'shalimar');
  const p = fakeTenml(routes);
  const edt = await p.performanceFor({ id: 'x', name: 'Sauvage', brand: 'Dior', concentration: 'eau-de-toilette' });
  assert.deepEqual(edt.projection, { level: 'muito-forte', scale: 5 });
  const edp = await p.performanceFor({ id: 'y', name: 'Sauvage', brand: 'Dior', concentration: 'eau-de-parfum' });
  assert.deepEqual(edp.projection, { level: 'forte', scale: 4 });
  // Concentração sem versão correspondente na 10ML → sem dado (não usa a de outra concentração).
  assert.equal(await p.performanceFor({ id: 'z', name: 'Sauvage', brand: 'Dior', concentration: 'parfum' }), null);
  // Sem concentração no registro → sem dado (e sem consulta).
  const before = p.calls.length;
  assert.equal(await p.performanceFor({ id: 'w', name: 'Sauvage', brand: 'Dior', concentration: null }), null);
  assert.equal(p.calls.length, before);
});

test('10ML: outra casa, outro nome ou perfume fora do índice → sem dado', async () => {
  const p = fakeTenml(routes);
  assert.equal(await p.performanceFor({ id: 'a', name: 'Sauvage', brand: 'Natura', concentration: 'eau-de-toilette' }), null);
  assert.equal(await p.performanceFor({ id: 'b', name: 'Malbec', brand: 'O Boticário', concentration: 'deo-colonia' }), null);
  // O registro que já veio da 10ML usa o próprio perfil (sem nova consulta).
  const own = { id: '10ml:x', name: 'X', brand: 'Y', source: { provider: '10ml' }, performance: tenmlPerformance({ longevity: 2 }) };
  const before = p.calls.length;
  assert.equal((await p.performanceFor(own)).longevity.scale, 2);
  assert.equal(p.calls.length, before);
});

test('10ML: perfil detalhado leva o desempenho ao registro normalizado', () => {
  const p = new TenMlProvider({ enabled: true });
  p.setContext({ taxonomy: { character: {} }, model });
  const r = p.normalizeRecord({ ...SAUVAGE_EDT, gender: 'men', family: 'Aromatic fougere', pyramid: { top: ['bergamot'], heart: ['lavender'], base: ['ambroxan'] } }, null);
  assert.deepEqual(r.performance, { longevity: { scale: 4 }, projection: { level: 'muito-forte', scale: 5 }, projectionHours: null, source: '10ml' });
  const semPerfil = p.normalizeRecord({ id: 'a-b', name: 'A', house: 'B', gender: 'men', family: 'Woody' }, null);
  assert.equal(semPerfil.performance, undefined);
});

test('serviço: dado da própria fonte primeiro; 10ML indisponível → null (card: "Sem dados suficientes")', async () => {
  const p = fakeTenml(routes);
  const svc = new CatalogService({ providers: { local: null, remote: [p], links: [] }, config: {} });
  const adel = allRecords().find((r) => r.performance);
  const known = await svc.performanceFor(adel);
  assert.equal(known.source, 'marca');
  assert.equal(p.calls.length, 0, 'registro com desempenho declarado não consulta a 10ML');
  const viaTenml = await svc.performanceFor({ id: 'q', name: 'Sauvage', brand: 'Dior', concentration: 'eau-de-toilette' });
  assert.equal(viaTenml.source, '10ml');
  p.enabled = false;
  const off = new CatalogService({ providers: { local: null, remote: [p], links: [] }, config: {} });
  assert.equal(off.canLookupPerformance(), false);
  assert.equal(await off.performanceFor({ id: 'r', name: 'Sauvage', brand: 'Dior', concentration: 'eau-de-toilette' }), null);
});
