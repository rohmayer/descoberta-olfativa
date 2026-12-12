/**
 * Identidade de um perfume entre fontes (base local, Scento, 10ML, importações, cadastro manual).
 *
 * Dois registros são o MESMO perfume quando:
 *  - a casa é a mesma (ignorando "By" no início e sufixos como "Paris", "London", "Parfums Prives",
 *    "Perfumes": "By Kilian" = "Kilian Paris"; "Initio" = "Initio Parfums Prives");
 *  - o nome é o mesmo depois de tirar a marca do início/fim e a concentração escrita no fim do nome
 *    ("Sauvage Eau de Parfum" → "Sauvage" + EDP), ou consta como nome alternativo verificado em
 *    CANONICAL_NAMES ("Deified Tony Iommi Parfum" = "Tony Iommi Deified");
 *  - e as concentrações são iguais; ou uma delas é desconhecida E a outra foi DECLARADA pela fonte
 *    (não deduzida do nome). "Wanted" sem concentração não é unificado com "Wanted Eau de Parfum":
 *    o nome sem concentração costuma ser a versão original, que é outra.
 *
 * Flankers têm palavras a mais ("Sauvage Elixir", "Khamrah Qahwa") e NUNCA são unificados.
 * Concentrações conhecidas e diferentes ("Sauvage" EDT × "Sauvage Parfum") NUNCA são unificadas.
 * "Cologne" no fim do nome não é tratado como concentração: costuma ser outro perfume ("Dior Homme Cologne").
 */
import { normalize } from '../utils/text.js';

/**
 * Nomes alternativos confirmados como a MESMA versão (mesma casa, mesma concentração, mesma pirâmide).
 * Cada entrada registra a evidência. Só entram unificações verificadas; nunca flankers.
 */
export const CANONICAL_NAMES = [
  {
    brand: 'Xerjoff',
    name: 'Tony Iommi Deified',
    aliases: ['Deified Tony Iommi Parfum', 'Deified Tony Iommi', 'Tony Iommi Deified Parfum', 'Deified'],
    concentration: 'parfum',
    evidence: 'Verificado em 2026-12-09: Scento ("Deified Tony Iommi Parfum", concentração Parfum) e 10ML ("Tony Iommi Deified") publicam a mesma pirâmide — saída canela, maçã e açafrão; coração couro e rosa; fundo papiro, patchouli, musgo e almíscar. Mesma casa (Xerjoff), mesma versão. "Tony Iommi Monkey Special" é outro perfume e não entra.',
  },
  {
    brand: 'Valentino',
    name: 'Uomo Born in Roma',
    aliases: ['Born in Roma Uomo'],
    concentration: 'eau-de-toilette',
    evidence: 'Verificado em 2026-12-09: Scento ("Born In Roma Uomo", Eau de Toilette), 10ML ("Uomo Born in Roma", Eau de Toilette) e Fragrance Hunter ("Uomo Born in Roma") trazem folha de violeta, sálvia e vetiver (Scento e 10ML também gengibre). Mesma casa, mesma concentração. Intense, Coral Fantasy, Yellow Dream, Green Stravaganza e Extradose são flankers e não entram.',
  },
  {
    brand: 'Valentino',
    name: 'Uomo Born in Roma Green Stravaganza',
    aliases: ['Born in Roma Uomo Green Stravaganza'],
    concentration: 'eau-de-toilette',
    evidence: 'Verificado em 2026-12-09: Scento (Eau de Toilette) e 10ML publicam a mesma pirâmide — bergamota; café; vetiver. Mesmo perfume com a ordem das palavras trocada.',
  },
  {
    brand: 'Valentino',
    name: 'Uomo Born in Roma Yellow Dream',
    aliases: ['Born in Roma Uomo Yellow Dream'],
    concentration: 'eau-de-toilette',
    evidence: 'Verificado em 2026-12-09: Scento e 10ML declaram Eau de Toilette e coincidem em tangerina, lavanda/lavandim, gerânio, baunilha e cedro. Mesmo perfume com a ordem das palavras trocada.',
  },
  {
    brand: 'Valentino',
    name: 'Donna Born in Roma Green Stravaganza',
    aliases: ['Born in Roma Donna Green Stravaganza'],
    concentration: null,
    evidence: 'Verificado em 2026-12-09: Scento ("Donna Born in Roma Green Stravaganza", Eau de Parfum) e 10ML ("Born in Roma Donna Green Stravaganza", sem concentração) — mesmas palavras, mesma casa, jasmim no coração nas duas. A versão Uomo é outro perfume e não entra.',
  },
  {
    brand: 'Valentino',
    name: 'Donna Born in Roma Extradose',
    aliases: ['Born in Roma Donna Extradose'],
    concentration: null,
    // "Born in Roma Extradose" sozinho é o nome da LINHA (Donna e Uomo): só vale com a pirâmide da Donna.
    conditionalAliases: [{ name: 'Born in Roma Extradose', notes: ['blackcurrant', 'rum', 'vanilla'] }],
    evidence: 'Verificado em 2026-12-09: Fragrance Hunter ("Donna Born in Roma Extradose") e 10ML ("Born in Roma Donna Extradose") — mesmas palavras, mesma casa, rum no coração nas duas. Ficha oficial (valentino-beauty.com, MPL02808): floral ambarado com cassis, rum e baunilha; Eau de Parfum no site internacional e "Le Parfum" no site dos EUA (por isso a concentração canônica fica em aberto). A Uomo Extradose (MPL02809) é fougère amadeirada com vetiver, especiarias e lavandim. O registro Scento "Born in Roma Extradose" (Eau de Parfum; cassis, rum, baunilha) tem a pirâmide da Donna e nenhuma nota da Uomo: unificado SOMENTE quando a pirâmide confere, porque o nome sozinho é o da linha.',
  },
  {
    brand: 'Valentino',
    name: 'Donna Born in Roma Purple Melancholia',
    aliases: ['Born in Roma Donna Purple Melancholia'],
    // valentino.com vende a versão UOMO (Eau de Toilette) como "Born In Roma Purple Melancholia": o nome
    // sozinho só é unificado com a Donna quando a concentração (Eau de Parfum) e a pirâmide conferem.
    conditionalAliases: [{ name: 'Born in Roma Purple Melancholia', concentration: 'eau-de-parfum', notes: ['plum', 'osmanthus'] }],
    concentration: 'eau-de-parfum',
    evidence: 'Verificado em 2026-12-09: ficha oficial (valentino-beauty.us MPL028081; valentino-beauty.com MPL03006): Donna Purple Melancholia, Eau de Parfum, floral quente — ameixa; osmanthus; baunilha. Uomo Purple Melancholia (MPL028091/MPL03001): Eau de Toilette, ambarado aromático amadeirado — cardamomo; lavandim; acorde de coco. O registro Scento "Born in Roma Purple Melancholia" (Eau de Parfum; ameixa, osmanthus, baunilha) é a Donna; o Fragrance Hunter ("Donna Born in Roma Purple Melancholia": ameixa, osmanthus, jasmim) também.',
  },
  {
    brand: 'Lancôme',
    name: 'La Nuit Trésor',
    aliases: ['Tresor la Nuit', 'Trésor la Nuit'],
    concentration: 'eau-de-parfum',
    evidence: 'Verificado em 2026-12-09: 10ML ("La Nuit Trésor", Eau de Parfum) e Fragrance Hunter ("Tresor la Nuit") publicam lichia, framboesa, baunilha, praliné e patchouli; Scento ("La Nuit Trésor", Eau de Parfum) traz rosa, lichia, praliné, baunilha e incenso. Mesma versão. Intense, À la Folie, Caresse e Fleur de Nuit são flankers e não entram.',
  },
  {
    brand: 'Guerlain',
    name: 'Aqua Allegoria Forte Nerolia Vetiver',
    aliases: ['Aqua Allegoria Nerolia Vetiver Forte'],
    concentration: 'eau-de-parfum',
    evidence: 'Verificado em 2026-12-09: Scento e Fragrance Hunter publicam pirâmides idênticas (bergamota, petitgrain, figo; neroli, figo, rosa; vetiver, cedro, fava-tonka); 10ML ("Aqua Allegoria Nerolia Vetiver Forte") declara Eau de Parfum com neroli, figo, vetiver e fava-tonka. "Aqua Allegoria Nerolia Vetiver" (Eau de Toilette, sem Forte) é outro perfume e não entra.',
  },
  // Revisão geral de duplicidades (2026-12-12). Nomes curtos e genéricos ("Now", "Interlude", "Shades") só
  // valem com a pirâmide conferida (conditionalAliases), porque podem nomear outra versão em outra fonte.
  {
    brand: 'Le Labo',
    name: 'Thé Noir 29',
    aliases: ['Noir 29'],
    concentration: 'eau-de-parfum',
    evidence: 'Verificado em 2026-12-12: a Scento publica "Thé Noir 29" e "Noir 29" com a mesma concentração (Eau de Parfum), a mesma família e notas idênticas (chá, bergamota, figo, louro, cedro, vetiver, almíscar). "Noir 29" é forma abreviada do mesmo perfume.',
  },
  {
    brand: 'Mancera',
    name: 'Gold Intensitive Aoud',
    aliases: ['Intensitive Aoud Gold'],
    concentration: null,
    evidence: 'Verificado em 2026-12-12: o Fragrance Hunter publica "Gold Intensitive Aoud" e "Intensitive Aoud Gold" com notas idênticas (rosa, gerânio, madeiras; âmbar, almíscar). Mesmas palavras em outra ordem. "Black Intensitive Aoud" e as demais cores são outros perfumes e não entram.',
  },
  {
    brand: 'Tommy Hilfiger',
    name: 'Tommy Now',
    aliases: [],
    conditionalAliases: [{ name: 'Now', notes: ['ambroxan', 'cardamom', 'geranium'] }],
    concentration: null,
    evidence: 'Verificado em 2026-12-12: o Fragrance Hunter publica "Now" e "Tommy Now" (Tommy Hilfiger) com notas idênticas (bergamota, tangerina; gerânio, gengibre, cardamomo; ambroxan, musgo de carvalho). "Tommy Girl Now" é outro perfume e não entra.',
  },
  {
    brand: 'Amouage',
    name: 'Interlude Man',
    aliases: [],
    conditionalAliases: [{ name: 'Interlude', notes: ['oregano', 'opoponax', 'pimento'] }],
    concentration: null,
    evidence: 'Verificado em 2026-12-12: o Fragrance Hunter publica "Interlude" e "Interlude Man" com a mesma pirâmide (bergamota, orégano, pimenta-da-jamaica; âmbar, incenso, láudano, opopânace; couro, oud, patchouli, sândalo), diferindo só por baunilha a mais no primeiro. Interlude Woman, Interlude 53 e Interlude Black Iris são outros perfumes e não entram.',
  },
  {
    brand: 'Versace',
    name: 'Eros Eau de Toilette',
    aliases: ['Eros', 'Eros EDT'],
    concentration: 'eau-de-toilette',
    evidence: 'Verificado em 2026-12-12: Fragrance Hunter ("Eros", sem concentração) e Scento ("Eros Eau de Toilette") publicam notas idênticas (menta, limão, maçã; fava-tonka, ambroxan, gerânio; baunilha, vetiver, musgo de carvalho, cedro). O nome sem qualificativo é o Eros original, Eau de Toilette; o nome canônico mantém a concentração escrita, como na base de relatos. Eros Eau de Parfum, Eros Parfum, Eros Flame e Eros pour Femme são outros perfumes e não entram.',
  },
  {
    brand: 'Armaf',
    name: 'Sauville pour Homme',
    aliases: [],
    conditionalAliases: [{ name: 'Sauville', notes: ['mint', 'ambroxan', 'labdanum'] }],
    concentration: 'eau-de-parfum',
    evidence: 'Verificado em 2026-12-12: Fragrance Hunter ("Sauville") e Scento ("Sauville pour Homme", Eau de Parfum) publicam pirâmides idênticas (menta, limão, pimenta; sálvia, pimenta-rosa, lavanda; vetiver, ambroxan, patchouli, cedro, láudano).',
  },
  {
    brand: 'Armaf',
    name: 'Shades Men',
    aliases: [],
    conditionalAliases: [{ name: 'Shades', notes: ['pineapple', 'violet-leaf', 'rosemary'] }],
    concentration: null,
    evidence: 'Verificado em 2026-12-12: Fragrance Hunter ("Shades") e Scento ("Shades Men") publicam a mesma pirâmide (bergamota, cardamomo, lima, abacaxi, ameixa, folha de violeta; gerânio, jasmim, alecrim, sálvia; âmbar cinzento, cedro, patchouli, sândalo, almíscar). "Shades Wood" é outro perfume e não entra.',
  },
  {
    brand: 'Armaf',
    name: 'Le Parfait pour Homme',
    aliases: [],
    conditionalAliases: [{ name: 'Le Parfait', notes: ['blackcurrant', 'pineapple', 'ambergris'] }],
    concentration: null,
    evidence: 'Verificado em 2026-12-12: Fragrance Hunter ("Le Parfait") e Scento ("Le Parfait pour Homme") publicam a mesma pirâmide (cassis, abacaxi, limão, bergamota; jasmim, rosa; âmbar cinzento, almíscar, patchouli, baunilha), com "notas especiadas" a mais na Scento. "Le Parfait pour Femme" (notas diferentes), Azure, Adika, Opus, Panache e Mon Amour são outros perfumes e não entram.',
  },
  {
    brand: 'Armaf',
    name: 'Le Parfait Azure Femme',
    aliases: [],
    conditionalAliases: [{ name: 'Le Parfait Azure', notes: ['peach', 'osmanthus', 'tobacco'] }],
    concentration: 'eau-de-parfum',
    evidence: 'Verificado em 2026-12-12: Fragrance Hunter ("Le Parfait Azure") e Scento ("Le Parfait Azure Femme", Eau de Parfum) publicam pirâmides idênticas (cardamomo, bergamota, pêssego, rosa; ameixa, osmanto, jasmim, maçã, tuberosa; sândalo, baunilha, tabaco).',
  },
];

const HOUSE_SUFFIXES = ['parfums prives', 'paris', 'london', 'milano', 'new york', 'perfumes', 'parfums', 'fragrances'];
const CONC_SUFFIXES = [
  ['extrait de parfum', 'extrait'], ['eau de parfum intense', null], ['eau de parfum', 'eau-de-parfum'],
  ['eau de toilette', 'eau-de-toilette'], ['eau de cologne', 'eau-de-cologne'], ['extrait', 'extrait'],
  ['deo parfum', 'deo-parfum'], ['deo colonia', 'deo-colonia'], ['desodorante colonia', 'deo-colonia'],
  ['parfum', 'parfum'], ['edp', 'eau-de-parfum'], ['edt', 'eau-de-toilette'], ['edc', 'eau-de-cologne'],
];

/** Chave da casa: "By Kilian", "Kilian Paris" e "Kilian" → "kilian". */
export function houseKey(brand) {
  let b = normalize(brand).replace(/^by /, '');
  for (const s of HOUSE_SUFFIXES) if (b.endsWith(` ${s}`) && b.length > s.length + 2) { b = b.slice(0, -s.length - 1); break; }
  return b;
}

const canonicalIndex = new Map();
/** Nomes ambíguos (o mesmo nome é usado para mais de uma versão): só valem com concentração e notas conferidas. */
const conditionalIndex = new Map();
for (const c of CANONICAL_NAMES) {
  for (const n of [c.name, ...c.aliases]) canonicalIndex.set(`${houseKey(c.brand)}|${normalize(n)}`, c);
  for (const cond of c.conditionalAliases || []) {
    const k = `${houseKey(c.brand)}|${normalize(cond.name)}`;
    conditionalIndex.set(k, [...(conditionalIndex.get(k) || []), { entry: c, cond }]);
  }
}

function stripBrand(n, brand) {
  for (const b of new Set([normalize(brand), houseKey(brand)])) {
    if (!b) continue;
    if (n.startsWith(`${b} `)) n = n.slice(b.length + 1);
    if (n.endsWith(` ${b}`)) n = n.slice(0, -b.length - 1);
  }
  return n;
}

/**
 * Identidade de um item: { key, concentration }. `concentration` é a declarada no registro, a escrita
 * no fim do nome ou a da entrada canônica (nessa ordem).
 */
export function identityOf(item) {
  const house = houseKey(item.brand);
  const canon = canonicalEntry(item);
  if (canon) return { key: `${house}|${normalize(canon.name)}`, concentration: item.concentration || canon.concentration || null, named: false };
  let n = stripBrand(normalize(item.name), item.brand);
  let conc = null;
  for (const [suffix, id] of CONC_SUFFIXES) {
    if (n.endsWith(` ${suffix}`) && n.length > suffix.length + 1) {
      if (!id) break; // "Eau de Parfum Intense" é outra versão: mantém o nome inteiro
      n = n.slice(0, -suffix.length - 1);
      conc = id;
      break;
    }
  }
  // named: a concentração está escrita no nome ("Wanted Eau de Parfum"), o que distingue a versão.
  return { key: `${house}|${n}`, concentration: item.concentration || conc, named: Boolean(conc) };
}

/** Concentrações compatíveis entre duas identidades de mesma chave. */
function compatible(x, y) {
  if (x.concentration && y.concentration) return x.concentration === y.concentration;
  if (!x.concentration && !y.concentration) return true;
  const known = x.concentration ? x : y;
  return !known.named;
}

/** Mesmo perfume? Mesma identidade e concentrações compatíveis. */
export function samePerfume(a, b) {
  const x = identityOf(a);
  const y = identityOf(b);
  return x.key === y.key && compatible(x, y);
}

/**
 * Elimina duplicados mantendo a ORDEM e o PRIMEIRO de cada perfume (a base local vem antes das
 * fontes externas, por isso prevalece).
 */
export function dedupeItems(items) {
  const groups = new Map(); // key → identidades já aceitas
  const out = [];
  for (const it of items) {
    const id = identityOf(it);
    const seen = groups.get(id.key) || [];
    if (seen.some((x) => compatible(x, id))) continue;
    seen.push(id);
    groups.set(id.key, seen);
    out.push(it);
  }
  return out;
}

/** Nome canônico (para exibir um nome único quando a fonte usa um nome alternativo verificado). */
export function canonicalName(item) {
  return canonicalEntry(item)?.name || item.name;
}

/** Entrada canônica do item (nome alternativo verificado), ou null. */
export function canonicalEntry(item) {
  const house = houseKey(item.brand);
  const full = normalize(item.name);
  const names = [full, stripBrand(full, item.brand)];
  for (const n of names) {
    const c = canonicalIndex.get(`${house}|${n}`);
    // Concentração declarada diferente da versão verificada: é outro perfume, não recebe o nome canônico.
    if (c) return c.concentration && item.concentration && item.concentration !== c.concentration ? null : c;
  }
  for (const n of names) {
    for (const { entry, cond } of conditionalIndex.get(`${house}|${n}`) || []) {
      if (cond.concentration && item.concentration !== cond.concentration) continue;
      const ids = new Set(Object.values(item.notes || {}).flat());
      if (cond.notes && !cond.notes.every((x) => ids.has(x))) continue;
      return entry;
    }
  }
  return null;
}
