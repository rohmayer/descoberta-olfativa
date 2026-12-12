/**
 * Regra única de "perfume esperado" da auditoria (base local e fontes externas).
 * Aceita o nome exato (ou um nome alternativo listado na amostra, ou um alias do registro) e também
 * o nome seguido da concentração por extenso ("Bleu de Chanel Eau de Parfum"), já que algumas fontes
 * gravam a concentração no nome. Quando a amostra exige uma concentração, ela precisa coincidir.
 * A marca no início ou no fim do nome ("L'Homme Prada", "Dior Homme") é ignorada dos dois lados — a mesma
 * regra que o build usa para reconhecer o mesmo perfume em fontes diferentes.
 */
import { normalize } from '../js/utils/text.js';
import { fhBrand } from './lib/fragrance-hunter.mjs';

/** Nome com e sem a marca no início ou no fim. "for Men"/"for Women" NÃO é removido: há perfumes distintos assim. */
function nameVariants(name, brand) {
  const n = normalize(name);
  const out = new Set([n]);
  for (const b of new Set([normalize(brand), normalize(fhBrand(brand))])) {
    if (n.startsWith(`${b} `)) out.add(n.slice(b.length + 1));
    if (n.endsWith(` ${b}`)) out.add(n.slice(0, -b.length - 1));
  }
  return [...out].filter(Boolean);
}

const CONC_SUFFIX = {
  'eau-de-parfum': ['eau de parfum', 'edp'],
  'eau-de-toilette': ['eau de toilette', 'edt'],
  'eau-de-cologne': ['eau de cologne', 'edc', 'cologne'],
  parfum: ['parfum'],
  extrait: ['extrait de parfum', 'extrait'],
  'deo-parfum': ['deo parfum'],
  'deo-colonia': ['deo colonia', 'desodorante colonia'],
};
const ALL_SUFFIXES = Object.values(CONC_SUFFIX).flat().map(normalize);

export function parseTarget([query, brand, name, conc]) {
  return {
    query,
    anyBrand: brand === '*',
    brands: brand.split('|').map(normalize),
    names: name.split('|').map(normalize),
    conc,
  };
}

function concFromSuffix(n, base) {
  const rest = n.slice(base.length).trim();
  if (!rest) return { ok: true, conc: null };
  for (const [id, list] of Object.entries(CONC_SUFFIX)) if (list.map(normalize).includes(rest)) return { ok: true, conc: id };
  return { ok: false };
}

/**
 * Mesma casa com o nome escrito de outro jeito: "By Kilian" = "Kilian" = "Kilian Paris";
 * "Initio" = "Initio Parfums Prives"; "Jovoy" = "Jovoy Paris" (a marca esperada seguida de palavras).
 */
const bare = (b) => normalize(b).replace(/^by /, '');
function sameHouse(candidate, expected) {
  const c = bare(candidate);
  return expected.some((e) => { const x = bare(e); return c === x || c.startsWith(`${x} `) || x.startsWith(`${c} `); });
}

export function isTarget(r, t) {
  if (!t.anyBrand && !sameHouse(r.brand, t.brands)) return false;
  const candidates = [...new Set([r.name, ...(r.aliases || [])].flatMap((x) => nameVariants(x, r.brand)))];
  const bases = [...new Set(t.names.flatMap((x) => nameVariants(x, r.brand)))];
  for (const n of candidates) {
    for (const base of bases) {
      if (n !== base && !(n.startsWith(`${base} `) && ALL_SUFFIXES.some((s) => n === `${base} ${s}`))) continue;
      const { ok, conc } = concFromSuffix(n, base);
      if (!ok) continue;
      const c = r.concentration || conc;
      if (!t.conc || c === t.conc) return true;
    }
  }
  return false;
}
