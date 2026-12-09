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
import { mapFamily, decidePermission, convertRecord, relations, inspirationFromUrl } from '../tools/lib/curation.mjs';
import { model, allRecords, ROOT } from './helpers.mjs';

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

test('permissão: dupla trava (base de reutilização E revisão aprovada) e fonte secundária', () => {
  assert.equal(decidePermission(fake(), { sourcePolicy: { classification: 'Não verificada' } }).permitted, false);
  assert.equal(decidePermission(fake(), null).permitted, false);
  assert.equal(decidePermission(fake({ review_status: 'aprovado' }), { sourcePolicy: { classification: 'Não verificada' } }).permitted, false, 'aprovar sem licença não basta');
  assert.equal(decidePermission(fake(), { sourcePolicy: { classification: 'Curadoria permitida' } }).permitted, false, 'política sem revisão não basta');
  assert.equal(decidePermission(fake({ review_status: 'aprovado' }), { sourcePolicy: { classification: 'Curadoria permitida' } }).permitted, true);
  assert.equal(decidePermission(fake({ review_status: 'aprovado', license: 'Autorização por escrito da marca, 2026-12-10' }), null).permitted, true);
  const sec = decidePermission(fake({ review_status: 'aprovado', license: 'x', provider: 'curadoria-fonte-secundaria', provenance: 'editorial' }), null);
  assert.equal(sec.permitted, false);
  assert.match(sec.reasons.join(' '), /fonte secundária/);
});

test('conversão para o formato nativo: concentração comercial, notas sem correspondência, lista sem pirâmide', () => {
  const c = convertRecord(fake(), { model, brandFile: null, lotDate: '2026-12-09' });
  assert.equal(c.record.concentration, 'deo-parfum');
  assert.equal(c.record.concentrationLabel, 'Deo Parfum');
  assert.equal(c.record.family, 'floral');
  assert.equal(c.record.verification.status, 'pendente');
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
