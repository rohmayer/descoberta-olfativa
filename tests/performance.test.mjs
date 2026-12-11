/**
 * v1.4.6 — desempenho estimado (fixação, projeção e duração da projeção) nos cards.
 * Campo informativo: marca → relatos consolidados → 10ML (só projeção); nunca deduzido da concentração;
 * não altera afinidade, ranking, DNA nem seleção. Nenhuma rede é usada aqui (a 10ML é simulada).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { model, find, allRecords } from './helpers.mjs';
import {
  normalizePerformance, performanceTexts, projectionLevelFromLabel, projectionLevelFromScale, longevityBucket,
  mergePerformance, durationText, LONGEVITY_BUCKETS, NO_DATA, PERFORMANCE_NOTICE,
} from '../js/services/performance.js';
import { consolidate, MIN_REPORTS } from '../tools/lib/performance-consolidation.mjs';
import { parseDeclaredPerformance } from '../tools/lib/store-facts.mjs';
import { TenMlProvider, tenmlPerformance, baseName } from '../js/providers/tenml-provider.js';
import { CatalogService } from '../js/services/catalog-service.js';
import { computeProfile } from '../js/engine/olfactory-profile.js';
import { rankRecommendations } from '../js/engine/recommendation.js';

const RELATOS = JSON.parse(readFileSync(new URL('../data/source/performance/relatos.json', import.meta.url), 'utf8'));

test('faixas de fixação: as seis categorias de apresentação, limite inferior incluído', () => {
  assert.deepEqual(LONGEVITY_BUCKETS.map((b) => b.label), ['Até 4 horas', '4 a 6 horas', '6 a 8 horas', '8 a 10 horas', '10 a 12 horas', '12 horas ou mais']);
  assert.equal(longevityBucket(3.5).label, 'Até 4 horas');
  assert.equal(longevityBucket(4).label, '4 a 6 horas');
  assert.equal(longevityBucket(8).label, '8 a 10 horas');
  assert.equal(longevityBucket(12).label, '12 horas ou mais');
  assert.equal(longevityBucket(0), null);
  assert.equal(longevityBucket(NaN), null);
  assert.equal(PERFORMANCE_NOTICE, 'As estimativas de fixação e projeção são baseadas em informações disponíveis e relatos de utilização, podendo variar conforme a pele, o clima e a aplicação.');
});

test('sem dado: os três campos mostram "Sem dados suficientes"; concentração sozinha não gera estimativa', () => {
  assert.deepEqual(performanceTexts(null), { longevity: NO_DATA, projection: NO_DATA, projectionDuration: NO_DATA });
  assert.equal(normalizePerformance({ concentration: 'extrait' }), null);
  assert.equal(normalizePerformance({}), null);
  assert.equal(normalizePerformance({ longevity: { label: 'Alta' } }), null, 'rótulo sem horas não basta');
  assert.equal(normalizePerformance({ longevity: { min: 5, max: 7 } }), null, 'só faixas de apresentação são aceitas');
  assert.equal(normalizePerformance({ longevity: { scale: 4 } }), null, 'escala 1–5 não vira horas');
});

test('projeção em quatro níveis (Discreta, Moderada, Forte, Muito forte)', () => {
  assert.equal(projectionLevelFromLabel('Suave'), 'discreta');
  assert.equal(projectionLevelFromLabel('Moderada'), 'moderada');
  assert.equal(projectionLevelFromLabel('Alta'), 'forte');
  assert.equal(projectionLevelFromLabel('Muito alta'), 'muito-forte');
  assert.equal(projectionLevelFromLabel('Inesquecível'), null);
  assert.deepEqual([1, 2, 3, 4, 5].map(projectionLevelFromScale), ['discreta', 'discreta', 'moderada', 'forte', 'muito-forte']);
  assert.equal(projectionLevelFromScale(7), null);
});

test('textos do card: faixa, nível e duração; marca Adel "até 6h" → "4 a 6 horas"', () => {
  const marca = normalizePerformance({ longevity: { label: 'Moderada', hoursUpTo: 6 }, projection: { label: 'Suave' } }, 'marca');
  assert.deepEqual(performanceTexts(marca), { longevity: '4 a 6 horas', projection: 'Discreta', projectionDuration: NO_DATA });
  const rel = normalizePerformance({ longevity: { min: 8, max: 10 }, projection: { level: 'forte' }, projectionDuration: { min: 2, max: 3 } }, 'relatos');
  assert.deepEqual(performanceTexts(rel), { longevity: '8 a 10 horas', projection: 'Forte', projectionDuration: '2 a 3 horas' });
  assert.equal(durationText({ min: 1, max: 1 }), 'Cerca de 1 hora');
  assert.equal(performanceTexts(normalizePerformance({ longevity: { min: 12, max: null } })).longevity, '12 horas ou mais');
});

test('consolidação: mediana resiste a relato isolado; mínimo de relatos por campo; consistência interna', () => {
  // Um relato de 1–2 h entre vários de 8–10 h não derruba a faixa.
  const c = consolidate({ longevity: [[8, 10], [8, 10], [9, 9], [1, 2], [12, null]], projection: ['forte', 'forte', 'muito-forte', 'discreta'], projectionDuration: [[2, 3], [2, 4]] });
  assert.deepEqual(c.longevity, { min: 8, max: 10 });
  assert.deepEqual(c.projection, { level: 'forte' });
  assert.deepEqual(c.projectionDuration, { min: 2, max: 3.5 });
  assert.equal(c.reports.longevity, 5);
  assert.equal(c.consistency, 'media');
  // Um único relato não basta (campo fica sem dado).
  assert.equal(MIN_REPORTS, 2);
  const one = consolidate({ longevity: [[6, 8]], projection: ['forte'], projectionDuration: [[1, 2]] });
  assert.equal(one.longevity, null);
  assert.equal(one.projection, null);
  assert.equal(one.projectionDuration, null);
  // Relatos concordantes → consistência alta.
  assert.equal(consolidate({ longevity: [[6, 8], [6, 7], [7, 8]] }).consistency, 'alta');
  // Valores inválidos são recusados.
  assert.ok(consolidate({ longevity: [[9, 3]], projection: ['enorme'] }).errors.length === 2);
});

test('base de relatos: estrutura, fontes permitidas, sem textos autorais, ligada ao catálogo por id', () => {
  assert.equal(RELATOS.schemaVersion, 1);
  assert.ok(RELATOS.entries.length >= 150, `esperado ≥ 150 perfumes pesquisados, veio ${RELATOS.entries.length}`);
  const byId = new Map(allRecords().map((r) => [r.id, r]));
  for (const e of RELATOS.entries) {
    const r = byId.get(e.id);
    assert.ok(r, `${e.id} existe no catálogo`);
    assert.equal(e.brand, r.brand, e.id);
    assert.equal(e.name, r.name, e.id);
    assert.ok(e.sources.length >= 1 && e.sources.every((s) => !/fragrantica|parfumo/i.test(s.url)), `${e.id}: sem Fragrantica/Parfumo`);
    assert.match(e.researchedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(['relatos-de-busca', 'fontes-conferidas'].includes(e.verification));
    assert.ok(e.consolidated && 'consistency' in e.consolidated && e.consolidated.reports, `${e.id}: resumo consolidado`);
    assert.ok(!e.note || e.note.length <= 160, `${e.id}: observação curta, sem texto de avaliação`);
    for (const k of Object.keys(e)) assert.ok(['id', 'brand', 'name', 'concentration', 'longevity', 'projection', 'projectionDuration', 'sources', 'researchedAt', 'verification', 'note', 'consolidated'].includes(k), `${e.id}: campo inesperado ${k}`);
  }
});

test('importador: recusa Fragrantica/Parfumo e id inexistente; grava só números e níveis', () => {
  const dir = mkdtempSync(join(tmpdir(), 'perf-'));
  const log = join(dir, 'lote-2026-01-02.txt');
  const out = join(dir, 'relatos.json');
  writeFileSync(log, [
    '# comentário',
    'sc-dior-sauvage-eau-de-toilette|L:6-8,8-10,7|P:forte,forte|S:https://example.com/a,https://example.org/b|N:teste',
    'sc-dior-sauvage-xyz|L:6-8,8-10|S:https://example.com/a',
    'sc-dior-jadore|L:6-8,8-10|S:https://www.fragrantica.com.br/perfume/x',
    'sc-dior-jadore|L:6-8,8-10|S:https://www.parfumo.com/x',
  ].join('\n'));
  let failed = false;
  try { execFileSync('node', ['tools/performance-import.mjs', log, `--out=${out}`], { stdio: 'pipe' }); } catch { failed = true; }
  assert.ok(failed, 'problemas fazem o importador sair com erro');
  const base = JSON.parse(readFileSync(out, 'utf8'));
  assert.deepEqual(base.entries.map((e) => e.id), ['sc-dior-sauvage-eau-de-toilette']);
  const e = base.entries[0];
  assert.equal(e.researchedAt, '2026-01-02');
  assert.deepEqual(e.consolidated.longevity, { min: 6, max: 8 });
  assert.equal(e.consolidated.projection, 'forte');
  assert.ok(existsSync(out));
});

test('catálogo: marca (Adel) e relatos consolidados aplicados, com origem por campo', () => {
  const withPerf = allRecords().filter((r) => r.performance);
  assert.ok(withPerf.length >= 250, `esperado ≥ 250 registros com desempenho, veio ${withPerf.length}`);
  const valid = new Set(['marca', 'relatos']);
  for (const r of withPerf) {
    const p = normalizePerformance(r.performance);
    assert.ok(p, r.id);
    for (const [k, src] of Object.entries(r.performance.sources)) {
      assert.ok(valid.has(src), `${r.id}: origem ${src}`);
      assert.ok(r.performance[k], `${r.id}: ${k}`);
      if (src === 'marca') assert.equal(r.provenance.fieldReview.performance.status, 'fato-verificado', r.id);
    }
  }
  // A marca tem prioridade: nenhum registro Adel recebe relatos por cima do declarado.
  assert.ok(withPerf.filter((r) => r.brand === 'Adel Perfumes').every((r) => r.performance.sources.longevity === 'marca'));
  // Contratipo não herda o desempenho do original: só entra o que foi pesquisado para o próprio id.
  const researched = new Set(RELATOS.entries.map((e) => e.id));
  for (const r of withPerf) if (Object.values(r.performance.sources).includes('relatos')) assert.ok(researched.has(r.id), r.id);
  const sauvage = withPerf.find((r) => r.id === 'sc-dior-sauvage-eau-de-toilette');
  assert.ok(sauvage?.performance.longevity && sauvage.performance.sources.longevity === 'relatos');
});

test('mergePerformance: primeira fonte com o campo vence, origem por campo preservada', () => {
  const m = mergePerformance(
    normalizePerformance({ longevity: { hoursUpTo: 8 } }, 'marca'),
    normalizePerformance({ longevity: { min: 10, max: 12 }, projection: { level: 'forte' } }, 'relatos'),
  );
  assert.deepEqual(m.longevity, { min: 6, max: 8 });
  assert.deepEqual(m.sources, { longevity: 'marca', projection: 'relatos' });
  assert.deepEqual(normalizePerformance(m).sources, m.sources, 'normalizar mantém a origem gravada');
});

test('desempenho declarado pela marca: leitura do bloco "Desempenho" da página oficial (Adel)', () => {
  const lines = ['Desempenho', 'Termômetro de fixação', 'Extrema', '· até 12h', 'Muito alta', '· até 10h', 'Alta', '· até 8h',
    '◀', 'Moderada', '· até 6h', 'Leve', '· até 4h', 'Fixação na medida certa: presente sem ser invasivo.', 'Projeção', 'Suave', 'Estimativa média na pele.'];
  assert.deepEqual(parseDeclaredPerformance(lines), { longevity: { label: 'Moderada', hoursUpTo: 6 }, projection: { label: 'Suave' } });
  assert.equal(parseDeclaredPerformance(['Termômetro de fixação', 'Extrema', '· até 12h', 'Alta', '· até 8h']), null);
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
  assert.deepEqual(edt.projection, { level: 'muito-forte' });
  const edp = await p.performanceFor({ id: 'y', name: 'Sauvage', brand: 'Dior', concentration: 'eau-de-parfum' });
  assert.deepEqual(edp.projection, { level: 'forte' });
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
  const own = { id: '10ml:x', name: 'X', brand: 'Y', source: { provider: '10ml' }, performance: tenmlPerformance({ projection: 2 }) };
  const before = p.calls.length;
  assert.equal((await p.performanceFor(own)).projection.level, 'discreta');
  assert.equal(p.calls.length, before);
});

test('10ML: perfil detalhado leva o desempenho ao registro normalizado', () => {
  const p = new TenMlProvider({ enabled: true });
  p.setContext({ taxonomy: { character: {} }, model });
  const r = p.normalizeRecord({ ...SAUVAGE_EDT, gender: 'men', family: 'Aromatic fougere', pyramid: { top: ['bergamot'], heart: ['lavender'], base: ['ambroxan'] } }, null);
  // Só a projeção: a escala de longevidade 1–5 da 10ML não define horas e não vira faixa.
  assert.deepEqual(r.performance, { longevity: null, projection: { level: 'muito-forte' }, projectionDuration: null, source: '10ml', sources: { projection: '10ml' } });
  const semPerfil = p.normalizeRecord({ id: 'a-b', name: 'A', house: 'B', gender: 'men', family: 'Woody' }, null);
  assert.equal(semPerfil.performance, undefined);
});

test('serviço: catálogo primeiro; 10ML só completa a PROJEÇÃO ausente; 10ML fora do ar → dado do catálogo', async () => {
  const p = fakeTenml(routes);
  const svc = new CatalogService({ providers: { local: null, remote: [p], links: [] }, config: {} });
  const adel = allRecords().find((r) => r.brand === 'Adel Perfumes' && r.performance?.projection);
  const known = await svc.performanceFor(adel);
  assert.equal(known.sources.projection, 'marca');
  assert.equal(p.calls.length, 0, 'registro com projeção conhecida não consulta a 10ML');
  assert.equal(svc.needsPerformanceLookup(adel), false);
  // Sem nada no catálogo: a 10ML traz só a projeção; fixação continua sem dado (escala 1–5 não vira horas).
  const viaTenml = await svc.performanceFor({ id: 'q', name: 'Sauvage', brand: 'Dior', concentration: 'eau-de-toilette' });
  assert.deepEqual(viaTenml.projection, { level: 'muito-forte' });
  assert.equal(viaTenml.sources.projection, '10ml');
  assert.equal(viaTenml.longevity, null);
  // Fixação dos relatos + projeção da 10ML.
  const mixed = await svc.performanceFor({ id: 'm', name: 'Sauvage', brand: 'Dior', concentration: 'eau-de-toilette', performance: { longevity: { min: 8, max: 10 }, sources: { longevity: 'relatos' } } });
  assert.deepEqual(mixed.sources, { longevity: 'relatos', projection: '10ml' });
  assert.deepEqual(performanceTexts(mixed), { longevity: '8 a 10 horas', projection: 'Muito forte', projectionDuration: NO_DATA });
  p.enabled = false;
  const off = new CatalogService({ providers: { local: null, remote: [p], links: [] }, config: {} });
  assert.equal(off.canLookupPerformance(), false);
  assert.equal(await off.performanceFor({ id: 'r', name: 'Sauvage', brand: 'Dior', concentration: 'eau-de-toilette' }), null);
});
