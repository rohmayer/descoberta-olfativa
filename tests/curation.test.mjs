/**
 * Lotes de curadoria externa, concentrações comerciais (Deo Parfum, Deo Colônia) e nomes ambíguos.
 * Os registros abaixo são FICTÍCIOS: nenhum dado de lote privado entra nos testes do repositório.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { concentrationFromLabel } from '../js/utils/concentration.js';
import { samePerfume, canonicalName, identityOf } from '../js/services/identity.js';
import { CONCENTRATION_LABELS } from '../js/ui/labels.js';
import { queryConcentration } from '../js/services/relevance.js';
import { mapFamily, reviewFields, publishableRecord, convertRecord, relations, inspirationFromUrl } from '../tools/lib/curation.mjs';
import { validateBrandFile } from '../tools/lib/brand-records.mjs';
import { model, taxonomy, allRecords, ROOT } from './helpers.mjs';

test('Deo Parfum e Deo Colônia são preservados, nunca convertidos para EDP/EDC', () => {
  assert.equal(concentrationFromLabel('Deo Parfum'), 'deo-parfum');
  assert.equal(concentrationFromLabel('Deo colônia'), 'deo-colonia');
  assert.equal(concentrationFromLabel('Desodorante colônia'), 'deo-colonia');
  assert.equal(concentrationFromLabel('eau-de-parfum'), 'eau-de-parfum');
  assert.equal(concentrationFromLabel('Eau de Parfum'), 'eau-de-parfum');
  assert.equal(concentrationFromLabel('Perfume'), null, 'rótulo genérico não é adivinhado');
  assert.equal(CONCENTRATION_LABELS['deo-parfum'], 'Deo Parfum');
  assert.equal(CONCENTRATION_LABELS['deo-colonia'], 'Deo Colônia');
  assert.equal(queryConcentration('gigi deo parfum'), 'deo-parfum');
  assert.equal(queryConcentration('brasil deo colonia'), 'deo-colonia');
  // Concentrações diferentes = perfumes diferentes.
  assert.ok(!samePerfume({ brand: 'Casa Teste', name: 'Aurora', concentration: 'deo-parfum' }, { brand: 'Casa Teste', name: 'Aurora', concentration: 'eau-de-parfum' }));
  assert.ok(!samePerfume({ brand: 'Casa Teste', name: 'Aurora', concentration: 'deo-colonia' }, { brand: 'Casa Teste', name: 'Aurora', concentration: 'eau-de-cologne' }));
  assert.deepEqual(identityOf({ brand: 'Casa Teste', name: 'Aurora Deo Colônia' }), { key: 'casa teste|aurora', concentration: 'deo-colonia', named: true });
});

test("L'Occitane au Brésil: Deo Colônia declarado pela marca vira a concentração do registro", () => {
  const deo = allRecords().filter((r) => r.brand === "L'Occitane au Brésil" && /^Deo Colônia/.test(r.name));
  assert.equal(deo.length, 3);
  for (const r of deo) assert.equal(r.concentration, 'deo-colonia', r.name);
});

test('família: rótulo da fonte mapeado sem inventar (ausente continua ausente)', () => {
  assert.deepEqual(mapFamily('Cítrico amadeirado ambarado'), { family: 'citrica', subfamily: 'amadeirada' });
  assert.deepEqual(mapFamily('Oriental floral'), { family: 'ambarada', subfamily: 'floral' });
  assert.deepEqual(mapFamily('Aromático', 'Aquoso'), { family: 'verde-aromatica', subfamily: 'aquatica-mineral' });
  assert.deepEqual(mapFamily('Floral musk'), { family: 'floral', subfamily: 'almiscarada' });
  assert.deepEqual(mapFamily('Aromático fougère'), { family: 'verde-aromatica', subfamily: null });
  assert.deepEqual(mapFamily(null), { family: null, subfamily: null });
});

const fake = (over = {}) => ({
  name: 'Aurora', brand: 'Casa Teste', category: 'nacional', provider: 'curadoria-pagina-da-marca',
  url: 'https://example.com/produtos/aurora/', verified_at: '2026-12-09', license: null, provenance: 'curadoria-marca',
  review_status: 'pending_reuse_review', concentration: 'Deo Parfum', family_source_label: 'Floral frutado',
  top_notes: 'Bergamota;Pera', heart_notes: 'Jasmim;Nota Inventada da Marca', base_notes: 'Almíscar;Baunilha', ...over,
});

test('revisão por campo: falta de licença não bloqueia fatos; restrição bloqueia só o que cobre', () => {
  const conv = (over, brandFile = null) => convertRecord(fake(over), { model, brandFile, lotDate: '2026-12-09' });
  // Sem licença e sem restrição registrada: fatos publicados.
  const free = conv({}, { sourcePolicy: { classification: 'Curadoria factual permitida', restrictions: ['imagens', 'textos'] } });
  assert.equal(free.record.curation.license, null);
  assert.equal(free.review.decision, 'incorporado');
  assert.equal(free.review.fieldReview.notes.status, 'fato-verificado');
  assert.equal(free.review.fieldReview.family.status, 'classificacao-editorial', 'família do app é classificação editorial');
  assert.equal(free.review.fieldReview.concentration.status, 'fato-verificado');
  assert.ok(!free.review.fieldReview.license, 'nenhuma licença fictícia');
  // Restrição a fotos e textos não bloqueia fatos; restrição de reprodução do material retém notas e família.
  const restricted = conv({}, { sourcePolicy: { classification: 'Uso restrito', restrictions: ['imagens', 'textos', 'reproducao-de-material'] } });
  assert.equal(restricted.review.decision, 'parcial');
  assert.deepEqual(restricted.review.pendingFields.sort(), ['family', 'familySourceLabel', 'notes', 'subfamily']);
  assert.equal(restricted.review.fieldReview.name.status, 'fato-verificado', 'identificação nominativa continua publicável');
  assert.equal(restricted.review.dataLevel, 'identificacao');
  const pub = publishableRecord(restricted.record, restricted.review);
  assert.ok(!pub.notes && !pub.family && !pub.familySourceLabel, 'campo pendente não leva valor ao catálogo');
  assert.equal(pub.dataLevel, 'identificacao');
  assert.equal(pub.concentration, 'deo-parfum');
  // Marca que recusou: nada é publicado.
  assert.equal(conv({}, { sourcePolicy: { restrictions: ['uso-nao-aprovado'] } }).review.decision, 'pendente');
  // Fonte secundária: fatos entram como "parcial"; público só quando declarado pela marca.
  const sec = conv({ provider: 'curadoria-fonte-secundaria', provenance: 'editorial', audience: 'feminino' });
  assert.equal(sec.record.verification.status, 'parcial');
  assert.equal(sec.review.fieldReview.audience.status, 'fato-pendente');
  // Fontes conflitantes: o campo fica pendente, o resto entra.
  const conf = convertRecord({ ...fake({ audience: 'masculino' }), conflicts: [{ field: 'audience', note: 'página e embalagem divergem' }] }, { model, brandFile: null, lotDate: '2026-12-09' });
  assert.deepEqual(conf.review.pendingFields, ['audience']);
});

test('ficha da marca: campo pendente com valor é erro; licença aberta exige nome da licença', () => {
  const ctx = { families: new Set(Object.keys(taxonomy.families)), dims: new Set(), characters: new Set(), resolveNote: (n) => model.resolveNote(n) };
  const base = { name: 'Aurora', sources: [{ type: 'site-oficial', url: 'https://example.com/p', checkedAt: '2026-12-09' }], verification: { status: 'verificado', method: 'leitura-manual-fonte-oficial' } };
  const file = (rec) => ({ brand: 'Casa Teste', slug: 'casa-teste', sourcePolicy: { classification: 'Curadoria factual permitida', restrictions: ['imagens'] }, records: [rec] });
  assert.equal(validateBrandFile(file({ ...base, dataLevel: 'identificacao' }), ctx, 't').errors.length, 0, 'registro só de identificação é válido');
  assert.ok(validateBrandFile(file({ ...base }), ctx, 't').errors.length, 'sem dados olfativos nem dataLevel: erro');
  assert.ok(validateBrandFile(file({ ...base, dataLevel: 'identificacao', notes: { flat: ['Vanilla'] }, fieldReview: { notes: { status: 'direitos-pendentes' } } }), ctx, 't').errors.some((e) => /não pode levar valor/.test(e)));
  assert.ok(validateBrandFile(file({ ...base, dataLevel: 'identificacao', fieldReview: { image: { status: 'licenca-aberta-verificada' } } }), ctx, 't').errors.some((e) => /nome da licença/.test(e)));
  assert.ok(validateBrandFile({ ...file(base), sourcePolicy: { classification: 'Curadoria factual permitida', restrictions: ['qualquer'] } }, ctx, 't').errors.some((e) => /restrição desconhecida/.test(e)));
});

test('registro só de identificação: aparece na busca, não entra nas recomendações', () => {
  const so = allRecords().filter((r) => r.searchOnly);
  for (const r of so) {
    assert.equal(r.completeness, 0, r.name);
    assert.ok(r.limitations.includes('sem-dados-olfativos'));
    assert.deepEqual(r.accords, []);
  }
});

test('conversão para o formato nativo: concentração comercial, notas sem correspondência, lista sem pirâmide', () => {
  const c = convertRecord(fake(), { model, brandFile: null, lotDate: '2026-12-09' });
  assert.equal(c.record.concentration, 'deo-parfum');
  assert.equal(c.record.concentrationLabel, 'Deo Parfum');
  assert.equal(c.record.family, 'floral');
  assert.equal(c.record.verification.status, 'verificado');
  assert.deepEqual(c.unmatched, ['Nota Inventada da Marca']);
  assert.ok(c.record.notes.top.includes('Bergamot'));
  const flat = convertRecord(fake({ top_notes: '', heart_notes: '', base_notes: '', notes: 'Laranja;Baunilha;Almíscar' }), { model, brandFile: null, lotDate: '2026-12-09' });
  assert.deepEqual(Object.keys(flat.record.notes), ['flat'], 'lista sem estágios não vira pirâmide');
  assert.match(flat.record.verification.note, /nenhuma pirâmide foi inventada/);
  const noConc = convertRecord(fake({ concentration: undefined, family_source_label: undefined }), { model, brandFile: null, lotDate: '2026-12-09' });
  assert.equal(noConc.record.concentration, undefined);
  assert.equal(noConc.record.family, undefined);
  assert.equal(inspirationFromUrl('https://x.com.br/produtos/aurora-inspiracao-olfativa-le-male-elixir/'), 'le male elixir');
});

test('duplicidades: mesmo perfume, flanker e mesma pirâmide em outra casa são coisas diferentes', () => {
  const c = convertRecord(fake({ top_notes: 'Bergamota;Pera;Toranja', heart_notes: 'Jasmim;Rosa', base_notes: 'Almíscar;Baunilha;Cedro' }), { model, brandFile: null, lotDate: '2026-12-09' });
  const rel = relations(c, [
    { name: 'Aurora Deo Parfum', brand: 'Casa Teste', concentration: null, noteIds: [] },
    { name: 'Aurora Summer', brand: 'Casa Teste', concentration: null, noteIds: [] },
    { name: 'Clone', brand: 'Outra Casa', concentration: null, noteIds: c.noteIds },
    { name: 'Aurora', brand: 'Casa Teste', concentration: 'eau-de-parfum', noteIds: [] },
  ]);
  assert.deepEqual(rel.map((r) => `${r.kind}:${r.other.name}`), ['duplicado:Aurora Deo Parfum', 'flanker:Aurora Summer', 'mesma-piramide:Clone']);
});

test('Valentino: nome da linha sem Donna/Uomo só é unificado quando pirâmide e concentração conferem', () => {
  const pmDonna = { brand: 'Valentino', name: 'Born in Roma Purple Melancholia', concentration: 'eau-de-parfum', notes: { top: ['plum'], heart: ['osmanthus'], base: ['vanilla'] } };
  const pmUomo = { brand: 'Valentino', name: 'Born in Roma Purple Melancholia', concentration: 'eau-de-toilette', notes: { top: ['cardamom'], heart: ['lavandin'], base: ['coconut'] } };
  const pmBare = { brand: 'Valentino', name: 'Born in Roma Purple Melancholia' };
  const donna = { brand: 'Valentino', name: 'Donna Born in Roma Purple Melancholia' };
  assert.ok(samePerfume(pmDonna, donna));
  assert.equal(canonicalName(pmDonna), 'Donna Born in Roma Purple Melancholia');
  assert.ok(!samePerfume(pmUomo, donna), 'a Uomo EDT vendida como "Born In Roma Purple Melancholia" não é a Donna');
  assert.equal(canonicalName(pmUomo), 'Born in Roma Purple Melancholia');
  assert.ok(!samePerfume(pmBare, donna), 'sem notas nem concentração, o nome é ambíguo');
  const exDonna = { brand: 'Valentino', name: 'Born in Roma Extradose', concentration: 'eau-de-parfum', notes: { top: ['blackcurrant'], heart: ['rum'], base: ['vanilla'] } };
  const exUomo = { brand: 'Valentino', name: 'Born in Roma Extradose', concentration: 'eau-de-parfum', notes: { top: ['bergamot', 'mandarin'], heart: ['lavandin'], base: ['vetiver', 'guaiac-wood'] } };
  assert.ok(samePerfume(exDonna, { brand: 'Valentino', name: 'Donna Born in Roma Extradose' }));
  assert.ok(!samePerfume(exUomo, { brand: 'Valentino', name: 'Donna Born in Roma Extradose' }));
  assert.ok(!samePerfume({ brand: 'Valentino', name: 'Born in Roma Extradose' }, { brand: 'Valentino', name: 'Donna Born in Roma Extradose' }));
  // No catálogo: os registros ambíguos da Scento viraram as versões Donna, sem duplicata.
  const v = allRecords().filter((r) => r.brand === 'Valentino' && /extradose|purple melancholia/i.test(r.name)).map((r) => r.name).sort();
  assert.deepEqual(v, ['Donna Born in Roma Extradose', 'Donna Born in Roma Purple Melancholia']);
});

test('lote de curadoria nunca fica em caminho publicado pelo Git', () => {
  for (const p of ['private/curadoria/lote-01/bruto.json', 'private/qualquer.json', 'data/private/x.json']) {
    assert.doesNotThrow(() => execFileSync('git', ['check-ignore', '-q', p], { cwd: ROOT }), `${p} deveria estar no .gitignore`);
  }
  const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' });
  assert.ok(!/curadoria|lote[-_]0/i.test(tracked.split('\n').filter((f) => !/^(tools|tests|docs)\//.test(f)).join('\n')), 'nenhum arquivo de lote versionado');
});
