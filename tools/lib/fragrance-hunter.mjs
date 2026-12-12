/**
 * Adaptador da base aberta Fragrance Hunter — "A Free Dataset of Sourced Note Lists" (CC BY 4.0).
 * https://fragrancehunter.ai/studies/fragrance-notes-dataset · espelho: github.com/jfp-lets-go/fragrance-notes-dataset
 *
 * Cada linha traz a URL da página (da marca ou de varejista) de onde as notas foram tiradas.
 * Os nomes vêm de títulos de varejo ("… Cologne for Men by …, SPRAY ON CARD"): aqui eles são
 * limpos de forma determinística, sem inventar nada — só se remove o que é embalagem/público
 * e se extrai a concentração quando escrita por extenso no título.
 */
import { normalize } from '../../js/utils/text.js';

/** Marca no dataset → nome usado no catálogo (mesma casa). */
export const BRAND_ALIASES = {
  'Paco Rabanne': 'Rabanne', 'Thierry Mugler': 'Mugler', Kilian: 'Kilian Paris', 'Jo Malone': 'Jo Malone London',
  'Dolce & Gabbana': 'Dolce&Gabbana', 'Viktor & Rolf': 'Viktor&Rolf', Hermes: 'Hermès', Lancome: 'Lancôme',
  'Estee Lauder': 'Estée Lauder', Chloe: 'Chloé', 'Frederic Malle': 'Frédéric Malle',
};

/** Famílias de acorde (rótulos editoriais da Fragrance Hunter) → características da taxonomia. */
export const ACCORD_TO_CHARACTER = {
  woody: 'woody', floral: 'floral', citrus: 'citrusy', sweet: 'sweet', spicy: 'spicy', amber: 'amber', fruity: 'fruity',
  musky: 'musky', aromatic: 'herbal', green: 'green', smoky: 'smoky', powdery: 'powdery', leather: 'leathery', fresh: 'fresh',
};

const LIST_CONC = { edp: 'eau-de-parfum', edt: 'eau-de-toilette', extrait: 'extrait', parfum: 'parfum', edc: 'eau-de-cologne' };

const CONC_PHRASES = [
  [/\beau de parfum intense\b/i, 'eau-de-parfum', 'Intense'],
  [/(?<!\ble )\bparfum intense\b/i, 'parfum', ''],
  [/\bextrait de parfum\b/i, 'extrait', ''],
  [/\beau de parfum\b/i, 'eau-de-parfum', ''],
  [/\beau de toilette \(concentre\)/i, 'eau-de-toilette', 'Concentrée'],
  [/\beau de toilette\b/i, 'eau-de-toilette', ''],
  [/\beau de cologne\b/i, 'eau-de-cologne', ''],
  [/\bparfum de luxe\b/i, 'parfum', ''],
];

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * @returns {{ name: string, concentration: string|null, form: string|null, cleaned: boolean }}
 */
export function cleanTitle(rawName, rawBrand, listConcentration = null) {
  let s = ` ${String(rawName || '').trim()} `;
  const before = s;
  const retail = /\b(perfume|cologne)\s+for\b|\bby\s+\S|\s-\s|\bspray\b|\bfor\s+(men|women|unisex)\b/i.test(s);
  if (/bubble bath|shower|body (lotion|mist|wash|cream)|deodorant|candle|hair mist/i.test(s)) return { name: '', concentration: null, form: null, cleaned: true, excluded: 'nao-e-perfume' };
  let form = null;
  if (/concentrated perfume oil|pure perfume/i.test(s)) form = 'oleo';
  // embalagem e apresentação (não fazem parte do nome do perfume)
  s = s.replace(/\(\s*new packaging\s*\)/ig, ' ')
    .replace(/\bspray on card\b|\brefill bottle\b|\bspray\b|\bsplash\b|\bpurse\b|\bpen\b/ig, ' ')
    .replace(/\s-\s*[\d.,]+\s*(oz|ml)\.?/ig, ' ')
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:fl\.?\s*)?(?:oz|ml)\b\.?/ig, ' ')
    .replace(/\(\s*\)/g, ' ')
    .replace(/\s-\s*\.\s*$/g, ' ')
    .replace(/&\s*eau de parfum\b/ig, ' ')
    .replace(/-\s*(concentrated perfume oil|pure perfume)\b/ig, ' ')
    .replace(/\bconcentrated perfume oil\b/ig, ' ');
  // "Perfume/Cologne for Men|Women|Unisex [by Marca]" e "for MEN/WOMEN" (rótulo de varejo)
  s = s.replace(/\b(perfume|cologne)\s+for\s+(men|women|unisex|him|her)\b/ig, ' ')
    .replace(/\bfor\s+(men|women|unisex)\s*$/ig, ' ')
    .replace(/\(\s*edition\s+\d{4}\s*\)/ig, ' ');
  if (retail) s = s.replace(/\bfor\s+(men|women|unisex)\b/ig, ' ');
  const brands = [rawBrand, BRAND_ALIASES[rawBrand], String(rawBrand).replace(/&/g, 'and'), 'Christian Dior', 'Dolce and Gabbana', 'Dolce & Gabbana', 'Hermes', 'Calvin Klein', 'Creed', 'Giorgio Armani', 'Givenchy', 'Guerlain', 'Lancome', 'Gucci', 'Hugo Boss', 'Jean Paul Gaultier', 'John Varvatos', 'Mancera', 'Afnan', 'Armaf', 'Al Haramain', 'Bond No. 9', 'Jo Malone', 'lattafa', 'YSL', 'D & G', 'D&G', 'Paco Rabanne', 'Prada', 'Rasasi', 'Tom Ford', 'Xerjoff', 'Lancome']
    .filter(Boolean);
  for (const b of brands) s = s.replace(new RegExp(`\\bby\\s+${escape(b)}\\b`, 'ig'), ' ');
  // concentração escrita por extenso
  let concentration = null;
  for (const [re, conc, keep] of CONC_PHRASES) {
    if (re.test(s)) {
      concentration = conc;
      const add = keep && !new RegExp(keep.slice(0, 6), 'i').test(s.replace(re, '')) ? ` ${keep} ` : ' ';
      s = s.replace(re, add);
      break;
    }
  }
  s = s.replace(/\s-\s+(millesime)\b/ig, ' ').replace(/\s+-\s*$/g, ' ').replace(/\s-\s/g, ' ');
  // marca repetida no início do nome, só em títulos de varejo ("Armaf Club de Nuit … by Armaf");
  // nomes oficiais com a marca ("Armani Code", "Versace Man") são mantidos.
  if (retail) {
    for (const b of brands) {
      const re = new RegExp(`^\\s*${escape(b)}\\s+`, 'i');
      if (re.test(s) && s.replace(re, '').trim().length > 1) { s = s.replace(re, ' '); break; }
    }
  }
  s = s.replace(/\s{2,}/g, ' ').trim().replace(/^[-–,.\s]+|[-–,\s]+$/g, '');
  // "… Parfum"/"… Perfume" sobrando no fim do título (não "Le Parfum") = concentração Parfum
  if (/(?<!\ble)\s+parfum$/i.test(s)) { s = s.replace(/\s+parfum$/i, ''); concentration = concentration || 'parfum'; }
  s = s.replace(/\s+perfume$/i, '');
  if (/\s(le|la|de|di|du)$/i.test(s)) return { name: '', concentration: null, form, cleaned: true, excluded: 'titulo-truncado' };
  // maiúsculas de títulos de varejo ("EAU" etc.) já removidas; normaliza apóstrofos colados
  s = s.replace(/\bIi\b/g, 'II').replace(/\bIii\b/g, 'III').replace(/\bIv\b/g, 'IV');
  s = s.replace(/\bLInterdit\b/g, "L'Interdit").replace(/\bDHermes\b/g, "d'Hermès").replace(/\bJadore\b/g, "J'adore").replace(/\bEau d Orange\b/g, "Eau d'Orange");
  if (!concentration && listConcentration && LIST_CONC[listConcentration]) concentration = LIST_CONC[listConcentration];
  const gendered = /\bcologne\s+for\s+men\b/i.test(before) ? 'Men' : /\bperfume\s+for\s+women\b/i.test(before) ? 'Women' : null;
  return { name: s, concentration, form, gendered, cleaned: before.trim() !== s };
}

export const fhBrand = (b) => BRAND_ALIASES[b] || b;

/** Variantes do nome para comparar com o catálogo: com e sem a marca no início ou no fim. */
export function nameVariants(name, brand) {
  const out = new Set([normalize(name)]);
  for (const b of [brand, fhBrand(brand), 'ysl', 'd and g', 'armani', 'dior', 'tom ford', 'gucci', 'prada', 'versace', 'givenchy', 'hugo boss', 'jimmy choo']) {
    const nb = normalize(b);
    const n = normalize(name);
    if (n.startsWith(`${nb} `)) out.add(n.slice(nb.length + 1));
    if (n.endsWith(` ${nb}`)) out.add(n.slice(0, -nb.length - 1));
  }
  for (const v of [...out]) if (v.startsWith('xj ')) out.add(v.slice(3)); // coleção XJ da Xerjoff
  for (const v of [...out]) if (v.endsWith(' for men') || v.endsWith(' for women')) out.add(v.replace(/ for (wo)?men$/, ''));
  return [...out].filter(Boolean);
}
export const fhKey = (brand, name) => `${normalize(fhBrand(brand))}|${normalize(name)}`;

/** Apelido sem a marca no início ("Armani My Way" → "My Way"), para a busca; o nome publicado não muda. */
export function brandlessAlias(name, brand) {
  for (const b of [brand, fhBrand(brand), 'YSL', 'D & G', 'D&G', 'Armani', 'Dior', 'Gucci', 'Prada', 'Versace', 'Givenchy', 'Tom Ford', 'Hugo Boss', 'Jimmy Choo', 'Lattafa', 'Armaf', 'Afnan', 'Rasasi']) {
    const re = new RegExp(`^${b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+`, 'i');
    if (re.test(name) && name.replace(re, '').trim().length > 1) return name.replace(re, '').trim();
  }
  return null;
}
