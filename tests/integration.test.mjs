/**
 * Testes de integração da Fase 2: buscas obrigatórias, nomes semelhantes, flankers, concentrações,
 * perfis por público, dados incompletos, funcionamento só com a base local e ausência de preços.
 * A Scento API ao vivo é testada em tests/live/ (npm run test:live).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, model, find, allRecords, localProvider, readJson } from './helpers.mjs';
import { computeProfile } from '../js/engine/olfactory-profile.js';
import { rankRecommendations } from '../js/engine/recommendation.js';
import { CatalogService } from '../js/services/catalog-service.js';
import { ManualProvider } from '../js/providers/manual-provider.js';
import { APP_CONFIG } from '../js/config.js';
import { normalize } from '../js/utils/text.js';

const provider = localProvider();
await provider.init();
const top = async (q, n = 5) => (await provider.search(q, { offset: 0, limit: n })).items;
const entry = (name, brand, rating) => ({ record: find(name, brand), rating });

// Presentes na base local (Scento Perfume Database 2026.10.29).
const PRESENT = [
  ['Dior Sauvage', 'Sauvage', 'Dior'],
  ['Hacivat', 'Hacivat', 'Nishane'],
  ['Khamrah', 'Khamrah', 'Lattafa'],
  ['Club de Nuit Intense Man', 'Club de Nuit Intense Man', 'Armaf'],
  ['Amber Oud Gold', 'Amber Oud Gold Edition', 'Al Haramain'],
  ['Red Tobacco', 'Red Tobacco', 'Mancera'],
];
// Ausentes da base local (sem fonte aberta/autorizada): a busca não pode inventar nem confundir.
const ABSENT = [
  ['Natura Kaiak', 'kaiak'], ['Natura Essencial', 'essencial'], ['Malbec', 'malbec'], ['Egeo Dolce', 'egeo dolce'],
  ['LAB 8 Effervescent', 'effervescent'], ['Bleu de Chanel EDP', 'bleu de chanel'], ['Bleu de Chanel Parfum', 'bleu de chanel'],
  ['Chanel Nº 5', 'chanel'], ['Coco Mademoiselle', 'coco mademoiselle'], ['Naxos', 'naxos'], ['Alexandria II', 'alexandria ii'],
  ['Oud for Glory', 'oud for glory'], ['Hawas Black', 'hawas'],
];

for (const [q, name, brand] of PRESENT) {
  test(`busca obrigatória presente: ${q}`, async () => {
    const [first] = await top(q);
    assert.equal(`${first?.name} | ${first?.brand}`, `${name} | ${brand}`);
  });
}

for (const [q, target] of ABSENT) {
  test(`busca obrigatória ausente da base local não gera falso positivo: ${q}`, async () => {
    const items = await top(q, 8);
    for (const it of items) {
      assert.ok(!normalize(`${it.brand} ${it.name}`).includes(target), `${q}: ${it.name} — ${it.brand}`);
      assert.ok(!['natura', 'o boticario', 'chanel', 'lab 8'].includes(normalize(it.brand)));
    }
  });
}

test('nomes semelhantes: original vem antes das variações', async () => {
  assert.equal((await top('aventus'))[0].name, 'Aventus');
  const libre = (await top('libre')).map((i) => `${i.name} | ${i.brand}`);
  assert.equal(libre[0], 'Libre | Yves Saint Laurent');
  assert.ok(libre.some((n) => n.startsWith('Libre ') && n.endsWith('Yves Saint Laurent')), 'flanker de Libre listado');
});

test('flankers e concentrações: Sauvage EDT, EDP, Parfum e Elixir são registros distintos', async () => {
  const sauvages = allRecords().filter((r) => r.brand === 'Dior' && /sauvage/i.test(r.name));
  const names = new Set(sauvages.map((r) => r.name));
  for (const n of ['Sauvage', 'Sauvage Eau de Parfum', 'Sauvage Parfum', 'Sauvage Elixir']) assert.ok(names.has(n), n);
  assert.equal(new Set(sauvages.map((r) => r.id)).size, sauvages.length);
  assert.equal((await top('sauvage edp'))[0].name, 'Sauvage Eau de Parfum');
});

test('perfis feminino, masculino e unissex: público incompatível declarado não lidera as recomendações', () => {
  const entries = [entry('Libre', 'Yves Saint Laurent', 'amo'), entry('Good Girl', 'Carolina', 'gosto')];
  const pool = allRecords();
  for (const aud of ['feminino', 'masculino']) {
    const prefs = { audience: [aud] };
    const recs = rankRecommendations(computeProfile(entries, prefs, model), pool, prefs, model, entries.map((e) => e.record));
    const opposite = aud === 'feminino' ? 'masculino' : 'feminino';
    const head = recs.items.slice(0, 6);
    assert.ok(head.length > 0);
    assert.ok(head.every((i) => i.record.audience !== opposite), `${aud}: ${head.map((i) => i.record.name).join(', ')}`);
  }
  const prefs = { audience: ['unissex'] };
  const recs = rankRecommendations(computeProfile(entries, prefs, model), pool, prefs, model, entries.map((e) => e.record));
  assert.ok(recs.items.length > 0, 'unissex não esvazia as recomendações (público desconhecido não é excluído)');
});

test('dados incompletos: perfume manual só com família gera confiança baixa, sem precisão artificial', () => {
  const m = new ManualProvider();
  m.setContext({ model });
  const r = m.create({ name: 'Perfume Desconhecido', brand: 'Casa', dims: ['amadeirado'] });
  const p = computeProfile([{ record: r, rating: 'amo' }], {}, model);
  assert.equal(p.confidence.level, 'baixa');
  assert.ok(p.confidence.score <= 0.4);
  const recs = rankRecommendations(p, allRecords(), {}, model, [r]);
  for (const i of recs.items) assert.ok(i.affinity < 100, 'afinidade nunca é apresentada como certeza');
});

test('preferência negativa por um perfume não rejeita automaticamente todas as suas notas', () => {
  const p = computeProfile([entry('Sauvage', 'Dior', 'amo'), entry('Black Opium', 'Yves', 'nao-gosto')], {}, model);
  const black = find('Black Opium', 'Yves');
  const notes = ['top', 'heart', 'base', 'flat'].flatMap((t) => black.notes[t] || []);
  const avoided = (p.avoidedNotes || []).map((n) => n.id || n);
  assert.ok(notes.filter((n) => avoided.includes(n)).length === 0, 'uma rejeição isolada não marca notas como evitadas');
});

test('funcionamento exclusivo com a base local (sem provedores remotos)', async () => {
  const service = new CatalogService({ providers: { local: localProvider(), remote: [], links: [] }, config: APP_CONFIG });
  await service.init();
  const res = await service.search('khamrah');
  assert.equal(res.items[0].name, 'Khamrah');
  assert.deepEqual(res.remoteStatus, []);
  const none = await service.search('perfume que nao existe xyz');
  assert.equal(none.items.length, 0);
});

test('recomendações consistentes entre execuções', () => {
  const entries = [entry('Sauvage', 'Dior', 'amo'), entry('Khamrah', 'Lattafa', 'gosto')];
  const run = () => rankRecommendations(computeProfile(entries, {}, model), allRecords(), {}, model, entries.map((e) => e.record)).items.map((i) => i.record.id);
  assert.deepEqual(run(), run());
});

test('ausência completa de preços: código, dados e interface', () => {
  const files = ['index.html', ...['js', 'js/ui', 'js/engine', 'js/providers', 'js/services'].flatMap((d) => readdirSync(join(ROOT, d)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`))];
  for (const f of files) {
    const t = readFileSync(join(ROOT, f), 'utf8');
    assert.doesNotMatch(t, /R\$\s?\d|\bprice\b|preço|orçamento/i, f);
  }
  assert.ok(!allRecords().some((r) => 'price' in r || 'price_range' in r));
  assert.ok(!('withPrice' in readJson('data/perfumes.json').stats));
});
