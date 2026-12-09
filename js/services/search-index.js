/**
 * Índice de busca em memória para o catálogo local.
 *
 * - Índice invertido de tokens (nome, marca, nomes alternativos, concentração).
 * - Correspondência exata, por prefixo, por trecho e com tolerância a erros de digitação
 *   (Damerau-Levenshtein limitado), sem acentos e sem diferenciar maiúsculas.
 * - O custo de cada consulta cresce com o número de tokens DISTINTOS, não com o número
 *   de perfumes, o que mantém a busca rápida em catálogos grandes.
 */
import { normalize, tokenize, editDistance, typoBudget } from '../utils/text.js';

const CONCENTRATION_TOKENS = {
  'eau-de-parfum': ['eau', 'de', 'parfum', 'edp'],
  'eau-de-toilette': ['eau', 'de', 'toilette', 'edt'],
  'eau-de-cologne': ['eau', 'de', 'cologne', 'edc', 'colonia'],
  parfum: ['parfum', 'perfume'],
  extrait: ['extrait', 'extrato'],
  elixir: ['elixir'],
};

const STOPWORDS = new Set(['de', 'du', 'la', 'le', 'the', 'eau', 'by', 'and', 'e', 'pour', 'of']);

/** Abreviações usuais de marcas (o que as pessoas digitam na busca). */
const BRAND_SEARCH_ALIASES = {
  'yves saint laurent': ['ysl'], 'calvin klein': ['ck'], 'dolce and gabbana': ['dg'], 'jean paul gaultier': ['jpg'],
  'maison francis kurkdjian': ['mfk'], 'parfums de marly': ['pdm'], 'giorgio armani': ['armani'], rabanne: ['paco'],
  'carolina herrera': ['ch'], 'tom ford': ['tf'], 'initio parfums prives': ['initio'], 'kilian paris': ['kilian'],
};

/** "n 5" → "n5", "9 pm" → "9pm": junta pares de partes curtas/numéricas, como as pessoas costumam digitar. */
function compactTokens(n) {
  const parts = n.split(' ').filter(Boolean);
  const out = [];
  for (let i = 0; i < parts.length - 1; i++) {
    const a = parts[i];
    const b = parts[i + 1];
    if ((a.length <= 2 || /^\d+$/.test(a)) && (b.length <= 2 || /^\d+$/.test(b))) out.push(a + b);
  }
  return out;
}

export class SearchIndex {
  /** @param {Array<{id,name,brand,aliases?,concentration?,popularity?}>} entries */
  constructor(entries) {
    this.entries = entries.map((e, i) => {
      const nName = normalize(e.name);
      const nBrand = normalize(e.brand);
      const aliases = (e.aliases || []).map(normalize).filter(Boolean);
      const tokens = new Set([
        ...tokenize(e.name),
        ...tokenize(e.brand),
        ...aliases.flatMap((a) => a.split(' ')),
        ...(CONCENTRATION_TOKENS[e.concentration] || []),
        ...(BRAND_SEARCH_ALIASES[nBrand] || []),
        ...compactTokens(nName),
        ...aliases.flatMap(compactTokens),
      ]);
      return { i, ref: e, nName, nBrand, aliases, full: `${nBrand} ${nName}`, tokens };
    });
    this.tokenMap = new Map();
    for (const e of this.entries) {
      for (const t of e.tokens) {
        if (!this.tokenMap.has(t)) this.tokenMap.set(t, []);
        this.tokenMap.get(t).push(e.i);
      }
    }
    this.vocabulary = [...this.tokenMap.keys()].sort();
  }

  /** Tokens do vocabulário compatíveis com um token da consulta, com a qualidade da correspondência. */
  matchToken(q) {
    const out = new Map();
    const exact = this.tokenMap.get(q);
    if (exact) out.set(q, 1);
    // Prefixo: busca binária no vocabulário ordenado.
    let lo = 0;
    let hi = this.vocabulary.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.vocabulary[mid] < q) lo = mid + 1;
      else hi = mid;
    }
    for (let k = lo; k < this.vocabulary.length && this.vocabulary[k].startsWith(q); k++) {
      if (!out.has(this.vocabulary[k])) out.set(this.vocabulary[k], 0.8);
    }
    const budget = typoBudget(q);
    if (q.length >= 3) {
      for (const t of this.vocabulary) {
        if (out.has(t)) continue;
        if (q.length >= 4 && t.includes(q)) out.set(t, 0.6);
        else if (budget) {
          const d = editDistance(q, t, budget);
          if (d <= budget) out.set(t, 0.7 - 0.15 * d);
          else if (t.length > q.length + 1) {
            // Erro de digitação em palavra ainda incompleta: compara com o prefixo.
            const dp = editDistance(q, t.slice(0, q.length), budget);
            if (dp <= Math.min(1, budget)) out.set(t, 0.5);
          }
        }
      }
    }
    return out;
  }

  /**
   * @returns {{items: Array<{ref, score}>, total: number}}
   */
  search(query, { offset = 0, limit = 20 } = {}) {
    const nq = normalize(query);
    if (!nq) return { items: [], total: 0 };
    let qTokens = nq.split(' ');
    const meaningful = qTokens.filter((t) => !STOPWORDS.has(t));
    if (meaningful.length) qTokens = meaningful;

    const scores = new Map();
    let first = true;
    for (const qt of qTokens) {
      const matches = this.matchToken(qt);
      const rowScores = new Map();
      for (const [tok, quality] of matches) {
        for (const i of this.tokenMap.get(tok)) {
          if ((rowScores.get(i) || 0) < quality) rowScores.set(i, quality);
        }
      }
      if (first) {
        for (const [i, s] of rowScores) scores.set(i, s);
        first = false;
      } else {
        for (const i of [...scores.keys()]) {
          if (rowScores.has(i)) scores.set(i, scores.get(i) + rowScores.get(i));
          else scores.delete(i);
        }
      }
      if (!scores.size) break;
    }

    const results = [];
    for (const [i, s] of scores) {
      const e = this.entries[i];
      let score = s / qTokens.length;
      if (e.nName === nq || e.full === nq || e.aliases.includes(nq)) score += 1.2;
      else if (e.nName.startsWith(nq) || e.full.startsWith(nq)) score += 0.6;
      else if (e.full.includes(nq)) score += 0.3;
      if (e.nBrand === nq) score += 0.4;
      // Nomes curtos primeiro (o original antes das versões e flankers).
      score -= Math.min(0.2, e.nName.length / 400);
      if (e.ref.popularity != null) score += 0.02; // desempate: perfume com posição de popularidade conhecida na fonte
      results.push({ ref: e.ref, score });
    }
    results.sort((a, b) => b.score - a.score || (a.ref.popularity ?? 1e9) - (b.ref.popularity ?? 1e9) || String(a.ref.id).localeCompare(String(b.ref.id)));
    return { items: results.slice(offset, offset + limit), total: results.length };
  }
}
