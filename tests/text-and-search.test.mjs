import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, editDistance, escapeHtml, sanitizeInput, joinPt } from '../js/utils/text.js';
import { localProvider } from './helpers.mjs';

test('normalize remove acentos, caixa e pontuação', () => {
  assert.equal(normalize('Acqua di Giò'), 'acqua di gio');
  assert.equal(normalize("L'Homme  Prada"), 'lhomme prada');
  assert.equal(normalize('Dolce&Gabbana'), 'dolce and gabbana');
  assert.equal(normalize('Âmbar Ç'), 'ambar c');
});

test('editDistance considera transposições e respeita o limite', () => {
  assert.equal(editDistance('sauvage', 'savuage', 2), 1);
  assert.equal(editDistance('khamrah', 'kamrah', 2), 1);
  assert.equal(editDistance('aventus', 'xyz', 2), 3);
});

test('escapeHtml e sanitizeInput neutralizam conteúdo perigoso', () => {
  assert.equal(escapeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(sanitizeInput('<script>  Sauvage\u0000 '), 'script Sauvage');
  assert.equal(joinPt(['a', 'b', 'c']), 'a, b e c');
});

const provider = localProvider();
const names = async (q, limit = 8) => (await provider.search(q, { limit })).items.map((i) => `${i.name} | ${i.brand}`);

test('busca: perfume popular retorna o original primeiro', async () => {
  const r = await names('sauvage');
  assert.equal(r[0], 'Sauvage | Dior');
});

test('busca: tolera erros de digitação', async () => {
  assert.ok((await names('savuage')).some((n) => n.startsWith('Sauvage |')));
  assert.ok((await names('aventsu creed')).some((n) => n.startsWith('Aventus |')));
  assert.ok((await names('kamrah')).some((n) => n.startsWith('Khamrah |')));
});

test('busca: acentos são opcionais nos dois sentidos', async () => {
  assert.ok((await names('acqua di gio')).some((n) => n.startsWith('Acqua di Giò |')));
  assert.ok((await names('lancome')).every((n) => n.endsWith('| Lancôme')));
});

test('busca: perfumaria árabe e nacional', async () => {
  assert.equal((await names('khamrah'))[0], 'Khamrah | Lattafa');
  assert.ok((await names('club de nuit')).some((n) => n.includes('| Armaf')));
  assert.equal((await names('malbec'))[0], 'Malbec | O Boticário');
  assert.equal((await names('kaiak natura'))[0], 'Kaiak | Natura');
});

test('busca por marca com paginação', async () => {
  const p1 = await provider.search('lattafa', { offset: 0, limit: 8 });
  const p2 = await provider.search('lattafa', { offset: 8, limit: 8 });
  assert.ok(p1.total >= 20);
  assert.equal(p1.items.length, 8);
  assert.ok(p1.hasMore);
  assert.ok(p1.items.concat(p2.items).every((i) => i.brand === 'Lattafa'));
  const ids = new Set(p1.items.concat(p2.items).map((i) => i.id));
  assert.equal(ids.size, 16, 'páginas sem repetição');
});

test('busca: flankers e concentrações são distintos e encontráveis', async () => {
  const r = await names('sauvage elixir');
  assert.equal(r[0], 'Sauvage Elixir | Dior');
  const all = await names('sauvage', 20);
  for (const v of ['Sauvage Eau de Parfum', 'Sauvage Parfum', 'Sauvage Elixir']) assert.ok(all.some((n) => n.startsWith(`${v} |`)), v);
});

test('busca: termo inexistente retorna vazio', async () => {
  const r = await provider.search('zzqqxx perfume inexistente');
  assert.equal(r.total, 0);
});

test('busca é rápida no catálogo completo', async () => {
  const t = performance.now();
  for (const q of ['sa', 'sauv', 'oud wood', 'baccarat', 'ylang', 'tom ford']) await provider.search(q);
  assert.ok(performance.now() - t < 1500, 'seis buscas em menos de 1,5 s');
});
