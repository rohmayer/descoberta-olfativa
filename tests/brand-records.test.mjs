import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { validateBrandFile } from '../tools/lib/brand-records.mjs';
import { ROOT, model, taxonomy, readJson } from './helpers.mjs';

const ctx = {
  dims: new Set(taxonomy.dimensions.map((d) => (typeof d === 'string' ? d : d.id))),
  families: new Set(Object.keys(taxonomy.families)),
  characters: new Set(Object.keys(taxonomy.character)),
  resolveNote: (n) => model.resolveNote(n),
};
const SRC = { url: 'https://example.com/produto', checkedAt: '2026-12-08', type: 'site-oficial' };
const file = (records) => ({ brand: 'Marca Teste', slug: 'marca-teste', category: 'nacional', sourcePolicy: { classification: 'Curadoria permitida' }, records });

test('marcas: registro verificado com fonte oficial e notas entra em produção', () => {
  const v = validateBrandFile(file([{ name: 'Teste', concentration: 'eau-de-parfum', family: 'amadeirada', notes: { top: ['Bergamot'], base: ['Cedarwood'] }, sources: [SRC], verification: { status: 'verificado', method: 'manual' } }]), ctx);
  assert.deepEqual(v.errors, []);
  assert.equal(v.production.length, 1);
});

test('marcas: registro gerado por IA não pode ser marcado como verificado', () => {
  const v = validateBrandFile(file([{ name: 'IA', family: 'amadeirada', sources: [SRC], verification: { status: 'verificado', method: 'ia' } }]), ctx);
  assert.equal(v.production.length, 0);
  assert.ok(v.errors.some((e) => /IA/.test(e)));
});

test('marcas: ingrediente INCI não é aceito como nota olfativa', () => {
  const v = validateBrandFile(file([{ name: 'Inci', notes: { flat: ['Linalool', 'Alcohol Denat.'] }, sources: [SRC], verification: { status: 'parcial' } }]), ctx);
  assert.equal(v.production.length, 0);
  assert.ok(v.errors.some((e) => /INCI/.test(e)));
});

test('marcas: contratipo não herda pirâmide sem confirmação da própria marca', () => {
  const rec = { name: 'Contratipo', inspiredBy: 'Original X', notes: { top: ['Bergamot'] }, sources: [SRC], verification: { status: 'parcial' } };
  assert.equal(validateBrandFile(file([rec]), ctx).production.length, 0);
  rec.verification.contratipoNotesFromBrand = true;
  assert.equal(validateBrandFile(file([rec]), ctx).production.length, 1);
});

test('marcas: sem fonte ou sem dado olfativo não entra em produção; pendente fica fora', () => {
  const v = validateBrandFile(file([
    { name: 'Sem fonte', family: 'floral', sources: [], verification: { status: 'parcial' } },
    { name: 'Sem dado', sources: [SRC], verification: { status: 'parcial' } },
    { name: 'Pendente', sources: [], verification: { status: 'pendente' } },
  ]), ctx);
  assert.equal(v.production.length, 0);
  assert.equal(v.held.length, 3);
});

test('marcas: "verificado" exige fonte oficial; revendedor permite apenas "parcial"', () => {
  const rev = { ...SRC, type: 'revendedor-autorizado' };
  assert.equal(validateBrandFile(file([{ name: 'A', family: 'floral', sources: [rev], verification: { status: 'verificado' } }]), ctx).production.length, 0);
  assert.equal(validateBrandFile(file([{ name: 'A', family: 'floral', sources: [rev], verification: { status: 'parcial' } }]), ctx).production.length, 1);
});

test('marcas: público só quando declarado pela marca', () => {
  const v = validateBrandFile(file([{ name: 'P', family: 'floral', audience: 'feminino', sources: [SRC], verification: { status: 'parcial' } }]), ctx);
  assert.equal(v.production.length, 0);
});

test('marcas: os 18 arquivos brasileiros existem e são válidos', () => {
  const dir = join(ROOT, 'data/source/brands/br');
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  for (const slug of ['natura', 'o-boticario', 'lab8', 'azza-parfums', 'nuancielo', 'granado', 'amyi', 'in-the-box', 'adel-perfumes', 'maison-viegas', 'thera-perfumes', 'sapientiae-niche']) {
    assert.ok(files.includes(`${slug}.json`), slug);
  }
  for (const f of files) assert.deepEqual(validateBrandFile(readJson(`data/source/brands/br/${f}`), ctx, f).errors, [], f);
});
