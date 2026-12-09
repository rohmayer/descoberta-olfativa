/**
 * Relevância textual da PESQUISA (identidade comercial do perfume), igual para todas as fontes.
 *
 * A pesquisa procura um perfume pelo nome e pela marca; não é recomendação por semelhança.
 * Regras:
 *  - cada termo significativo da consulta precisa corresponder a uma palavra do nome, da marca
 *    ou de um apelido verificado (exato, prefixo, trecho ou pequeno erro de digitação);
 *  - termos de concentração (EDP, EDT, Parfum, Extrait…) e de público em inglês ("for men",
 *    "for women") não excluem perfumes: só reordenam;
 *  - um resultado que corresponde apenas à marca ou a uma palavra genérica, quando a consulta
 *    tem outros termos, é descartado ("Amouage Outlands" não traz "Reflection Man").
 */
import { normalize, editDistance, typoBudget } from '../utils/text.js';

export const STOPWORDS = new Set(['de', 'du', 'la', 'le', 'the', 'eau', 'by', 'and', 'e', 'pour', 'of', 'des', 'di', 'da', 'do', 'al', 'el']);

/** Termos que indicam concentração: nunca eliminam um perfume, só ajudam a ordenar. */
export const SOFT_CONCENTRATION_TOKENS = new Set(['edp', 'edt', 'edc', 'extrait', 'extrato', 'toilette', 'cologne', 'colonia', 'parfum', 'perfume', 'deo', 'desodorante']);

/**
 * Público em inglês dos títulos de varejo ("Touch for Men", "Eternity for Women"): o perfume pode estar
 * cadastrado só como "Touch". Só reordena (o perfume que tem a palavra no nome vem antes). "Man", "Woman",
 * "Homme" e "Homem" NÃO entram: fazem parte de nomes (Reflection Man, Dior Homme, Natura Homem).
 */
export const SOFT_AUDIENCE_TOKENS = new Set(['men', 'women', 'masculino', 'feminino', 'masculina', 'feminina']);
const isSoft = (t) => SOFT_CONCENTRATION_TOKENS.has(t) || SOFT_AUDIENCE_TOKENS.has(t);

/** Concentração pedida na consulta (ou null). */
export function queryConcentration(nq) {
  if (/\b(deo|desodorante) (parfum|perfume)\b/.test(nq)) return 'deo-parfum';
  if (/\b(deo|desodorante) colonia\b/.test(nq)) return 'deo-colonia';
  if (/\b(edp|eau de parfum)\b/.test(nq)) return 'eau-de-parfum';
  if (/\b(edt|eau de toilette|toilette)\b/.test(nq)) return 'eau-de-toilette';
  if (/\b(edc|eau de cologne|colonia)\b/.test(nq)) return 'eau-de-cologne';
  if (/\b(extrait|extrato)\b/.test(nq)) return 'extrait';
  if (/\bparfum$/.test(nq) && !/\b(le|la|eau de) parfum$/.test(nq)) return 'parfum';
  return null;
}

/** Separa a consulta em termos obrigatórios e termos de concentração. */
export function parseQuery(query) {
  const nq = normalize(query);
  const all = nq ? nq.split(' ') : [];
  // "for" só é opcional antes de "men"/"women" ("Oud for Glory" continua exigindo "for").
  const audienceFor = new Set(all.map((t, i) => (t === 'for' && SOFT_AUDIENCE_TOKENS.has(all[i + 1]) ? i : -1)).filter((i) => i >= 0));
  const meaningful = all.filter((t, i) => !STOPWORDS.has(t) && !audienceFor.has(i));
  const base = meaningful.length ? meaningful : all;
  let hard = base.filter((t) => !isSoft(t));
  let soft = base.filter(isSoft);
  if (!hard.length) { hard = soft; soft = []; }
  return { nq, hard, soft, concentration: queryConcentration(nq) };
}

/** Qualidade da correspondência de um termo da consulta com uma palavra (0 = não corresponde). */
export function tokenQuality(q, t) {
  if (q === t) return 1;
  if (t.startsWith(q) && q.length >= 2) return 0.8;
  if (q.length >= 4 && t.includes(q)) return 0.6;
  const budget = typoBudget(q);
  if (budget && q.length >= 4) {
    // Palavras de 4 letras: erro de digitação só mantendo a primeira letra ("zara" não vira "para").
    if (q.length === 4 && q[0] !== t[0]) return 0;
    const d = editDistance(q, t, budget);
    if (d <= budget) return 0.7 - 0.15 * d;
    if (q.length >= 5 && t.length > q.length + 1 && editDistance(q, t.slice(0, q.length), budget) <= Math.min(1, budget)) return 0.5;
  }
  return 0;
}

const bestQuality = (q, words) => words.reduce((m, w) => Math.max(m, tokenQuality(q, w)), 0);

/**
 * Pontuação de relevância de um perfume para a consulta, ou 0 quando não é relevante.
 * @param {ReturnType<typeof parseQuery>|string} parsed
 * @param {{name:string, brand?:string, aliases?:string[], concentration?:string|null}} item
 * @param {string[]} [brandAliases] abreviações da marca (ysl, ck…)
 */
export function relevanceScore(parsed, item, brandAliases = []) {
  const q = typeof parsed === 'string' ? parseQuery(parsed) : parsed;
  if (!q.hard.length) return 0;
  const nName = normalize(item.name);
  const nBrand = normalize(item.brand);
  const aliases = (item.aliases || []).map(normalize).filter(Boolean);
  const nameWords = [...new Set([...nName.split(' '), ...aliases.flatMap((a) => a.split(' ')), ...compactWords(nName)])].filter(Boolean);
  const brandWords = [...new Set([...nBrand.split(' '), ...brandAliases])].filter(Boolean);
  let sum = 0;
  let nameHits = 0;
  for (const t of q.hard) {
    const inName = bestQuality(t, nameWords);
    const inBrand = bestQuality(t, brandWords);
    const best = Math.max(inName, inBrand);
    if (!best) return 0;
    if (inName >= inBrand) nameHits++;
    sum += best;
  }
  const brandOnlyQuery = q.hard.every((t) => bestQuality(t, brandWords) >= 0.8);
  // Consulta com marca + nome: precisa acertar o nome, não só a marca.
  if (!nameHits && !brandOnlyQuery) return 0;
  let score = sum / q.hard.length;
  for (const t of q.soft) if (bestQuality(t, nameWords) >= 0.8) score += 0.05;
  const full = `${nBrand} ${nName}`;
  const core = q.hard.join(' ');
  // Artigo no início do nome ("The One", "Le Male") não atrapalha a correspondência exata.
  const nCore = nName.replace(/^(?:the|le|la|les|l|el|al|il|o|a)\s+/, '');
  if (nName === q.nq || full === q.nq || aliases.includes(q.nq) || nName === core || full === core || nCore === core) score += 1.2;
  else if (q.nq.includes(' ') && (nName.startsWith(q.nq) || full.startsWith(q.nq))) score += 0.8;
  else if (nName.startsWith(core) || full.startsWith(core) || nCore.startsWith(core)) score += 0.6;
  else if (full.includes(core)) score += 0.3;
  if (q.concentration && item.concentration) score += item.concentration === q.concentration ? 0.3 : -0.3;
  return score;
}

/** "n 5" → "n5", "9 pm" → "9pm". */
export function compactWords(n) {
  const parts = n.split(' ').filter(Boolean);
  const out = [];
  for (let i = 0; i < parts.length - 1; i++) {
    const a = parts[i];
    const b = parts[i + 1];
    if ((a.length <= 2 || /^\d+$/.test(a)) && (b.length <= 2 || /^\d+$/.test(b))) out.push(a + b);
  }
  return out;
}

/**
 * O resultado é exatamente o perfume pedido (o nome, sem a marca, tem as mesmas palavras distintivas da
 * consulta)? Consulta só com a marca conta como exata. Usado para decidir se vale consultar as fontes
 * externas mesmo quando a base local já trouxe vários resultados (ex.: "hawas" só com "Hawas Ice").
 */
export function isExactMatch(parsed, item, brandAliases = []) {
  const q = typeof parsed === 'string' ? parseQuery(parsed) : parsed;
  const nBrand = normalize(item.brand);
  const brandWords = new Set([...nBrand.split(' '), ...brandAliases].filter(Boolean));
  const rest = q.hard.filter((t) => !brandWords.has(t));
  if (!rest.length) return true;
  const want = [...new Set(rest)].sort().join(' ');
  const words = (n) => {
    let s = normalize(n);
    if (s.startsWith(`${nBrand} `)) s = s.slice(nBrand.length + 1);
    if (s.endsWith(` ${nBrand}`)) s = s.slice(0, -nBrand.length - 1);
    return [...new Set(s.split(' ').filter((t) => t && !STOPWORDS.has(t) && !isSoft(t)))].sort().join(' ');
  };
  return [item.name, ...(item.aliases || [])].some((n) => words(n) === want);
}
