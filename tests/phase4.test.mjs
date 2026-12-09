/**
 * Fase 4 (expansão do catálogo): base aberta Fragrance Hunter, enriquecimento Wikidata,
 * imagens do Open Beauty Facts, apelidos de busca e ferramenta de importação.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { ROOT, allRecords, localProvider, readJson } from './helpers.mjs';
import { cleanTitle, nameVariants, brandlessAlias } from '../tools/lib/fragrance-hunter.mjs';
import { validateImageEntry } from '../tools/lib/images.mjs';

const records = allRecords();
const provider = localProvider();
await provider.init();
const top = async (q, n = 5) => (await provider.search(q, { offset: 0, limit: n })).items;

test('Fragrance Hunter: limpeza de títulos de varejo', () => {
  const a = cleanTitle('Sauvage Eau de Parfum Spray 3.4 oz', 'Dior');
  assert.equal(a.name, 'Sauvage'); assert.equal(a.concentration, 'eau-de-parfum');
  const b = cleanTitle('Eternity Cologne for Men', 'Calvin Klein');
  assert.equal(b.gendered, 'Men');
  assert.ok(cleanTitle('Bubble Bath', 'Demeter').excluded);
  const c = cleanTitle('La Belle Le Parfum Intense', 'Jean Paul Gaultier');
  assert.match(c.name, /Le Parfum/);
  assert.ok(nameVariants('XJ 1861 Naxos', 'Xerjoff').includes('1861 naxos'));
  assert.equal(brandlessAlias('Armani Code', 'Giorgio Armani'), 'Code');
});

test('Fragrance Hunter: registros com licença, atribuição e status parcial', () => {
  const fh = records.filter((r) => r.source?.provider === 'fragrance-hunter');
  assert.ok(fh.length > 500, `esperava mais de 500 registros, veio ${fh.length}`);
  for (const r of fh) {
    assert.equal(r.source.license, 'CC BY 4.0');
    assert.match(r.source.attribution, /Fragrance Hunter/);
    assert.match(r.source.url, /^https:\/\//);
    assert.equal(r.provenance.type, 'base-aberta');
    assert.equal(r.provenance.status, 'parcial');
    assert.doesNotMatch(`${r.source.url} ${r.source.datasetUrl}`, /fragrantica|fimgs/i);
    assert.ok(!('price' in r));
  }
});

test('Fragrance Hunter não sobrepõe registros já verificados (mesma marca, nome e concentração)', () => {
  const key = (r) => `${r.brand}|${r.name}|${r.concentration || ''}`.toLowerCase();
  const seen = new Map();
  for (const r of records) {
    const k = key(r);
    if (seen.has(k) && r.source?.provider === 'fragrance-hunter') assert.fail(`duplicata FH: ${k}`);
    seen.set(k, r);
  }
});

test('Wikidata só preenche campos vazios e registra a origem do campo', () => {
  const wd = records.filter((r) => r.fieldSources);
  assert.ok(wd.length > 0);
  for (const r of wd) for (const [field, src] of Object.entries(r.fieldSources)) {
    assert.match(src, /^wikidata:Q\d+$/);
    assert.ok(['year', 'perfumers'].includes(field), field);
  }
  const report = readJson('data/catalog/build-report.json');
  assert.ok(report.wikidata.matched >= report.wikidata.year);
});

test('imagens do Open Beauty Facts: licença CC BY-SA, atribuição e arquivo local', () => {
  const images = readJson('data/source/images.json').entries;
  const obf = images.filter((i) => /openbeautyfacts/.test(i.sourceUrl));
  assert.ok(obf.length >= 10);
  for (const i of obf) {
    assert.deepEqual(validateImageEntry(i), [], i.name);
    assert.equal(i.license, 'CC BY-SA 3.0');
    assert.match(i.attribution, /Open Beauty Facts/);
    assert.ok(existsSync(join(ROOT, i.src)), i.src);
  }
});

test('busca: apelidos de marca e nomes compactos', async () => {
  const ysl = await top('ysl libre');
  assert.ok(ysl.some((r) => r.brand === 'Yves Saint Laurent' && /Libre/.test(r.name)));
  const n5 = await top('chanel n5');
  assert.ok(n5.some((r) => r.brand === 'Chanel' && /5/.test(r.name)));
  const pm = await top('9pm afnan');
  assert.ok(pm.some((r) => r.brand === 'Afnan' && /9\s?pm/i.test(r.name)));
});

test('auditoria de cobertura: amostra fixa e métricas registradas', () => {
  const sample = readJson('data/source/coverage-sample-br.json');
  const items = sample.items || sample;
  assert.equal(items.length, 100);
  const comp = readJson('data/source/coverage-sample-complementar.json').items;
  assert.equal(comp.length, 200, 'amostra complementar fixa');
  for (const seg of ['nacional', 'arabe', 'designer', 'nicho', 'recente', 'artesanal', 'popular', 'pouco-conhecido']) {
    assert.equal(comp.filter((i) => i[4] === seg).length, 25, `segmento ${seg} equilibrado`);
  }
  const audit = readJson('data/catalog/coverage-audit.json');
  assert.deepEqual(audit.summary.samples.map((s) => s.total), [100, 200]);
  for (const { rows } of audit.samples) {
    const missed = rows.filter((r) => r.local.inCatalog && !r.local.position).map((r) => r.query);
    assert.deepEqual(missed, [], 'perfume presente no catálogo e não encontrado pela busca');
  }
});

test('ferramenta de importação recusa linhas sem licença, url ou data e aceita as completas', () => {
  const dir = mkdtempSync(join(tmpdir(), 'imp-'));
  const bad = join(dir, 'ruim.csv');
  writeFileSync(bad, 'name,brand,license,url,verified_at\nX,Y,,,\n');
  assert.throws(() => execFileSync('node', ['tools/import-check.mjs', bad], { cwd: ROOT, stdio: 'pipe' }));
  const good = join(dir, 'bom.json');
  writeFileSync(good, JSON.stringify([{ name: 'X', brand: 'Y', license: 'Autorização', url: 'https://ex.com', verified_at: '2026-12-09', top_notes: 'Bergamot' }]));
  const out = execFileSync('node', ['tools/import-check.mjs', good], { cwd: ROOT }).toString();
  assert.match(out, /0 erros/);
});
