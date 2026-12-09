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
  // Fase 3: Chanel via Wikipédia (CC BY-SA, status parcial).
  ['Chanel Nº 5', 'Nº 5', 'Chanel'],
  ['Chanel No 5', 'Nº 5', 'Chanel'],
  ['Coco Mademoiselle', 'Coco Mademoiselle', 'Chanel'],
  ['Bleu de Chanel', 'Bleu de Chanel', 'Chanel'],
  // Expansão multifonte: Fragrance Hunter (CC BY 4.0).
  ['Naxos', '1861 Naxos', 'Xerjoff'],
  ['Alexandria II', 'Alexandria II', 'Xerjoff'],
  ['Hawas Black', 'Hawas Black', 'Rasasi'],
  // v1.4.3: lote 01 de curadoria (fatos revisados por campo, docs/CURATION-POLICY.md).
  ['Natura Kaiak', 'Kaiak Masculino', 'Natura'],
  ['LAB 8 Effervescent', 'Effervescent', 'LAB 8'],
  ['egeo bomb black', 'Egeo Bomb Black', 'O Boticário'],
  ['club 6', 'Club 6', 'Eudora'],
  // v1.4.4: planilha de perfumes nacionais do proprietário (revisão por campo).
  ['Natura Essencial', 'Essencial', 'Natura'],
  ['Egeo Dolce', 'Egeo Dolce', 'O Boticário'],
  ['biografia masculino', 'Biografia Masculino', 'Natura'],
  ['jequiti royalmadeira', 'Royalmadeira', 'Jequiti'],
  ['avon far away', 'Far Away Original', 'Avon'],
  ['eudora imensi', 'Imensi', 'Eudora'],
  ['avon far away original', 'Far Away Original', 'Avon'],
];
// Ausentes da base local (sem fonte aberta/autorizada): a busca não pode inventar nem confundir.
// Bleu de Chanel EDP/Parfum: a fonte não separa as pirâmides por concentração, então não há registro específico.
const ABSENT = [
  ['Bleu de Chanel EDP', 'bleu de chanel'], ['Bleu de Chanel Parfum', 'bleu de chanel'],

  ['Oud for Glory', 'oud for glory'],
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
    const wanted = /\bedp\b/i.test(q) ? 'eau-de-parfum' : /\bparfum$/i.test(q) ? 'parfum' : null;
    for (const it of items) {
      // Com concentração na consulta, o registro da linha sem concentração pode aparecer,
      // mas nunca como se fosse a concentração pedida.
      if (wanted && normalize(`${it.brand} ${it.name}`).includes(target)) assert.notEqual(it.concentration, wanted, `${q}: ${it.name}`);
      else assert.ok(!normalize(`${it.brand} ${it.name}`).includes(target), `${q}: ${it.name} — ${it.brand}`);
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

// ---------------------------------------------------------------- Fase 3: popularidade
import { prioritizeByPopularity, DEFAULT_RECOMMENDATION_CONFIG, CATEGORY_GROUPS } from '../js/engine/recommendation.js';

const cand = (name, affinity, tier) => ({ affinity, score: affinity / 100, record: { id: name, name, brand: 'X', ...(tier ? { popularityBR: { tier } } : {}) } });
const POP = DEFAULT_RECOMMENDATION_CONFIG.popularity;

test('popularidade: perfume popular com 87% passa à frente de desconhecido com 90%', () => {
  const out = prioritizeByPopularity([cand('Desconhecido', 90), cand('Popular', 87, 'muito-popular')], POP);
  assert.deepEqual(out.map((c) => c.record.name), ['Popular', 'Desconhecido']);
  assert.deepEqual(out.map((c) => c.affinity), [87, 90], 'percentuais originais preservados');
});

test('popularidade: fora da margem de 7 pontos ou abaixo de 80% não é priorizado', () => {
  assert.equal(prioritizeByPopularity([cand('A', 90), cand('P', 82, 'muito-popular')], POP)[0].record.name, 'A', 'margem');
  assert.equal(prioritizeByPopularity([cand('A', 84), cand('B', 81), cand('P', 79, 'muito-popular')], POP)[0].record.name, 'A', 'afinidade mínima');
  assert.equal(prioritizeByPopularity([cand('A', 78), cand('P', 77, 'muito-popular')], POP)[0].record.name, 'A', 'sem candidatos acima de 80%: melhores disponíveis');
});

test('popularidade: níveis ordenados e empates mantêm a ordem por afinidade', () => {
  const out = prioritizeByPopularity([cand('N1', 90), cand('E', 89, 'entusiastas'), cand('P', 88, 'popular'), cand('MP', 85, 'muito-popular'), cand('N2', 84)], POP);
  assert.deepEqual(out.map((c) => c.record.name), ['MP', 'P', 'E', 'N1', 'N2']);
});

test('popularidade: parâmetros configuráveis e desativáveis', () => {
  const items = [cand('A', 90), cand('P', 87, 'popular')];
  assert.equal(prioritizeByPopularity(items, { ...POP, enabled: false })[0].record.name, 'A');
  assert.equal(prioritizeByPopularity(items, { ...POP, margin: 2 })[0].record.name, 'A');
});

test('popularidade (dados reais): não altera afinidade nem inclui perfume incompatível só por ser popular', () => {
  const entries = [entry('Sauvage', 'Dior', 'amo'), entry('Acqua di Giò', 'Armani', 'amo')];
  const ex = entries.map((e) => e.record);
  const prof = computeProfile(entries, {}, model);
  const on = rankRecommendations(prof, allRecords(), {}, model, ex);
  const off = rankRecommendations(prof, allRecords(), {}, model, ex, { ...DEFAULT_RECOMMENDATION_CONFIG, popularity: { ...POP, enabled: false } });
  const aff = (l) => Object.fromEntries(l.items.map((i) => [i.record.id, i.affinity]));
  assert.deepEqual(aff(on), aff(off), 'mesmos candidatos e mesmos percentuais');
  assert.ok(!on.items.some((i) => i.record.name === 'Khamrah'), 'Khamrah (muito popular, gourmand) não entra num perfil fresco');
  for (const i of on.items) assert.ok(i.components.profile >= DEFAULT_RECOMMENDATION_CONFIG.minProfileSimilarity);
});

test('popularidade: estrutura independente, por fragrância e não por marca', () => {
  const pop = readJson('data/source/popularity-br.json');
  assert.equal(pop.market, 'BR');
  assert.ok(pop.methodNote && pop.reviewStatus);
  const dior = allRecords().filter((r) => r.brand === 'Dior');
  assert.ok(dior.some((r) => !r.popularityBR), 'nem todo perfume da Dior é popular');
  assert.ok(!JSON.stringify(pop).match(/vendas?\s*:\s*\d|unidades|buscas\s*:\s*\d/i), 'sem números inventados');
});

// ---------------------------------------------------------------- Fase 3: classificação das casas
test('classificação: Amouage é nicho (origem Omã), independentemente da região', () => {
  const am = allRecords().filter((r) => r.brand === 'Amouage');
  assert.ok(am.length > 0);
  for (const r of am) {
    assert.equal(r.category, 'nicho');
    assert.equal(r.origin, 'Oman');
    assert.ok(CATEGORY_GROUPS.find((g) => g.id === 'nicho').match(r));
    assert.ok(!CATEGORY_GROUPS.find((g) => g.id === 'arabe').match(r));
  }
});

test('classificação: casas reconhecidas de nicho aparecem na aba Nicho; árabes e designers corretos', () => {
  const cat = (b) => [...new Set(allRecords().filter((r) => r.brand === b).map((r) => r.category))];
  for (const b of ['Creed', 'Nishane', 'Parfums de Marly', 'Maison Crivelli', "Penhaligon's", 'Mancera', 'Montale', 'Roja Parfums', 'Initio Parfums Prives']) assert.deepEqual(cat(b), ['nicho'], b);
  for (const b of ['Lattafa', 'Armaf', 'Afnan']) assert.deepEqual(cat(b), ['arabe'], b);
  assert.deepEqual(cat('Elie Saab'), ['designer'], 'origem no Líbano não define categoria');
  const t = readJson('data/olfactory-taxonomy.json').houseCategories;
  assert.equal(t.xerjoff, 'nicho');
  assert.equal(t.chanel, 'designer');
  assert.equal(t.zara, 'designer');
});

test('v1.4.4: planilha nacional não sobrescreve registros verificados nem duplica perfumes', async () => {
  const { readFileSync } = await import('node:fs');
  const read = (p) => JSON.parse(readFileSync(new URL(`../data/source/brands/${p}.json`, import.meta.url)));
  const eudora = read('br/eudora');
  const club6 = eudora.records.filter((r) => r.name === 'Club 6');
  assert.equal(club6.length, 1, 'Club 6 aparece uma vez');
  assert.equal(club6[0].verification.method, 'leitura-manual-fonte-oficial', 'Club 6 (lote 01) mantém a verificação original');
  const natura = read('br/natura');
  const names = natura.records.map((r) => r.name);
  assert.ok(!names.some((n) => /com lata|para cabelos/i.test(n)), 'embalagem de presente e perfume capilar não viram perfumes');
  assert.ok(names.includes('Biografia Feminino') && names.includes('Biografia Masculino'), 'Biografia Feminino e Masculino separados');
  const boti = read('br/o-boticario');
  const malbec = boti.records.filter((r) => r.name === 'Malbec' && r.verification?.status !== 'pendente').map((r) => r.concentration).sort();
  assert.deepEqual(malbec, ['deo-colonia', 'eau-de-parfum'], 'Malbec Deo Colônia e Malbec EDP mantidos');
  for (const f of ['br/natura', 'br/o-boticario', 'br/eudora', 'br/jequiti', 'intl/avon']) {
    const s = JSON.stringify(read(f));
    // Nenhum valor em reais nem campo de preço (a nota de verificação só diz que o preço não foi usado).
    assert.ok(!/R\$\s*\d|"(?:price|preco|preço)[^"]*"\s*:/i.test(s), `${f}: sem preço`);
  }
});
