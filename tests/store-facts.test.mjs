/**
 * Extração de fatos de páginas de produto (tools/lib/store-facts.mjs). Páginas FICTÍCIAS: nenhum texto de
 * loja real entra nos testes.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseProductText, cleanProductName, isPerfumeProduct, inspirationFromText, htmlToLines, productDescriptionBlock } from '../tools/lib/store-facts.mjs';

test('pirâmide rotulada: valores na mesma linha ou na seguinte; "Iso E Super" é um material só', () => {
  const f = parseProductText([
    'Uma fragrância envolvente para noites especiais. Texto de venda que não é lido.',
    'Eau de Parfum',
    'Família Olfativa:', 'Amadeirado|Aromático',
    'Notas de Topo: Bergamota, Iso E Super e Pimenta Rosa',
    'Notas de Corpo:', 'Jasmim · Rosa',
    'Fundo', 'Âmbar e Almíscar',
    'Composição:', 'Álcool, Parfum, Linalool, Limonene',
  ]);
  assert.deepEqual(f.top, ['Bergamota', 'Iso E Super', 'Pimenta Rosa']);
  assert.deepEqual(f.heart, ['Jasmim', 'Rosa']);
  assert.deepEqual(f.base, ['Âmbar', 'Almíscar']);
  assert.equal(f.familyLabel, 'Amadeirado Aromático');
  assert.equal(f.concentrationLabel, 'Eau de Parfum');
  assert.deepEqual(f.flat, [], 'com pirâmide, nenhuma lista solta');
});

test('nada é inventado: sem rótulo, sem notas; texto corrido não vira nota; INCI fica de fora', () => {
  const f = parseProductText(['Abre com bergamota e termina em baunilha, um rastro quente.', 'Composition:', 'Alcohol, Parfum, Coumarin']);
  assert.deepEqual([f.top, f.heart, f.base, f.flat], [[], [], [], []]);
  assert.equal(f.concentrationLabel, null);
  assert.equal(f.familyLabel, null);
});

test('produto capilar ou corporal não é perfume', () => {
  const hair = parseProductText(['Notas: Rosa, Cereja', 'Com D-pantenol', 'Fórmula zero álcool']);
  assert.equal(isPerfumeProduct({ title: 'Rosa & Cereja', url: 'https://loja.example/produtos/rosa-cereja/', facts: hair }), false);
  for (const title of ['Kit Presente Aurora', 'Body Splash Aurora', 'Perfume Cabelo e Corpo Aurora', 'Loção Hidratante Aurora', 'Duo Mini Perfumes']) {
    assert.equal(isPerfumeProduct({ title, url: 'https://loja.example/produtos/x/', facts: parseProductText(['Notas: Rosa']) }), false, title);
  }
  assert.equal(isPerfumeProduct({ title: 'Aurora', url: 'https://loja.example/produtos/aurora/', facts: parseProductText(['Notas: Rosa, Baunilha']) }), true);
});

test('nome: tamanho, público e concentração saem do título; caixa alta vira título próprio', () => {
  assert.deepEqual(cleanProductName('AURORA NOIR - Inspiração Olfativa: Outra Casa Original', 'Casa Teste'), { name: 'Aurora Noir', alias: null, concentrationLabel: null, audience: null });
  assert.deepEqual(cleanProductName('Casa Aurora 50ml/100ml', 'Casa Teste'), { name: 'Casa Aurora', alias: 'Aurora', concentrationLabel: null, audience: null });
  assert.deepEqual(cleanProductName('Perfume Masculino Aurora Deo Parfum 100 ml', 'Outra'), { name: 'Aurora', alias: null, concentrationLabel: 'Deo Parfum', audience: 'masculino' });
  assert.equal(inspirationFromText('AURORA - Inspiração Olfativa: Original X', ''), 'Original X');
  assert.equal(inspirationFromText('Aurora 50ml', 'https://loja.example/produtos/aurora-referencia-olfativa-original-x-55-ml/'), 'original x');
});

test('só o bloco de descrição do produto da página é lido (menu e vitrines ficam de fora)', () => {
  const html = `<nav><a>Eau de Parfum</a></nav>
    <h1 data-store="product-name-42">Aurora</h1>
    <div data-store="product-description-42"><p>Notas de Topo: Pera</p></div>
    <div id="ns-block-related"><h3 data-store="product-item-name-7">Outro</h3><p>Notas de Topo: Limão</p></div>`;
  const lines = htmlToLines(productDescriptionBlock(html, '42'));
  const f = parseProductText(lines);
  assert.deepEqual(f.top, ['Pera']);
  assert.equal(f.concentrationLabel, null, '"Eau de Parfum" do menu não vira concentração');
});
