/**
 * Motor de perfil olfativo.
 *
 * Entrada: perfumes avaliados (amo / gosto / não gosto), relação com cada perfume
 * e preferências complementares opcionais.
 * Saída: vetor de preferência, afinidades, notas, perfis editoriais, descrição e confiança.
 *
 * Metodologia completa em docs/METHODOLOGY.md. Resultado 100% determinístico.
 */
import { zeros, addScaled, normalizeL2, cosine, clamp, normalizedEntropy, round } from './similarity.js';
import { ARCHETYPES, SPECIAL_ARCHETYPES } from './archetypes.js';

export const DEFAULT_ENGINE_CONFIG = Object.freeze({
  ratingWeights: { amo: 3, gosto: 1, 'nao-gosto': -2 },
  relationFactors: { uso: 1, 'ja-usei': 1, experimentei: 0.8, conheco: 0.9, null: 0.9 },
  /** Quanto a recorrência entre perfumes positivos reforça uma dimensão (0 = nada, 1 = totalmente). */
  recurrenceStrength: 0.45,
  /** Intensidade da penalização de características negativas. */
  negativeStrength: 0.6,
  /** Número de avaliações negativas a partir do qual a penalização atinge força total. */
  negativeFullAt: 3,
  explicitLikeBoost: 0.25,
  explicitAvoidPenalty: 0.5,
  presenceThreshold: 0.3,
  minPositiveRecommended: 3,
});

export const INTENSITY_LEVELS = ['discreta', 'moderada', 'intensa', 'extrema'];
/** Rótulos da PRESENÇA da fragrância (na interface, a palavra "intensidade" não é usada). */
export const INTENSITY_LABELS = { discreta: 'Discreta', moderada: 'Equilibrada', intensa: 'Marcante', extrema: 'Muito marcante', depende: 'Depende da ocasião' };

const relativePresence = (vec, i) => {
  const max = Math.max(...vec);
  return max > 0 ? vec[i] / max : 0;
};

/**
 * @param {Array<{record:object, rating:string, relation?:string}>} entries
 * @param {object} prefs preferências complementares (todas opcionais)
 * @param {ReturnType<import('./features.js').createFeatureModel>} model
 */
export function computeProfile(entries, prefs = {}, model, config = DEFAULT_ENGINE_CONFIG) {
  const D = model.dims.length;
  const dimIdx = model.dimIndex;

  // Ordem estável: o resultado não depende da ordem em que o usuário adicionou os perfumes.
  const items = entries
    .filter((e) => e && e.record && config.ratingWeights[e.rating] !== undefined)
    .map((e) => {
      const f = model.vectorize(e.record);
      const relation = e.relation ?? null;
      const weight = config.ratingWeights[e.rating] * (config.relationFactors[relation] ?? config.relationFactors.null);
      // Perfumes com menos evidência olfativa pesam um pouco menos (dados incompletos).
      const evidence = 0.6 + 0.4 * f.evidence;
      return { ...e, features: f, weight, evidence, id: e.record.id };
    })
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));

  const positives = items.filter((i) => i.weight > 0);
  const negatives = items.filter((i) => i.weight < 0);
  const totalPos = positives.reduce((s, i) => s + i.weight * i.evidence, 0);
  const totalNeg = negatives.reduce((s, i) => s + Math.abs(i.weight) * i.evidence, 0);

  // 1. Agregação positiva com reforço por recorrência.
  const pos = zeros(D);
  const support = zeros(D);
  for (const it of positives) {
    const w = it.weight * it.evidence;
    addScaled(pos, it.features.vector, w);
    it.features.vector.forEach((v, d) => {
      if (relativePresence(it.features.vector, d) >= config.presenceThreshold) support[d] += w;
    });
  }
  const posAdj = pos.map((v, d) => {
    if (totalPos === 0) return 0;
    const s = support[d] / totalPos;
    return (v / totalPos) * (1 - config.recurrenceStrength + config.recurrenceStrength * s);
  });

  // 2. Agregação negativa — considera recorrência, volume de evidências e contradições.
  const neg = zeros(D);
  const negSupport = zeros(D);
  for (const it of negatives) {
    const w = Math.abs(it.weight) * it.evidence;
    addScaled(neg, it.features.vector, w);
    it.features.vector.forEach((v, d) => {
      if (relativePresence(it.features.vector, d) >= config.presenceThreshold) negSupport[d] += w;
    });
  }
  const negVolume = Math.min(1, negatives.length / config.negativeFullAt);
  const posMax = Math.max(...posAdj, 0);
  const penalty = neg.map((v, d) => {
    if (totalNeg === 0) return 0;
    const share = posMax > 0 ? posAdj[d] / posMax : 0;
    const recurrence = negSupport[d] / totalNeg;
    // Uma característica forte também entre os positivos é contexto, não rejeição.
    return config.negativeStrength * (v / totalNeg) * recurrence * negVolume * (1 - 0.8 * share);
  });

  // 3. Preferências explícitas (etapa 2).
  const ref = posMax > 0 ? posMax : 0.3;
  const liked = (prefs.liked || []).filter((d) => dimIdx.has(d));
  const avoided = (prefs.avoided || []).filter((d) => dimIdx.has(d) && !liked.includes(d));
  const explicit = zeros(D);
  liked.forEach((d) => { explicit[dimIdx.get(d)] += config.explicitLikeBoost * ref; });
  avoided.forEach((d) => { penalty[dimIdx.get(d)] += config.explicitAvoidPenalty * ref; });

  const raw = posAdj.map((v, d) => v + explicit[d] - penalty[d]);
  const vector = normalizeL2(raw.map((v) => Math.max(0, v)).map((v) => round(v, 9)));
  const avoidVector = normalizeL2(penalty.map((v) => round(v, 9)));
  const hasSignal = vector.some((v) => v > 0);

  // 4. Notas: relevância por recorrência entre perfumes positivos.
  const noteScore = {};
  const noteCount = {};
  for (const it of positives) {
    for (const [n, tw] of Object.entries(it.features.noteWeights)) {
      noteScore[n] = (noteScore[n] || 0) + it.weight * tw;
      noteCount[n] = (noteCount[n] || 0) + 1;
    }
  }
  const nPos = positives.length;
  const noteRelevance = {};
  for (const n of Object.keys(noteScore)) {
    noteRelevance[n] = noteScore[n] * (0.4 + 0.6 * (noteCount[n] / Math.max(1, nPos)));
  }
  const maxNote = Math.max(0, ...Object.values(noteRelevance));
  const noteVector = {};
  for (const [n, v] of Object.entries(noteRelevance)) noteVector[n] = round(v / (maxNote || 1), 6);

  // Notas recorrentes (em 2+ perfumes positivos) primeiro; completadas pelas de maior peso.
  const byRelevance = Object.keys(noteRelevance).sort((a, b) => noteRelevance[b] - noteRelevance[a] || a.localeCompare(b));
  const recurringNotes = byRelevance.filter((n) => noteCount[n] >= 2);
  const topNotes = [...recurringNotes, ...byRelevance.filter((n) => noteCount[n] < 2)]
    .slice(0, Math.max(6, Math.min(8, recurringNotes.length)))
    .map((n) => ({ id: n, count: noteCount[n], relevance: round(noteVector[n], 3) }));

  // Notas possivelmente evitadas: recorrentes entre negativos e ausentes nos positivos.
  const negNoteCount = {};
  for (const it of negatives) for (const n of Object.keys(it.features.noteWeights)) negNoteCount[n] = (negNoteCount[n] || 0) + 1;
  const avoidedNotes = Object.keys(negNoteCount)
    .filter((n) => negNoteCount[n] >= 2 && !noteCount[n])
    .sort((a, b) => negNoteCount[b] - negNoteCount[a] || a.localeCompare(b))
    .slice(0, 6)
    .map((n) => ({ id: n, count: negNoteCount[n] }));

  // 5. Leituras de alto nível.
  const ranked = model.dims
    .map((id, i) => ({ id, value: vector[i] }))
    .filter((x) => x.value > 0)
    .sort((a, b) => b.value - a.value || a.id.localeCompare(b.id));
  const top = ranked[0]?.value || 0;
  // Acordes principais: os que se aproximam do dominante; ao menos três quando houver evidência (≥ 30%).
  let accords = ranked.filter((x) => x.value >= top * 0.55).slice(0, 5).map((x) => x.id);
  if (accords.length < 3) accords = ranked.filter((x) => x.value >= top * 0.3).slice(0, 3).map((x) => x.id);
  const secondary = ranked.filter((x) => !accords.includes(x.id) && x.value >= top * 0.25).slice(0, 4).map((x) => x.id);
  const avoidedDims = model.dims
    .map((id, i) => ({ id, value: penalty[i] }))
    .filter((x) => x.value > 0.02 && !accords.includes(x.id))
    .sort((a, b) => b.value - a.value || a.id.localeCompare(b.id))
    .slice(0, 4)
    .map((x) => x.id);

  const familyAffinity = [...model.familyById.values()]
    .map((f) => ({ id: f.id, label: f.label, value: round(Math.max(0, cosine(vector, model.dimsToVector(f.dims))), 4) }))
    .sort((a, b) => b.value - a.value || a.id.localeCompare(b.id));

  const coherence = meanPairwise(positives.map((p) => p.features.vector));
  const contradictions = findContradictions(positives, negatives);
  const intensity = inferIntensity(prefs, positives);
  const climates = inferContext(prefs.climates, positives, 'climates', ['quente', 'frio', 'ameno']);
  const occasions = inferContext(prefs.occasions, positives, 'occasions', null);

  const profile = {
    hasSignal,
    vector,
    avoidVector,
    avoidScores: Object.fromEntries(model.dims.map((d, i) => [d, round(penalty[i], 6)])),
    noteVector,
    dimScores: Object.fromEntries(model.dims.map((d, i) => [d, round(top > 0 ? vector[i] / top : 0, 4)])),
    accords,
    secondary,
    avoidedDims,
    explicitAvoided: avoided,
    topNotes,
    avoidedNotes,
    familyAffinity,
    intensity,
    climates,
    occasions,
    coherence,
    contradictions,
    entropy: round(normalizedEntropy(vector), 4),
    counts: { total: items.length, positive: positives.length, negative: negatives.length, loved: items.filter((i) => i.rating === 'amo').length },
    positiveVectors: positives.map((p) => ({ id: p.id, name: p.record.name, brand: p.record.brand, vector: p.features.vector, noteWeights: p.features.noteWeights, weight: p.weight })),
    negativeVectors: negatives.map((p) => ({ id: p.id, name: p.record.name, vector: p.features.vector })),
  };
  profile.archetypes = pickArchetypes(profile, model, prefs);
  profile.confidence = computeConfidence(items, prefs, profile);
  return profile;
}

function meanPairwise(vectors) {
  if (vectors.length < 2) return null;
  let s = 0;
  let n = 0;
  for (let i = 0; i < vectors.length; i++) {
    for (let j = i + 1; j < vectors.length; j++) {
      s += cosine(vectors[i], vectors[j]);
      n++;
    }
  }
  return round(s / n, 4);
}

/** Perfumes rejeitados muito semelhantes a perfumes amados indicam preferências contraditórias. */
function findContradictions(positives, negatives) {
  const out = [];
  for (const n of negatives) {
    for (const p of positives) {
      const sim = cosine(n.features.vector, p.features.vector);
      if (sim >= 0.88) out.push({ liked: p.record.name, disliked: n.record.name, similarity: round(sim, 3) });
    }
  }
  return out.sort((a, b) => b.similarity - a.similarity || a.liked.localeCompare(b.liked)).slice(0, 3);
}

function inferIntensity(prefs, positives) {
  if (prefs.intensity && prefs.intensity !== 'depende') return { level: prefs.intensity, source: 'informada' };
  if (prefs.intensity === 'depende') return { level: 'depende', source: 'informada' };
  const known = positives.filter((p) => p.record.intensity);
  if (!known.length) return { level: null, source: null };
  const w = known.reduce((s, p) => s + p.weight, 0);
  const avg = known.reduce((s, p) => s + p.record.intensity * p.weight, 0) / w;
  return { level: INTENSITY_LEVELS[Math.round(clamp(avg, 1, 4)) - 1], source: 'estimada', value: round(avg, 2) };
}

function inferContext(explicit, positives, field, universe) {
  const list = (explicit || []).filter((x) => x && x !== 'todos' && x !== 'todas');
  if ((explicit || []).some((x) => x === 'todos' || x === 'todas')) return { values: universe || ['todas'], source: 'informada', all: true };
  if (list.length) return { values: list, source: 'informada' };
  const counts = {};
  let total = 0;
  for (const p of positives) {
    for (const v of p.record[field] || []) counts[v] = (counts[v] || 0) + p.weight;
    if ((p.record[field] || []).length) total += p.weight;
  }
  if (!total) return { values: [], source: null };
  const values = Object.keys(counts)
    .filter((k) => counts[k] / total >= 0.5)
    .sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
  return { values, source: 'estimada' };
}

export function pickArchetypes(profile, model, prefs = {}) {
  if (!profile.hasSignal) return { primary: null, secondary: null, scores: [] };
  const scores = ARCHETYPES.map((a) => {
    let s = cosine(profile.vector, model.dimsToVector(a.prototype));
    if (a.intensityBonus && profile.intensity?.level === 'discreta') s += 0.08;
    return { archetype: a, score: round(s, 4) };
  }).sort((x, y) => y.score - x.score || x.archetype.id.localeCompare(y.archetype.id));

  const best = scores[0];
  const second = scores.find((s) => s.archetype.id !== best.archetype.id && s.score >= 0.5 && best.score - s.score <= 0.2);
  const diffuse = profile.entropy >= 0.86 && best.score < 0.75;
  const contrasting = profile.counts.positive >= 3 && profile.coherence !== null && profile.coherence < 0.35;

  let primary = { ...best.archetype, score: best.score };
  let secondary = second ? { ...second.archetype, score: second.score } : null;

  if (contrasting && best.score < 0.7) {
    secondary = primary;
    primary = { ...SPECIAL_ARCHETYPES.contrasts, score: round(1 - profile.coherence, 4) };
  } else if (diffuse) {
    secondary = primary;
    primary = { ...SPECIAL_ARCHETYPES.explorer, score: profile.entropy };
  } else if (contrasting && !secondary) {
    secondary = { ...SPECIAL_ARCHETYPES.contrasts, score: round(1 - profile.coherence, 4) };
  }
  return { primary, secondary, scores: scores.slice(0, 5).map((s) => ({ id: s.archetype.id, name: s.archetype.name, score: s.score })) };
}

/**
 * Indicador de confiança (estimativa metodológica, não medida científica validada).
 * Combina quantidade de avaliações, completude dos dados, consistência, diversidade
 * e preferências complementares informadas.
 */
export function computeConfidence(items, prefs, profile) {
  const positives = items.filter((i) => i.weight > 0);
  const negatives = items.filter((i) => i.weight < 0);
  const quantity = 0.8 * Math.min(1, positives.length / 5) + 0.2 * Math.min(1, negatives.length / 2);
  const completeness = items.length ? items.reduce((s, i) => s + (i.record.completeness ?? 0.5), 0) / items.length : 0;
  const consistency = profile.coherence === null ? (positives.length ? 0.3 : 0) : clamp((profile.coherence - 0.2) / 0.6);
  const contradictionsFactor = profile.contradictions.length ? 0.85 : 1;
  const brands = new Set(items.map((i) => i.record.brand));
  const families = new Set(items.map((i) => i.record.family).filter(Boolean));
  const diversity = items.length ? clamp((brands.size + families.size) / (2 * Math.min(items.length, 6))) * Math.min(1, items.length / 4) : 0;
  const answered = ['intensity', 'liked', 'avoided', 'occasions', 'climates', 'audience']
    .filter((k) => (Array.isArray(prefs[k]) ? prefs[k].length : prefs[k])).length;
  const complementary = Math.min(1, answered / 4);

  const factors = { quantity, completeness, consistency, diversity, complementary };
  const weights = { quantity: 0.35, completeness: 0.2, consistency: 0.2, diversity: 0.15, complementary: 0.1 };
  let score = Object.keys(weights).reduce((s, k) => s + weights[k] * factors[k], 0) * contradictionsFactor;
  // Tetos: com poucas avaliações positivas, a confiança não pode ser alta.
  if (positives.length === 0) score = Math.min(score, 0.2);
  else if (positives.length === 1) score = Math.min(score, 0.4);
  else if (positives.length === 2) score = Math.min(score, 0.6);
  score = round(clamp(score), 3);
  const level = score >= 0.7 ? 'alta' : score >= 0.45 ? 'moderada' : 'baixa';
  const notes = [];
  if (positives.length < 3) notes.push('Menos de três avaliações positivas: o perfil é preliminar.');
  if (completeness < 0.6) notes.push('Parte dos perfumes avaliados tem dados olfativos incompletos.');
  if (profile.contradictions.length) notes.push('Há avaliações contraditórias entre perfumes muito semelhantes.');
  if (!answered) notes.push('Nenhuma preferência complementar foi informada.');
  return { score, level, factors: Object.fromEntries(Object.entries(factors).map(([k, v]) => [k, round(v, 3)])), notes };
}
