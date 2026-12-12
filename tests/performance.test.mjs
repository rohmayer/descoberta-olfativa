/**
 * v1.5.0 — a funcionalidade de fixação e projeção foi REMOVIDA da interface e do funcionamento.
 * Os dados já coletados ficam preservados em arquivos internos (data/source/performance/relatos.json e
 * campos dos registros de marca) e os módulos de consolidação continuam testados, mas nada disso chega
 * ao catálogo publicado, aos cards, ao serviço nem à 10ML. Nenhuma rede é usada aqui.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { allRecords } from './helpers.mjs';
import {
  normalizePerformance, performanceTexts, projectionLevelFromLabel, projectionLevelFromScale, longevityBucket,
  mergePerformance, durationText, LONGEVITY_BUCKETS, NO_DATA,
} from '../js/services/performance.js';
import { consolidate, MIN_REPORTS } from '../tools/lib/performance-consolidation.mjs';
import { parseDeclaredPerformance } from '../tools/lib/store-facts.mjs';
import * as tenml from '../js/providers/tenml-provider.js';
import { CatalogService } from '../js/services/catalog-service.js';

const RELATOS = JSON.parse(readFileSync(new URL('../data/source/performance/relatos.json', import.meta.url), 'utf8'));
const ROOT = new URL('../', import.meta.url);
const read = (rel) => readFileSync(new URL(rel, ROOT), 'utf8');

test('remoção: catálogo publicado sem o campo performance (dados internos preservados)', () => {
  assert.equal(allRecords().filter((r) => 'performance' in r).length, 0);
  for (const f of readdirSync(new URL('data/catalog/', ROOT)).filter((n) => /^(shard-.*|index)\.json$/.test(n))) {
    assert.ok(!read(`data/catalog/${f}`).includes('"performance"'), `data/catalog/${f}`);
  }
  assert.ok(!read('data/perfumes.json').includes('"performance"'));
  assert.ok(RELATOS.entries.length >= 150, 'base interna de relatos preservada');
});

test('remoção: nenhum módulo da aplicação usa desempenho; 10ML e serviço sem consulta de desempenho', () => {
  const files = ['js/app.js', ...['ui', 'services', 'providers', 'engine'].flatMap((d) =>
    readdirSync(new URL(`js/${d}/`, ROOT)).filter((n) => n.endsWith('.js')).map((n) => `js/${d}/${n}`))];
  for (const f of files) {
    if (f === 'js/services/performance.js') continue;
    const src = read(f);
    assert.ok(!/performance\.js|performanceFor|performanceTexts|PERFORMANCE_NOTICE|perf-notice|rec__fact--perf/.test(src), f);
    assert.ok(!/Fixação|Projeção|Sem dados suficientes/.test(src), `${f}: texto da funcionalidade removida`);
  }
  assert.ok(!('tenmlPerformance' in tenml) && !('baseName' in tenml));
  assert.equal(typeof tenml.TenMlProvider.prototype.performanceFor, 'undefined');
  assert.equal(typeof CatalogService.prototype.performanceFor, 'undefined');
  assert.ok(!read('sw.js').includes('performance.js'), 'service worker não guarda o módulo');
  assert.ok(!/Fixação|Projeção|fixação|projeção/.test(read('index.html')));
});

test('remoção: coleta e importação de desempenho desativadas (só com --reativar)', () => {
  for (const tool of ['tools/performance-import.mjs', 'tools/collect-performance.mjs']) {
    const r = spawnSync('node', [tool], { encoding: 'utf8' });
    assert.equal(r.status, 2, tool);
    assert.match(r.stderr + r.stdout, /desativada/);
  }
});

test('Presença preferida continua no questionário (não faz parte da funcionalidade removida)', () => {
  const src = read('js/ui/labels.js');
  assert.ok(src.includes('Como você prefere que seu perfume seja percebido?'));
  for (const o of ['Discreta', 'Equilibrada', 'Marcante', 'Muito marcante', 'Depende da ocasião']) assert.ok(src.includes(o), o);
});

test('módulo interno — faixas de fixação: as seis categorias de apresentação, limite inferior incluído', () => {
  assert.deepEqual(LONGEVITY_BUCKETS.map((b) => b.label), ['Até 4 horas', '4 a 6 horas', '6 a 8 horas', '8 a 10 horas', '10 a 12 horas', '12 horas ou mais']);
  assert.equal(longevityBucket(3.5).label, 'Até 4 horas');
  assert.equal(longevityBucket(4).label, '4 a 6 horas');
  assert.equal(longevityBucket(8).label, '8 a 10 horas');
  assert.equal(longevityBucket(12).label, '12 horas ou mais');
  assert.equal(longevityBucket(0), null);
  assert.equal(longevityBucket(NaN), null);
});

test('módulo interno — sem dado: os três campos mostram "Sem dados suficientes"; concentração sozinha não gera estimativa', () => {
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

test('importador interno (só com --reativar): recusa Fragrantica/Parfumo e id inexistente; grava só números e níveis', () => {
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
  try { execFileSync('node', ['tools/performance-import.mjs', log, `--out=${out}`, '--reativar'], { stdio: 'pipe' }); } catch { failed = true; }
  assert.ok(failed, 'problemas fazem o importador sair com erro');
  const base = JSON.parse(readFileSync(out, 'utf8'));
  assert.deepEqual(base.entries.map((e) => e.id), ['sc-dior-sauvage-eau-de-toilette']);
  const e = base.entries[0];
  assert.equal(e.researchedAt, '2026-01-02');
  assert.deepEqual(e.consolidated.longevity, { min: 6, max: 8 });
  assert.equal(e.consolidated.projection, 'forte');
  assert.ok(existsSync(out));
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
