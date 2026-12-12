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
import { parseQuery, compactWords as compactTokens, SOFT_AUDIENCE_TOKENS } from './relevance.js';

const CONCENTRATION_TOKENS = {
  'eau-de-parfum': ['eau', 'de', 'parfum', 'edp'],
  'eau-de-toilette': ['eau', 'de', 'toilette', 'edt'],
  'eau-de-cologne': ['eau', 'de', 'cologne', 'edc', 'colonia'],
  parfum: ['parfum', 'perfume'],
  extrait: ['extrait', 'extrato'],
  elixir: ['elixir'],
  'deo-parfum': ['deo', 'parfum', 'desodorante'],
  'deo-colonia': ['deo', 'colonia', 'desodorante'],
};


/** Abreviações usuais de marcas (o que as pessoas digitam na busca). */
export const BRAND_SEARCH_ALIASES = {
  'yves saint laurent': ['ysl'], 'calvin klein': ['ck'], 'dolce and gabbana': ['dg'], 'jean paul gaultier': ['jpg'],
  'maison francis kurkdjian': ['mfk'], 'parfums de marly': ['pdm'], 'giorgio armani': ['armani'], rabanne: ['paco'],
  'carolina herrera': ['ch'], 'tom ford': ['tf'], 'initio parfums prives': ['initio'], 'kilian paris': ['kilian'],
};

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
      return { i, ref: e, nName, nBrand, aliases, full: `${nBrand} ${nName}`, tokens, concTokens: CONCENTRATION_TOKENS[e.concentration] || [] };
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
        else if (budget && !(q.length === 4 && q[0] !== t[0])) {
          // Mesma regra de relevance.js: palavra de 4 letras só aceita erro mantendo a 1ª letra,
          // e o erro sobre prefixo exige 5 letras ou mais ("zara" não vira "para…").
          const d = editDistance(q, t, budget);
          if (d <= budget) out.set(t, 0.7 - 0.15 * d);
          else if (q.length >= 5 && t.length > q.length + 1) {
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
   * Se a consulta tem termos que não são da marca, pelo menos um deles precisa estar no nome
   * (ou num apelido). Consultas só com a marca continuam listando a casa inteira.
   */
  nameMatches(e, qTokens) {
    const brandWords = [...e.nBrand.split(' '), ...(BRAND_SEARCH_ALIASES[e.nBrand] || [])];
    const isBrandWord = (t) => brandWords.some((b) => b === t || (t.length >= 2 && b.startsWith(t)));
    const rest = qTokens.filter((t) => !isBrandWord(t));
    if (!rest.length) return [];
    if (!e.nameWords) e.nameWords = new Set([...e.nName.split(' '), ...e.aliases.flatMap((a) => a.split(' ')), ...compactTokens(e.nName), ...(e.concTokens || [])]);
    return rest.every((t) => [...this.matchToken(t).keys()].some((w) => e.nameWords.has(w))) ? rest : null;
  }

  /**
   * @returns {{items: Array<{ref, score}>, total: number}}
   */
  search(query, { offset = 0, limit = 20 } = {}) {
    const q = parseQuery(query);
    const nq = q.nq;
    if (!nq || !q.hard.length) return { items: [], total: 0 };
    const qTokens = q.hard;

    // Termos obrigatórios: todos precisam corresponder (nome, marca ou apelido).
    const scores = new Map();
    const nameHit = new Map();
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
    // Termos de concentração: só reordenam.
    // Público explícito ("for men") pesa mais que concentração na ordenação.
    const softRows = q.soft.map((t) => ({ set: new Set(this.tokenMap.get(t) || []), w: SOFT_AUDIENCE_TOKENS.has(t) ? 0.15 : 0.05 }));

    const wantedAudience = q.soft.some((t) => /^(men|masculin)/.test(t)) ? 'masculino' : q.soft.some((t) => /^(women|feminin)/.test(t)) ? 'feminino' : null;
    const results = [];
    for (const [i, s] of scores) {
      const e = this.entries[i];
      // Consulta de marca + nome: descarta perfumes que só correspondem à marca.
      const rest = this.nameMatches(e, qTokens);
      if (!rest) continue;
      let score = s / qTokens.length;
      const core = qTokens.join(' ');
      // Núcleo do nome sem artigo inicial, público nem concentração final ("The One for Men Eau de Parfum" → "one").
      if (e.nameCore === undefined) {
        e.nameCore = e.nName
          .replace(/ eau de (?:parfum|toilette|cologne)$/, '')
          .replace(/ (?:for (?:men|women)|pour (?:homme|femme)|masculin[oa]|feminin[oa]|original)$/, '')
          .replace(/^(?:the|le|la|les|l|el|il) /, '');
      }
      if (e.nName === nq || e.full === nq || e.aliases.includes(nq) || e.nName === core || e.full === core || e.aliases.includes(core) || e.nameCore === core) score += 1.2;
      else if (e.nName.startsWith(core) || e.full.startsWith(core)) score += 0.6;
      else if (e.full.includes(core)) score += 0.3;
      if (e.nBrand === nq || e.nBrand === core) score += 0.4;
      // Marca + nome exato ("ysl libre", "9pm afnan") e nome com pequeno erro ("savuage").
      if (rest.length && !(e.nName === core || e.nameCore === core)) {
        const nameCore = rest.join(' ');
        const squash = (x) => x.replace(/ /g, '');
        if (e.nName === nameCore || squash(e.nName) === squash(nameCore) || e.aliases.includes(nameCore) || e.nameCore === nameCore) score += 1.0;
        else if (nameCore.length >= 4 && editDistance(nameCore, e.nName, typoBudget(nameCore)) <= typoBudget(nameCore)) score += 0.5;
      }
      softRows.forEach(({ set, w }) => { if (set.has(i)) score += w; });
      if (q.concentration && e.ref.concentration) score += e.ref.concentration === q.concentration ? 0.3 : -0.3;
      // Público pedido na consulta × público declarado do perfume (unissex e desconhecido não perdem posição).
      if (wantedAudience && e.ref.audience && e.ref.audience !== 'unissex') score += e.ref.audience === wantedAudience ? 0.1 : -0.9;
      // Nomes curtos primeiro (o original antes das versões e flankers).
      score -= Math.min(0.2, e.nName.length / 400);
      if (e.ref.popularity != null) score += 0.02; // desempate: perfume com posição de popularidade conhecida na fonte
      results.push({ ref: e.ref, score });
    }
    results.sort((a, b) => b.score - a.score || (a.ref.popularity ?? 1e9) - (b.ref.popularity ?? 1e9) || String(a.ref.id).localeCompare(String(b.ref.id)));
    return { items: results.slice(offset, offset + limit), total: results.length };
  }
}
