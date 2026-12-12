import { test } from 'node:test';
import assert from 'node:assert/strict';
import { model, find, allRecords } from './helpers.mjs';
import { computeProfile } from '../js/engine/olfactory-profile.js';
import { rankRecommendations } from '../js/engine/recommendation.js';
import { cosine, weightedJaccard, jaccard, normalizedEntropy, quantize, dequantize } from '../js/engine/similarity.js';

const entry = (name, brand, rating, relation = null) => ({ record: find(name, brand), rating, relation });

test('similaridade: cosseno, Jaccard e entropia', () => {
  assert.equal(cosine([1, 0], [1, 0]), 1);
  assert.equal(cosine([1, 0], [0, 1]), 0);
  assert.equal(cosine([0, 0], [1, 1]), 0);
  assert.equal(jaccard(['a', 'b'], ['b', 'c']), 1 / 3);
  assert.equal(weightedJaccard({ a: 1, b: 1 }, { a: 1 }), 0.5);
  assert.equal(normalizedEntropy([1, 0, 0, 0]), 0);
  assert.ok(normalizedEntropy([1, 1, 1, 1]) > 0.99);
  const v = [0.1, 0.5, 1, 0];
  const back = dequantize(quantize(v));
  assert.ok(cosine(v, back) > 0.999);
});

test('vetorização usa apenas blocos disponíveis (dados incompletos)', () => {
  const onlyFamily = { id: 'x', family: 'amadeirada', notes: {} };
  const f = model.vectorize(onlyFamily);
  assert.deepEqual(f.blocks, ['family']);
  assert.ok(f.evidence < 0.5);
  assert.equal(model.topDims(f.vector, 3)[0], 'amadeirado');
  const empty = model.vectorize({ id: 'y', notes: {} });
  assert.equal(empty.blocks.length, 0);
  assert.ok(empty.vector.every((v) => v === 0), 'nenhuma característica é inventada');
});

test('completude não favorece perfumes com mais notas na similaridade', () => {
  const rich = find('Sauvage', 'Dior');
  const poor = { ...rich, id: 'poor', notes: { flat: rich.notes.top.slice(0, 1) }, character: [] };
  const fr = model.vectorize(rich);
  const fp = model.vectorize(poor);
  // vetores normalizados: magnitude igual, independentemente da quantidade de dados
  assert.ok(Math.abs(Math.hypot(...fr.vector) - Math.hypot(...fp.vector)) < 1e-9);
});

const base = [
  entry('Sauvage', 'Dior', 'amo'),
  entry('Aventus', 'Creed', 'amo', 'uso'),
  entry('Acqua di Giò', 'Armani', 'gosto'),
  entry('Black Opium', 'Yves', 'nao-gosto'),
];

test('perfil é determinístico e independe da ordem das avaliações', () => {
  const a = computeProfile(base, {}, model);
  const b = computeProfile([...base].reverse(), {}, model);
  assert.deepEqual(a.vector, b.vector);
  assert.deepEqual(a.archetypes, b.archetypes);
  assert.deepEqual(a.confidence, b.confidence);
});

test('pesos das avaliações: Amo pesa mais que Gosto', () => {
  const loveWood = computeProfile([entry('Sauvage', 'Dior', 'amo'), entry('Libre', 'Yves', 'gosto')], {}, model);
  const loveFloral = computeProfile([entry('Sauvage', 'Dior', 'gosto'), entry('Libre', 'Yves', 'amo')], {}, model);
  const i = model.dimIndex.get('floral');
  assert.ok(loveFloral.vector[i] > loveWood.vector[i]);
});

test('uma única rejeição penaliza pouco; rejeições recorrentes penalizam mais', () => {
  const positives = [entry('Sauvage', 'Dior', 'amo'), entry('Aventus', 'Creed', 'amo'), entry('Khamrah', 'Lattafa', 'gosto')];
  const one = computeProfile([...positives, entry('Black Opium', 'Yves', 'nao-gosto')], {}, model);
  const three = computeProfile([...positives, entry('Black Opium', 'Yves', 'nao-gosto'), entry('La Vie Est Belle', 'Lanc', 'nao-gosto'), entry('Good Girl', 'Carolina', 'nao-gosto')], {}, model);
  const total = (p) => Object.values(p.avoidScores).reduce((a, b) => a + b, 0);
  assert.ok(total(three) > total(one) * 1.5, 'penalização cresce com a recorrência');
  assert.ok(three.avoidedDims.includes('adocicado') || three.avoidedDims.includes('gourmand'));
});

test('nota isolada não é tratada como causa de rejeição', () => {
  const p = computeProfile([entry('Sauvage', 'Dior', 'amo'), entry('Black Opium', 'Yves', 'nao-gosto')], {}, model);
  assert.equal(p.avoidedNotes.length, 0, 'é preciso recorrência em 2+ perfumes rejeitados');
});

test('preferências contraditórias são detectadas', () => {
  const sauvage = find('Sauvage', 'Dior');
  const twin = { ...sauvage, id: 'teste-gemeo', name: 'Sauvage (outra versão)' };
  const p = computeProfile([entry('Sauvage', 'Dior', 'amo'), { record: twin, rating: 'nao-gosto' }, entry('Aventus', 'Creed', 'gosto')], {}, model);
  assert.ok(p.contradictions.length >= 1);
  assert.ok(p.confidence.notes.some((n) => n.includes('contraditórias')));
});

test('preferências explícitas influenciam o perfil', () => {
  const base1 = computeProfile([entry('Sauvage', 'Dior', 'amo')], {}, model);
  const withPrefs = computeProfile([entry('Sauvage', 'Dior', 'amo')], { liked: ['amadeirado'], avoided: ['citrico'] }, model);
  const w = model.dimIndex.get('amadeirado');
  const c = model.dimIndex.get('citrico');
  assert.ok(withPrefs.vector[w] > base1.vector[w]);
  assert.ok(withPrefs.vector[c] < base1.vector[c]);
});

test('poucas avaliações reduzem a confiança; muitas aumentam', () => {
  const few = computeProfile([entry('Sauvage', 'Dior', 'amo')], {}, model);
  const many = computeProfile([
    entry('Sauvage', 'Dior', 'amo'), entry('Aventus', 'Creed', 'amo'), entry('Acqua di Giò', 'Armani', 'gosto'),
    entry('L.12.12 Blanc', 'Lacoste', 'gosto'), entry('Eros Eau de Toilette', 'Versace', 'gosto'), entry('Black Opium', 'Yves', 'nao-gosto'),
    entry('Good Girl', 'Carolina', 'nao-gosto'),
  ], { intensity: 'moderada', occasions: ['trabalho'], climates: ['quente'], liked: ['fresco'] }, model);
  assert.equal(few.confidence.level, 'baixa');
  assert.ok(many.confidence.score > few.confidence.score + 0.2);
});

test('sem avaliações positivas e sem preferências: sem perfil', () => {
  const p = computeProfile([entry('Black Opium', 'Yves', 'nao-gosto')], {}, model);
  assert.equal(p.hasSignal, false);
  assert.equal(p.archetypes.primary, null);
});

test('perfil nomeado pelas preferências, não pelo gênero', () => {
  const gourmand = computeProfile([entry('Khamrah', 'Lattafa', 'amo'), entry('Black Opium', 'Yves', 'amo'), entry('La Vie Est Belle', 'Lanc', 'amo')], {}, model);
  const fresh = computeProfile([entry('Acqua di Giò', 'Armani', 'amo'), entry('Light Blue', 'Dolce', 'amo')], {}, model);
  assert.notEqual(gourmand.archetypes.primary.id, fresh.archetypes.primary.id);
  assert.ok(['gourmand-envolvente', 'ambar-magnetico', 'oriental-intenso'].includes(gourmand.archetypes.primary.id), gourmand.archetypes.primary.id);
});

test('recomendações: exclui avaliados, é reprodutível e justifica', () => {
  const profile = computeProfile(base, {}, model);
  const records = allRecords();
  const rated = base.map((e) => e.record);
  const r1 = rankRecommendations(profile, records, {}, model, rated);
  const r2 = rankRecommendations(computeProfile([...base].reverse(), {}, model), [...records].reverse(), {}, model, rated);
  assert.deepEqual(r1.items.map((i) => i.record.id), r2.items.map((i) => i.record.id));
  assert.ok(r1.initial.length === 6);
  const ratedIds = new Set(rated.map((r) => r.id));
  assert.ok(r1.items.every((i) => !ratedIds.has(i.record.id)));
  assert.ok(r1.items.every((i) => !(i.record.brand === 'Dior' && i.record.name === 'Sauvage')));
  assert.ok(r1.initial.every((i) => i.reasons && (i.reasons.sharedDims.length || i.reasons.anchor)));
  assert.ok(r1.initial.every((i) => i.affinity >= 55 && i.affinity <= 100));
});

test('recomendações penalizam perfumes semelhantes aos rejeitados', () => {
  const profile = computeProfile(base, {}, model);
  const recs = rankRecommendations(profile, allRecords(), {}, model, base.map((e) => e.record));
  const top = recs.items.slice(0, 20).map((i) => i.record.name);
  assert.ok(!top.some((n) => n.startsWith('Black Opium')), 'flankers do perfume rejeitado não aparecem no topo');
});

test('recomendações: limitação comunicada quando não há candidatos relevantes', () => {
  const profile = computeProfile(base, {}, model);
  const unrelated = allRecords().filter((r) => r.family === 'floral-branca' || r.family === 'gourmand').slice(0, 30);
  const recs = rankRecommendations(profile, unrelated, {}, model, []);
  assert.equal(recs.insufficient, recs.items.length === 0);
  assert.ok(recs.items.every((i) => i.components.profile >= 0.6));
});

test('categorias de recomendação incluem árabe, designer e nicho quando compatíveis', () => {
  const profile = computeProfile(base, {}, model);
  const recs = rankRecommendations(profile, allRecords(), {}, model, base.map((e) => e.record));
  const ids = recs.byCategory.map((g) => g.id);
  for (const g of ['arabe', 'designer', 'nicho']) assert.ok(ids.includes(g), g);
});

test('elegibilidade (v1.4.4): só família não é recomendado; parcial tem afinidade limitada; busca fica fora', async () => {
  const { evidenceLevel, isRecommendable, DEFAULT_RECOMMENDATION_CONFIG: CFG } = await import('../js/engine/recommendation.js');
  const sauvage = find('Sauvage', 'Dior');
  assert.equal(evidenceLevel(sauvage, model), 'completo');
  const familyOnly = { ...sauvage, id: 'fam-only', name: 'Só Família', notes: {}, character: [], dims: {} };
  const partial = { ...sauvage, id: 'partial', name: 'Parcial', notes: { flat: ['bergamot', 'pepper'] }, character: [], dims: {} };
  const nameOnly = { id: 'name-only', name: 'Só Nome', brand: 'X', notes: {}, searchOnly: true };
  assert.equal(evidenceLevel(familyOnly, model), 'familia');
  assert.equal(evidenceLevel(partial, model), 'parcial');
  assert.equal(evidenceLevel(nameOnly, model), 'busca');
  assert.ok(!isRecommendable('familia') && !isRecommendable('busca') && isRecommendable('parcial'));

  const entries = [entry('Sauvage', 'Dior', 'amo'), entry('Bleu de Chanel', 'Chanel', 'amo'), entry('Acqua di Giò', 'Giorgio Armani', 'gosto')].filter((e) => e.record);
  const profile = computeProfile(entries, {}, model);
  const cands = [familyOnly, partial, nameOnly, ...allRecords().filter((r) => !entries.some((e) => e.record.id === r.id)).slice(0, 300)];
  const recs = rankRecommendations(profile, cands, {}, model, entries.map((e) => e.record));
  const ids = recs.items.map((c) => c.record.id);
  assert.ok(!ids.includes('fam-only'), 'só família nunca aparece como recomendação');
  assert.ok(!ids.includes('name-only'), 'só busca nunca aparece como recomendação');
  assert.ok(recs.notRecommendable.familia >= 1 && recs.notRecommendable.busca >= 1);
  for (const c of recs.items) {
    assert.ok(['parcial', 'completo'].includes(c.evidence));
    if (c.evidence === 'parcial') assert.ok(c.affinity <= Math.round(CFG.eligibility.partialMaxScore * 100), `${c.record.name}: afinidade alta sem evidência suficiente`);
    assert.ok(c.affinity < 100);
  }
});

test('elegibilidade: perfume só com família ainda entra no DNA, com peso menor que um completo', () => {
  const sauvage = find('Sauvage', 'Dior');
  const familyOnly = { ...sauvage, id: 'fam-only-2', notes: {}, character: [], dims: {} };
  const full = model.vectorize(sauvage);
  const fam = model.vectorize(familyOnly);
  assert.ok(fam.blocks.length === 1 && fam.evidence < full.evidence);
  const profile = computeProfile([{ record: familyOnly, rating: 'amo', relation: null }], {}, model);
  assert.ok(profile.hasSignal);
});
