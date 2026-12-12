/**
 * Identidade do perfume entre fontes: duplicados unificados; flankers e concentrações diferentes preservados.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { identityOf, samePerfume, dedupeItems, CANONICAL_NAMES, houseKey } from '../js/services/identity.js';
import { CatalogService } from '../js/services/catalog-service.js';
import { APP_CONFIG } from '../js/config.js';
import { localProvider, allRecords } from './helpers.mjs';

const local = localProvider();
await local.init();

test('Tony Iommi Deified (Xerjoff): nomes alternativos da mesma versão viram um perfume canônico', () => {
  const scento = { brand: 'Xerjoff', name: 'Deified Tony Iommi Parfum', concentration: 'parfum' };
  const tenml = { brand: 'Xerjoff', name: 'Tony Iommi Deified', concentration: null };
  assert.ok(samePerfume(scento, tenml));
  assert.equal(identityOf(scento).key, 'xerjoff|tony iommi deified');
  assert.equal(identityOf(tenml).concentration, 'parfum', 'concentração confirmada pela entrada canônica');
  assert.equal(samePerfume(tenml, { brand: 'Xerjoff', name: 'Tony Iommi Monkey Special' }), false, 'outro perfume da mesma linha');
  const entry = CANONICAL_NAMES.find((c) => c.name === 'Tony Iommi Deified');
  assert.match(entry.evidence, /mesma pirâmide/);
});

test('flankers e concentrações conhecidas diferentes NUNCA são unificados', () => {
  const sauvage = { brand: 'Dior', name: 'Sauvage', concentration: 'eau-de-toilette' };
  assert.equal(samePerfume(sauvage, { brand: 'Dior', name: 'Sauvage Elixir' }), false);
  assert.equal(samePerfume(sauvage, { brand: 'Dior', name: 'Sauvage Parfum', concentration: 'parfum' }), false);
  assert.equal(samePerfume(sauvage, { brand: 'Dior', name: 'Sauvage Eau de Parfum', concentration: 'eau-de-parfum' }), false);
  assert.equal(samePerfume({ brand: 'Lattafa', name: 'Khamrah' }, { brand: 'Lattafa', name: 'Khamrah Qahwa' }), false);
  assert.equal(samePerfume({ brand: 'Lattafa', name: 'Fakhar' }, { brand: 'Lattafa', name: 'Fakhar Extrait' }), false);
  assert.equal(samePerfume({ brand: 'Dior', name: 'Homme' }, { brand: 'Dior', name: 'Homme Cologne' }), false, '"Cologne" no nome é outro perfume');
  // Sem concentração e sem ela no nome (versão original) × concentração escrita no nome: não unifica.
  assert.equal(samePerfume({ brand: 'Azzaro', name: 'Wanted' }, { brand: 'Azzaro', name: 'Wanted Eau de Parfum', concentration: 'eau-de-parfum' }), false);
});

test('mesmo perfume escrito de outro jeito é unificado', () => {
  assert.ok(samePerfume({ brand: 'Dior', name: 'Sauvage', concentration: 'eau-de-toilette' }, { brand: 'Dior', name: 'Sauvage' }), 'fonte sem concentração');
  assert.ok(samePerfume({ brand: 'Kilian Paris', name: 'Good Girl Gone Bad' }, { brand: 'By Kilian', name: 'Good Girl Gone Bad' }));
  assert.ok(samePerfume({ brand: 'Initio Parfums Prives', name: 'Side Effect' }, { brand: 'Initio', name: 'Side Effect' }));
  assert.ok(samePerfume({ brand: 'Rabanne', name: 'Phantom', concentration: 'parfum' }, { brand: 'Rabanne', name: 'Phantom Parfum', concentration: 'parfum' }));
  assert.ok(samePerfume({ brand: 'Prada', name: "L'Homme Prada", concentration: 'eau-de-parfum' }, { brand: 'Prada', name: "L'Homme" }));
  assert.equal(houseKey('Parfums de Marly'), 'parfums de marly', 'prefixo "Parfums" não é removido');
});

test('dedupeItems mantém a ordem e o primeiro de cada perfume (a base local prevalece)', () => {
  const out = dedupeItems([
    { id: 'local', brand: 'Dior', name: 'Sauvage', concentration: 'eau-de-toilette' },
    { id: 'ext1', brand: 'Dior', name: 'Sauvage' },
    { id: 'ext2', brand: 'Dior', name: 'Sauvage Elixir' },
    { id: 'ext3', brand: 'Dior', name: 'Sauvage Eau de Parfum' },
  ]);
  assert.deepEqual(out.map((x) => x.id), ['local', 'ext2', 'ext3']);
});

test('catálogo local: sem duplicados pela identidade (Phantom Parfum e Irresistible unificados)', () => {
  const recs = allRecords();
  const byKey = new Map();
  const dups = [];
  for (const r of recs) {
    const k = identityOf(r).key;
    for (const o of byKey.get(k) || []) if (samePerfume(o, r)) dups.push(`${o.id} = ${r.id}`);
    byKey.set(k, [...(byKey.get(k) || []), r]);
  }
  assert.deepEqual(dups, []);
  assert.equal(recs.filter((r) => r.brand === 'Rabanne' && /^phantom( parfum)?$/i.test(r.name) && r.concentration === 'parfum').length, 1);
  const irr = recs.filter((r) => r.brand === 'Givenchy' && /^irresistible( givenchy)?$/i.test(r.name));
  assert.equal(irr.length, 1);
  assert.ok((irr[0].aliases || []).includes('Irresistible'), 'nome descartado vira apelido de busca');
});

test('busca ao vivo: Scento e 10ML devolvendo o Deified com nomes diferentes resultam em UM perfume canônico', async () => {
  const fake = (id, items) => ({ id, label: id, enabled: true, isAvailable: () => true, async search() { return { items: items.map((x) => ({ ...x, provider: id, remote: true })) }; } });
  const svc = new CatalogService({
    providers: {
      local,
      remote: [
        fake('scento-api', [{ id: 'scento-api:deified-tony-iommi-parfum-xerjoff', name: 'Deified Tony Iommi Parfum', brand: 'Xerjoff', concentration: 'parfum' }]),
        fake('10ml', [{ id: '10ml:xerjoff-tony-iommi-deified', name: 'Tony Iommi Deified', brand: 'Xerjoff' }, { id: '10ml:xerjoff-tony-iommi-monkey-special', name: 'Tony Iommi Monkey Special', brand: 'Xerjoff' }]),
      ],
      links: [],
    },
    config: APP_CONFIG,
  });
  const res = await svc.search('tony iommi');
  const deified = res.items.filter((x) => /deified/i.test(x.name));
  assert.equal(deified.length, 1, 'um único Deified');
  assert.equal(deified[0].name, 'Tony Iommi Deified', 'nome canônico');
  assert.ok(deified[0].aliases.includes('Deified Tony Iommi Parfum'));
  assert.ok(res.items.some((x) => x.name === 'Tony Iommi Monkey Special'), 'o outro perfume da linha continua');
});

test('nomes com palavras em outra ordem só se unificam com evidência registrada', () => {
  const same = [
    [{ brand: 'Valentino', name: 'Born In Roma Uomo', concentration: 'eau-de-toilette' }, { brand: 'Valentino', name: 'Uomo Born in Roma' }],
    [{ brand: 'Valentino', name: 'Uomo Born in Roma Yellow Dream', concentration: 'eau-de-toilette' }, { brand: 'Valentino', name: 'Born in Roma Uomo Yellow Dream', concentration: 'eau-de-toilette' }],
    [{ brand: 'Valentino', name: 'Donna Born in Roma Extradose' }, { brand: 'Valentino', name: 'Born in Roma Donna Extradose' }],
    [{ brand: 'Lancôme', name: 'La Nuit Trésor', concentration: 'eau-de-parfum' }, { brand: 'Lancôme', name: 'Tresor la Nuit' }],
    [{ brand: 'Guerlain', name: 'Aqua Allegoria Forte Nerolia Vetiver' }, { brand: 'Guerlain', name: 'Aqua Allegoria Nerolia Vetiver Forte' }],
  ];
  for (const [a, b] of same) assert.ok(samePerfume(a, b), `${a.name} = ${b.name}`);
  const different = [
    [{ brand: 'Valentino', name: 'Born in Roma Donna Extradose' }, { brand: 'Valentino', name: 'Born in Roma Uomo Extradose' }],
    [{ brand: 'Valentino', name: 'Uomo Born in Roma' }, { brand: 'Valentino', name: 'Uomo Born in Roma Intense' }],
    [{ brand: 'Valentino', name: 'Born in Roma Extradose' }, { brand: 'Valentino', name: 'Donna Born in Roma Extradose' }], // sem notas: nome da linha, ambíguo
    [{ brand: 'Guerlain', name: 'Aqua Allegoria Nerolia Vetiver', concentration: 'eau-de-toilette' }, { brand: 'Guerlain', name: 'Aqua Allegoria Forte Nerolia Vetiver' }],
    [{ brand: 'Lancôme', name: 'La Nuit Trésor' }, { brand: 'Lancôme', name: 'La Nuit Trésor Intense' }],
  ];
  for (const [a, b] of different) assert.ok(!samePerfume(a, b), `${a.name} ≠ ${b.name}`);
  for (const c of CANONICAL_NAMES) assert.ok(c.evidence && /Verificado em \d{4}-\d{2}-\d{2}/.test(c.evidence), `${c.name}: evidência registrada`);
});
