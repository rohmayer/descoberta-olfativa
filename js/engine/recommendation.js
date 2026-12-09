/**
 * Motor de recomendação.
 *
 * Recebe o perfil calculado e um conjunto de candidatos (já pré-selecionados pelos
 * provedores de dados) e produz um ranking determinístico com justificativas.
 *
 * score = Σ peso_c · componente_c  (componentes indisponíveis têm o peso redistribuído)
 *         − penalidades (semelhança a perfumes rejeitados, características evitadas)
 *
 * Componentes:
 *  - perfil:   cosseno entre o vetor do perfil e o vetor do perfume
 *  - notas:    fração da pirâmide do candidato composta por notas recorrentes nos perfumes positivos
 *  - contexto: intensidade, clima, ocasião e público, apenas quando usuário e registro informam
 */
import { cosine, clamp, round, jaccard } from './similarity.js';
import { normalize } from '../utils/text.js';

export const DEFAULT_RECOMMENDATION_CONFIG = Object.freeze({
  weights: { profile: 0.62, notes: 0.18, context: 0.2 },
  dislikedSimilarityThreshold: 0.82,
  dislikedPenalty: 0.6,
  avoidPenalty: 0.25,
  minScore: 0.55,
  minProfileSimilarity: 0.6,
  sameBrandPenalty: 0.02,
  nearDuplicatePenalty: 0.04,
  initialCount: 6,
  /**
   * Elegibilidade por evidência olfativa (v1.4.4; substitui o fator de 0,9 para "só família" da v1.4.3):
   *  - busca:    sem dados olfativos → localizável; não influencia o DNA; nunca recomendado.
   *  - familia:  só a família (sem notas nem caráter) → entra no DNA com peso reduzido; NÃO é recomendado.
   *  - parcial:  1–2 notas, ou caráter sem notas → recomendável, mas a afinidade fica limitada a
   *              partialMaxScore (abaixo da faixa de popularidade), porque a evidência é pequena.
   *  - completo: minNotes notas ou mais → recomendável sem limite adicional.
   * Afinidade nunca chega a 100 (certeza): maxScore.
   */
  eligibility: { minNotes: 3, partialMaxScore: 0.79 },
  maxScore: 0.99,
  /**
   * Etapa C — priorização por popularidade no Brasil (só ORDENAÇÃO; a afinidade exibida não muda).
   * Dentro da faixa [max(minAffinity, melhor − margin), melhor], perfumes mais reconhecidos sobem.
   * Fora da faixa, vale a ordem por afinidade. Sem candidatos na faixa, nada muda.
   */
  popularity: { enabled: true, minAffinity: 80, margin: 7 },
});

/** Nível de popularidade (estrutura independente, data/source/popularity-br.json). */
export const POPULARITY_RANK = { 'muito-popular': 4, popular: 3, entusiastas: 2, 'menos-conhecida': 1, 'nao-verificada': 0 };
export const popularityTier = (record) => record?.popularityBR?.tier || 'nao-verificada';

/**
 * Reordena candidatos JÁ elegíveis: dentro da faixa de afinidade próxima ao melhor candidato,
 * prioriza os mais populares (empate → ordem original, que já considera afinidade e diversidade).
 * Nunca inclui candidatos novos nem altera percentuais.
 */
export function prioritizeByPopularity(items, opts = DEFAULT_RECOMMENDATION_CONFIG.popularity) {
  if (!opts?.enabled || items.length < 2) return items.slice();
  const best = Math.max(...items.map((c) => c.affinity));
  const floor = Math.max(opts.minAffinity, best - opts.margin);
  const indexed = items.map((c, i) => ({ c, i }));
  const band = indexed.filter((x) => x.c.affinity >= floor);
  if (band.length < 2) return items.slice();
  band.sort((a, b) => POPULARITY_RANK[popularityTier(b.c.record)] - POPULARITY_RANK[popularityTier(a.c.record)] || a.i - b.i);
  const inBand = new Set(band.map((x) => x.i));
  return [...band.map((x) => x.c), ...indexed.filter((x) => !inBand.has(x.i)).map((x) => x.c)];
}

export const CATEGORY_GROUPS = [
  // Agrupamento pelo posicionamento de mercado (category). A origem geográfica não interfere:
  // ex.: Amouage (Omã) é nicho; Elie Saab (Líbano) é designer.
  { id: 'arabe', label: 'Perfumaria árabe', match: (r) => r.category === 'arabe' },
  { id: 'designer', label: 'Perfumaria designer', match: (r) => r.category === 'designer' || r.category === 'tradicional' },
  { id: 'nicho', label: 'Perfumaria de nicho', match: (r) => r.category === 'nicho' || r.category === 'artesanal' },
  { id: 'nacional', label: 'Perfumaria nacional', match: (r) => r.category === 'nacional' },
];

/**
 * Nível de evidência olfativa de um registro: 'busca' | 'familia' | 'parcial' | 'completo'.
 * Aceita o resultado de model.vectorize (features) para não vetorizar duas vezes.
 */
export function evidenceLevel(record, model, features = null, minNotes = DEFAULT_RECOMMENDATION_CONFIG.eligibility.minNotes) {
  if (!record || record.searchOnly) return 'busca';
  const f = features || model.vectorize(record);
  if (!f.blocks.length) return 'busca';
  const notes = Object.keys(f.noteWeights).length;
  if (notes >= minNotes) return 'completo';
  if (notes > 0 || f.blocks.includes('character')) return 'parcial';
  return 'familia';
}

/** Pode aparecer como recomendação? (registros só de busca ou só com a família, não) */
export const isRecommendable = (level) => level === 'parcial' || level === 'completo';

const INTENSITY_VALUE = { discreta: 1, moderada: 2, intensa: 3, extrema: 4 };

/** Chave de perfume "base": mesma marca e mesmo nome, independentemente da concentração. */
export function baseKey(record) {
  return `${normalize(record.brand)}|${normalize(record.name)}`;
}

function contextFit(record, prefs, profile) {
  const parts = [];
  const notApplied = [];

  const intensity = prefs.intensity && prefs.intensity !== 'depende' ? INTENSITY_VALUE[prefs.intensity] : null;
  if (intensity && record.intensity) parts.push(1 - Math.abs(intensity - record.intensity) / 3);

  const climates = profile.climates?.source === 'informada' && !profile.climates.all ? profile.climates.values : [];
  if (climates.length) {
    if ((record.climates || []).length) parts.push(climates.some((c) => record.climates.includes(c)) ? 1 : 0.2);
    else notApplied.push('clima');
  }

  const occasions = (prefs.occasions || []).filter((o) => o !== 'todas');
  if (occasions.length) {
    const rec = new Set(record.occasions || []);
    if (rec.size) {
      const map = { academia: null, 'dia-a-dia': 'dia-a-dia', trabalho: 'trabalho', encontros: 'encontros', eventos: 'eventos', festas: 'festas', noite: 'noite' };
      const comparable = occasions.map((o) => map[o]).filter(Boolean);
      if (comparable.length) parts.push(comparable.some((o) => rec.has(o)) ? 1 : 0.3);
    } else notApplied.push('ocasião');
  }

  const audience = (prefs.audience || []).filter((a) => a !== 'sem-preferencia');
  let audienceMismatch = false;
  if (audience.length) {
    if (record.audience) {
      const ok = audience.includes(record.audience);
      parts.push(ok ? 1 : 0);
      audienceMismatch = !ok && !audience.includes('unissex');
    } else notApplied.push('público');
  }

  return { value: parts.length ? parts.reduce((s, v) => s + v, 0) / parts.length : null, notApplied, audienceMismatch };
}

function noteAffinity(candidateNotes, profileNotes) {
  const ids = Object.keys(candidateNotes);
  if (!ids.length || !Object.keys(profileNotes).length) return null;
  let num = 0;
  let den = 0;
  for (const id of ids) {
    den += candidateNotes[id];
    num += candidateNotes[id] * (profileNotes[id] || 0);
  }
  return den > 0 ? num / den : null;
}

/**
 * @param profile resultado de computeProfile
 * @param candidates registros completos (formato interno)
 * @param prefs preferências complementares
 * @param model modelo de características
 * @param excluded registros avaliados pelo usuário
 */
export function rankRecommendations(profile, candidates, prefs, model, excluded = [], config = DEFAULT_RECOMMENDATION_CONFIG) {
  const excludedIds = new Set(excluded.map((r) => r.id));
  const excludedBase = new Set(excluded.map(baseKey));
  const ratedByBase = new Map(excluded.map((r) => [baseKey(r), r]));
  const seen = new Set();
  const avoidStrength = profile.avoidVector.some((v) => v > 0) ? 1 : 0;
  const avoidedNoteIds = new Set(profile.avoidedNotes.map((n) => n.id));
  const limitations = new Set();
  const elig = { ...DEFAULT_RECOMMENDATION_CONFIG.eligibility, ...(config.eligibility || {}) };
  const notRecommendable = { busca: 0, familia: 0 };

  const scored = [];
  for (const record of candidates) {
    if (!record || excludedIds.has(record.id) || excludedBase.has(baseKey(record)) || seen.has(record.id)) continue;
    seen.add(record.id);
    const f = model.vectorize(record);
    const level = evidenceLevel(record, model, f, elig.minNotes);
    if (!isRecommendable(level)) { notRecommendable[level]++; continue; }

    const simProfile = Math.max(0, cosine(profile.vector, f.vector));
    const notes = noteAffinity(f.noteWeights, profile.noteVector);
    const ctx = contextFit(record, prefs, profile);
    ctx.notApplied.forEach((x) => limitations.add(x));

    const comps = { profile: simProfile, notes, context: ctx.value };
    let wsum = 0;
    let score = 0;
    for (const [k, w] of Object.entries(config.weights)) {
      if (comps[k] === null || comps[k] === undefined) continue;
      score += w * comps[k];
      wsum += w;
    }
    score = wsum > 0 ? score / wsum : 0;

    // Penalidades.
    let closestDisliked = null;
    let dislikedSim = 0;
    for (const n of profile.negativeVectors) {
      const s = cosine(f.vector, n.vector);
      if (s > dislikedSim) { dislikedSim = s; closestDisliked = n; }
    }
    const penalties = {};
    if (dislikedSim > config.dislikedSimilarityThreshold) {
      penalties.disliked = (dislikedSim - config.dislikedSimilarityThreshold) * config.dislikedPenalty / (1 - config.dislikedSimilarityThreshold);
    }
    const avoidSim = avoidStrength ? Math.max(0, cosine(f.vector, profile.avoidVector)) : 0;
    if (avoidSim > 0.3) penalties.avoid = (avoidSim - 0.3) * config.avoidPenalty;
    const avoidedNotesHere = Object.keys(f.noteWeights).filter((n) => avoidedNoteIds.has(n));
    if (avoidedNotesHere.length) penalties.notes = 0.015 * avoidedNotesHere.length;
    if (ctx.audienceMismatch) penalties.audience = 0.15;
    const totalPenalty = Object.values(penalties).reduce((s, v) => s + v, 0);
    const cap = level === 'parcial' ? Math.min(elig.partialMaxScore, config.maxScore ?? 1) : config.maxScore ?? 1;
    const finalScore = round(Math.min(cap, clamp(score - totalPenalty)), 6);

    // Perfume avaliado mais próximo (âncora da justificativa).
    let anchor = null;
    for (const p of profile.positiveVectors) {
      const s = cosine(f.vector, p.vector) * (p.weight >= 3 ? 1.02 : 1);
      if (!anchor || s > anchor.similarity) anchor = { name: p.name, brand: p.brand, similarity: s, noteWeights: p.noteWeights };
    }

    scored.push({
      record,
      vector: f.vector,
      evidence: level,
      score: finalScore,
      affinity: Math.round(finalScore * 100),
      components: { profile: round(simProfile, 4), notes: notes === null ? null : round(notes, 4), context: ctx.value === null ? null : round(ctx.value, 4) },
      penalties,
      anchor,
      closestDisliked: penalties.disliked ? closestDisliked?.name : null,
      avoidedNotesHere,
      flankerOf: findFlankerOf(record, ratedByBase),
    });
  }

  scored.sort((a, b) => b.score - a.score || (a.record.popularity ?? 1e9) - (b.record.popularity ?? 1e9) || a.record.id.localeCompare(b.record.id));

  // Reordenação com diversidade (determinística): evita listas dominadas por uma marca ou por quase-duplicatas.
  const pool = scored.slice(0, 400);
  const ordered = [];
  const brandCount = {};
  while (pool.length) {
    let bestIdx = 0;
    let bestVal = -Infinity;
    for (let i = 0; i < pool.length; i++) {
      const c = pool[i];
      let v = c.score - (brandCount[c.record.brand] || 0) * config.sameBrandPenalty;
      if (ordered.some((o) => cosine(o.vector, c.vector) > 0.985)) v -= config.nearDuplicatePenalty;
      if (v > bestVal + 1e-12) { bestVal = v; bestIdx = i; }
    }
    const [c] = pool.splice(bestIdx, 1);
    brandCount[c.record.brand] = (brandCount[c.record.brand] || 0) + 1;
    ordered.push(c);
    if (ordered.length >= 60) break;
  }

  const eligible = ordered.filter((c) => c.score >= config.minScore && c.components.profile >= config.minProfileSimilarity);
  const relevant = prioritizeByPopularity(eligible, config.popularity);
  relevant.forEach((c) => { c.reasons = explain(c, profile, model); });

  const byCategory = CATEGORY_GROUPS.map((g) => ({
    id: g.id,
    label: g.label,
    // Faixa de priorização calculada dentro da própria categoria (melhores candidatos elegíveis da categoria).
    items: prioritizeByPopularity(eligible.filter((c) => g.match(c.record)), config.popularity).slice(0, 3),
  })).filter((g) => g.items.length);

  return {
    items: relevant,
    initial: relevant.slice(0, config.initialCount),
    byCategory,
    limitations: [...limitations],
    evaluated: scored.length,
    notRecommendable,
    insufficient: relevant.length === 0,
  };
}

function findFlankerOf(record, ratedByBase) {
  const name = normalize(record.name);
  const brand = normalize(record.brand);
  for (const [key, r] of ratedByBase) {
    const [b, n] = key.split('|');
    if (b === brand && n.length >= 4 && name !== n && (name.startsWith(n + ' ') || n.startsWith(name + ' '))) return r.name;
  }
  return null;
}

/** Justificativa personalizada construída a partir dos dados efetivamente compartilhados. */
export function explain(c, profile, model) {
  const candTop = model.topDims(c.vector, 5, 0.35);
  const sharedDims = candTop.filter((d) => profile.accords.includes(d) || profile.secondary.includes(d)).slice(0, 3);
  const sharedNotes = Object.keys(c.record ? model.noteWeights(c.record) : {})
    .filter((n) => (profile.noteVector[n] || 0) >= 0.35)
    .sort((a, b) => profile.noteVector[b] - profile.noteVector[a] || a.localeCompare(b))
    .slice(0, 3);
  const anchorNotes = c.anchor ? jaccard(Object.keys(c.anchor.noteWeights), Object.keys(model.noteWeights(c.record))) : 0;
  const avoidedHere = candTop.filter((d) => profile.avoidedDims.includes(d) || profile.explicitAvoided.includes(d));
  return {
    sharedDims,
    sharedNotes,
    anchor: c.anchor && c.anchor.similarity >= 0.75 ? { name: c.anchor.name, brand: c.anchor.brand, notesJaccard: round(anchorNotes, 3) } : null,
    avoidedHere,
    flankerOf: c.flankerOf,
  };
}
