import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { validateBrandFile } from '../tools/lib/brand-records.mjs';
import { ROOT, model, taxonomy, readJson, allRecords } from './helpers.mjs';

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

test('LAB 8: Effervescent e Effervescent Summer unificados (mesma página oficial e mesmo EAN), com o nome "LAB 8 Niche" como alternativo', async () => {
  const { allRecords, localProvider } = await import('./helpers.mjs');
  const recs = allRecords();
  const ids = new Set(recs.map((r) => r.id));
  assert.ok(!ids.has('br-lab8-effervescent-lab-8-niche') && !ids.has('br-lab8-effervescent-summer-lab-8-niche'), 'registros duplicados removidos');
  const eff = recs.find((r) => r.id === 'br-lab8-effervescent-deo-parfum');
  const sum = recs.find((r) => r.id === 'br-lab8-effervescent-summer');
  assert.deepEqual(eff.aliases, ['Effervescent - LAB 8 Niche']);
  assert.deepEqual(sum.aliases, ['Effervescent Summer - LAB 8 Niche']);
  assert.equal(eff.concentration, 'deo-parfum');
  assert.equal(eff.audience, 'masculino');
  assert.equal(sum.audience, 'masculino');
  for (const url of ['https://lab8oficial.com.br/produtos/effervescent-100ml/', 'https://lab8oficial.com.br/produtos/effervescent-summer-100ml/']) {
    assert.equal(recs.filter((r) => r.source?.url === url).length, 1, `um único registro para ${url}`);
  }
  const prov = localProvider();
  const find = async (q) => (await prov.search(q, { limit: 12 })).items.map((i) => i.id);
  assert.deepEqual(await find('effervescent'), ['br-lab8-effervescent-deo-parfum', 'br-lab8-effervescent-summer']);
  assert.ok((await find('effervescent lab 8 niche')).includes('br-lab8-effervescent-deo-parfum'), 'nome antigo continua encontrando o perfume');
  assert.ok((await find('effervescent summer lab 8 niche')).includes('br-lab8-effervescent-summer'));
});

test('Unificações registradas em unified-ids.json: ID antigo ausente, ID mantido presente e encontrado pelo nome antigo', async () => {
  const { allRecords, localProvider } = await import('./helpers.mjs');
  const { entries } = readJson('data/source/unified-ids.json');
  const recs = allRecords();
  const byId = new Map(recs.map((r) => [r.id, r]));
  const prov = localProvider();
  const olds = new Set(entries.map((e) => e.oldId));
  assert.equal(olds.size, entries.length, 'cada ID antigo aparece uma vez');
  for (const e of entries) {
    assert.ok(!byId.has(e.oldId), `${e.oldId} removido`);
    assert.ok(!olds.has(e.keptId), `${e.keptId} não pode ser também um ID removido`);
    const kept = byId.get(e.keptId);
    assert.ok(kept, `${e.keptId} mantido`);
    assert.equal(kept.brand, e.brand);
    assert.equal(kept.name, e.keptName);
    assert.ok(e.reason && e.date, `${e.oldId}: motivo e data`);
    const q = `${e.oldName} ${e.brand}`;
    const found = (await prov.search(q, { limit: 12 })).items.map((i) => i.id);
    assert.ok(found.includes(e.keptId), `"${q}" encontra ${e.keptId}`);
  }
});

test('Revisão de duplicidades: perfumes distintos, flankers e concentrações diferentes continuam separados', () => {
  const ids = new Set(allRecords().map((r) => r.id));
  for (const id of [
    'sc-versace-eros-eau-de-parfum', 'sc-armaf-le-parfait-pour-femme', 'fh-armaf-shades-wood', 'sc-amouage-interlude-black-iris',
    'fh-guerlain-lapetite-robe-noire', 'sc-guerlain-la-petite-robe-noire', 'intl-rayhaan-terra-eau-de-parfum',
  ]) assert.ok(ids.has(id), `${id} preservado`);
  const recs = allRecords();
  const ray = recs.filter((r) => r.brand === 'Rayhaan' && /terra/i.test(r.name));
  assert.equal(ray.length, 1, 'Rayhaan Terra: um único registro');
  assert.ok(ray[0].aliases.includes('Rayhaan Terra'));
  const voux = recs.filter((r) => r.brand === 'Paris Corner' && /voux turquoise/i.test(r.name));
  assert.equal(voux.length, 1, 'Voux Turquoise: um único registro');
  const sed = recs.filter((r) => r.brand === 'Azza Parfums' && r.name === 'Seduction Elixir');
  assert.equal(sed.length, 1, 'Seduction Elixir: um único registro');
  assert.equal(sed[0].concentration, 'eau-de-parfum');
});
