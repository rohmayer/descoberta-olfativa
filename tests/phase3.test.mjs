/**
 * Fase 3: imagens de frascos (licença, concentração exata, placeholder), CTA do grupo de ofertas,
 * novas fontes de catálogo (Chanel, L'Occitane au Brésil, Azza) e categorias.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, allRecords, localProvider, readJson } from './helpers.mjs';
import { validateImageEntry } from '../tools/lib/images.mjs';
import { imageSrc } from '../js/ui/bottle.js';
import { offersGroupLink } from '../js/ui/result-view.js';
import { APP_CONFIG } from '../js/config.js';

const records = allRecords();
const byName = (brand, name, conc) => records.find((r) => r.brand === brand && r.name === name && (conc === undefined || (r.concentration || null) === conc));
const validImage = {
  brand: 'Chanel', name: 'Nº 5', concentration: 'eau-de-parfum', src: 'assets/bottles/x.jpg', width: 10, height: 20,
  alt: 'Frasco de teste', sourceUrl: 'https://commons.wikimedia.org/wiki/File:X.jpg', license: 'Domínio público',
  matchesConcentration: true, verifiedAt: '2026-12-08',
};

test('imagens: entrada válida passa; Fragrantica e sua CDN são recusadas', () => {
  assert.deepEqual(validateImageEntry(validImage), []);
  for (const url of ['https://www.fragrantica.com/x.jpg', 'https://fimgs.net/mdimg/perfume/375x500.1.jpg', 'https://fragrantica.com.br/a.jpg']) {
    assert.ok(validateImageEntry({ ...validImage, sourceUrl: url }).some((e) => e.includes('Fragrantica')), url);
  }
});

test('imagens: exige licença aceita, atribuição quando necessária e autorização registrada', () => {
  assert.ok(validateImageEntry({ ...validImage, license: 'Todos os direitos reservados' }).length);
  assert.ok(validateImageEntry({ ...validImage, license: 'CC BY-SA 4.0' }).some((e) => e.includes('atribuição')));
  assert.deepEqual(validateImageEntry({ ...validImage, license: 'CC BY-SA 4.0', author: 'A', attribution: 'Foto: A, CC BY-SA 4.0' }), []);
  assert.ok(validateImageEntry({ ...validImage, license: 'Autorização da marca', author: 'Marca', attribution: 'Cortesia' }).some((e) => e.includes('authorizationRef')));
});

test('imagens: concentração precisa ser a exata; arquivo local, sem URL externa', () => {
  assert.ok(validateImageEntry({ ...validImage, matchesConcentration: false }).length);
  assert.ok(validateImageEntry({ ...validImage, src: 'https://upload.wikimedia.org/x.jpg' }).length);
  assert.ok(validateImageEntry({ ...validImage, src: '../x.jpg' }).length);
});

test('imagens: Nº 5 EDP tem imagem autorizada; outras concentrações e flankers não herdam', () => {
  const n5 = byName('Chanel', 'Nº 5', 'eau-de-parfum');
  assert.ok(n5?.image, 'Nº 5 EDP com imagem');
  assert.equal(n5.image.license, 'Domínio público');
  assert.ok(existsSync(join(ROOT, n5.image.src)), 'arquivo hospedado localmente');
  const withImage = records.filter((r) => r.image);
  for (const r of withImage) assert.ok(r.image.sourceUrl && r.image.verifiedAt && r.image.alt, r.id);
  // Toda imagem publicada corresponde a uma entrada do registro (marca + nome + concentração exatos).
  const reg = readJson('data/source/images.json').entries;
  assert.equal(withImage.length, reg.length);
  assert.ok(!byName('Chanel', 'Coco Mademoiselle')?.image);
  // Imagem só por correspondência exata: J'adore EDP tem, as demais versões de J'adore e a marca não herdam.
  const key = (x) => `${x.brand}|${x.name}|${x.concentration}`;
  const regKeys = new Set(reg.map(key));
  for (const r of withImage) assert.ok(regKeys.has(key(r)), `imagem sem entrada exata: ${r.id}`);
  assert.ok(!records.some((r) => r.brand === 'Dior' && r.image && !/^(J'adore|Fahrenheit)$/.test(r.name)), 'nenhuma imagem herdada por marca');
  assert.ok(!records.some((r) => r.brand === 'Dior' && r.name === "J'adore" && r.concentration !== 'eau-de-parfum' && r.image), 'outras concentrações não herdam');
});

test('imagens: índice de busca leva só o caminho da miniatura; sem imagem = placeholder', async () => {
  const p = localProvider();
  const [first] = (await p.search('chanel no 5', { offset: 0, limit: 3 })).items;
  assert.equal(imageSrc(first.image), 'assets/bottles/chanel-n5-eau-de-parfum.jpg');
  const [sauvage] = (await p.search('sauvage', { offset: 0, limit: 1 })).items;
  assert.equal(imageSrc(sauvage.image), null);
  assert.equal(imageSrc('https://www.fragrantica.com/x.jpg'), null, 'URL externa nunca vira <img>');
  assert.equal(imageSrc({ src: 'javascript:alert(1)' }), null);
});

test('imagens: fotos de frascos desligadas na v1.4.4 (nada é renderizado, nem placeholder)', async () => {
  const { APP_CONFIG } = await import('../js/config.js');
  assert.equal(APP_CONFIG.features.bottleImages, false);
  const { bottle, bottleCredit } = await import('../js/ui/bottle.js');
  assert.equal(bottle({ src: 'assets/bottles/x.jpg' }), null);
  assert.equal(bottle(null), null);
  assert.equal(bottleCredit({ src: 'assets/bottles/x.jpg', credit: 'x' }), null);
});

test('imagens: CSP só permite imagens do próprio site', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /img-src 'self' data: blob:;/);
});

test('CTA do grupo de ofertas: oculto sem link válido; só https', () => {
  assert.equal(offersGroupLink({ offersGroupUrl: '' }), null);
  assert.equal(offersGroupLink({}), null);
  assert.equal(offersGroupLink({ offersGroupUrl: 'http://chat.whatsapp.com/abc' }), null);
  assert.equal(offersGroupLink({ offersGroupUrl: 'javascript:alert(1)' }), null);
  assert.equal(offersGroupLink({ offersGroupUrl: 'nao e link' }), null);
  assert.equal(offersGroupLink({ offersGroupUrl: ' https://chat.whatsapp.com/abc ' }), 'https://chat.whatsapp.com/abc');
  assert.equal(APP_CONFIG.offersGroupUrl, 'https://chat.whatsapp.com/C6Pg1bydRKvFms4UUFyoVg', 'link definitivo fornecido pelo proprietário');
  assert.equal(APP_CONFIG.instagramUrl, 'https://www.instagram.com/rogermayer_/');
});

test("catálogo: Chanel (Wikipédia, parcial, designer) e L'Occitane au Brésil (site oficial) em produção", () => {
  const chanel = records.filter((r) => r.brand === 'Chanel' && r.provenance?.type === 'curadoria-marca');
  assert.ok(chanel.length >= 6);
  for (const r of chanel) {
    assert.equal(r.category, 'designer');
    assert.equal(r.provenance.status, 'parcial');
    assert.equal(r.source.sourceType, 'base-aberta-licenciada');
    assert.ok(r.id.startsWith('intl-chanel-'), r.id);
    assert.equal(r.audience ?? null, null, 'público não declarado pela marca');
  }
  const loc = records.filter((r) => r.brand === "L'Occitane au Brésil");
  assert.equal(loc.length, 5);
  for (const r of loc) { assert.equal(r.provenance.status, 'verificado'); assert.equal(r.category, 'nacional'); }
});

test('catálogo: Azza entra por revisão de fatos; contratipo com notas da própria marca', () => {
  const file = readJson('data/source/brands/br/azza-parfums.json');
  assert.equal(file.sourcePolicy.classification, 'Curadoria factual permitida');
  assert.ok(file.sourcePolicy.restrictions.includes('imagens'), 'fotos da marca não são usadas sem licença');
  for (const r of file.records.filter((x) => x.inspiredBy && x.notes)) assert.equal(r.verification.contratipoNotesFromBrand, true, r.name);
  const prod = records.filter((r) => r.brand === 'Azza Parfums');
  assert.ok(prod.length >= 3);
  for (const r of prod) {
    assert.equal(r.provenance.fieldReview?.name?.status, 'fato-verificado', r.name);
    assert.ok(!r.image, 'sem foto sem licença');
  }
});

test('catálogo: ZARA como prioridade designer; só fatos revisados, sem textos nem fotos', () => {
  const zara = readJson('data/source/brands/intl/zara.json');
  assert.equal(zara.category, 'designer');
  for (const r of zara.records) { assert.ok(r.fieldReview); assert.ok(!r.description && !r.image); }
  assert.ok(readJson('data/source/catalog-priorities.json').international.designer.includes('ZARA'));
});
