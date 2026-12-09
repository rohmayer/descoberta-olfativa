/**
 * Regra única de "perfume esperado" da auditoria (base local e fontes externas).
 * Aceita o nome exato (ou um nome alternativo listado na amostra, ou um alias do registro) e também
 * o nome seguido da concentração por extenso ("Bleu de Chanel Eau de Parfum"), já que algumas fontes
 * gravam a concentração no nome. Quando a amostra exige uma concentração, ela precisa coincidir.
 */
import { normalize } from '../js/utils/text.js';

const CONC_SUFFIX = {
  'eau-de-parfum': ['eau de parfum', 'edp'],
  'eau-de-toilette': ['eau de toilette', 'edt'],
  'eau-de-cologne': ['eau de cologne', 'edc', 'cologne'],
  parfum: ['parfum'],
  extrait: ['extrait de parfum', 'extrait'],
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

export function isTarget(r, t) {
  if (!t.anyBrand && !t.brands.includes(normalize(r.brand))) return false;
  const candidates = [r.name, ...(r.aliases || [])].map(normalize);
  for (const n of candidates) {
    for (const base of t.names) {
      if (n !== base && !(n.startsWith(`${base} `) && ALL_SUFFIXES.some((s) => n === `${base} ${s}`))) continue;
      const { ok, conc } = concFromSuffix(n, base);
      if (!ok) continue;
      const c = r.concentration || conc;
      if (!t.conc || c === t.conc) return true;
    }
  }
  return false;
}
