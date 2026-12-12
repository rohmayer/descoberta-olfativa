/**
 * Extração de características olfativas.
 *
 * Converte um registro de perfume (formato interno) em:
 *  - um vetor denso de dimensões olfativas (fresco, cítrico, amadeirado...);
 *  - um vetor esparso de notas (matérias-primas canônicas), ponderado pela posição na pirâmide.
 *
 * Usado no navegador (cálculo do perfil e recomendações) e no build do catálogo
 * (pré-cálculo dos vetores do índice) — garantindo o mesmo resultado nos dois lados.
 */
import { normalize } from '../utils/text.js';
import { normalizeL1, normalizeL2, zeros, addScaled, clamp } from './similarity.js';

/** Peso de cada bloco de evidência. Família e acordes/caráter predominam sobre notas isoladas. */
export const BLOCK_WEIGHTS = Object.freeze({ family: 0.32, character: 0.33, notes: 0.35 });

/** Peso das notas por posição na pirâmide. */
export const TIER_WEIGHTS = Object.freeze({ top: 0.8, heart: 1.0, base: 1.1, flat: 1.0 });

export function createFeatureModel(taxonomy) {
  const dims = taxonomy.dimensions.map((d) => d.id);
  const dimIndex = new Map(dims.map((d, i) => [d, i]));
  const familyById = new Map(Object.values(taxonomy.families).map((f) => [f.id, f]));
  const materialById = new Map();
  const materialByKey = new Map();

  for (const m of taxonomy.materials) {
    materialById.set(m.id, m);
    for (const key of [m.id, m.en, m.pt, ...(m.aliases || [])]) {
      const k = normalize(key);
      if (k && !materialByKey.has(k)) materialByKey.set(k, m);
    }
  }

  function dimsToVector(dimWeights) {
    const v = zeros(dims.length);
    for (const [d, w] of Object.entries(dimWeights || {})) {
      const i = dimIndex.get(d);
      if (i !== undefined) v[i] += w;
    }
    return v;
  }

  function resolveNote(name) {
    return materialByKey.get(normalize(name)) || null;
  }

  function materialVector(id) {
    const m = materialById.get(id);
    return m ? dimsToVector(m.dims) : null;
  }

  /** Vetor esparso de notas: { idMaterial: peso }. */
  function noteWeights(record) {
    const out = {};
    const notes = record.notes || {};
    const hasPyramid = ['top', 'heart', 'base'].some((t) => (notes[t] || []).length);
    const tiers = hasPyramid ? ['top', 'heart', 'base'] : ['flat'];
    for (const tier of tiers) {
      for (const id of notes[tier] || []) {
        if (!materialById.has(id)) continue;
        out[id] = Math.max(out[id] || 0, TIER_WEIGHTS[tier]);
      }
    }
    return out;
  }

  /**
   * Vetoriza um registro. Usa apenas os blocos disponíveis e redistribui
   * os pesos proporcionalmente quando algum bloco está ausente.
   */
  function vectorize(record) {
    const blocks = {};

    const fam = familyById.get(record.family);
    const sub = familyById.get(record.subfamily);
    if (fam || sub) {
      const v = zeros(dims.length);
      if (fam) addScaled(v, dimsToVector(fam.dims), 1);
      if (sub) addScaled(v, dimsToVector(sub.dims), 0.5);
      blocks.family = normalizeL1(v);
    }

    const charVec = zeros(dims.length);
    let hasChar = false;
    for (const word of record.character || []) {
      const c = taxonomy.character[word];
      if (c) {
        addScaled(charVec, dimsToVector(c.dims), 1);
        hasChar = true;
      }
    }
    if (record.dims && Object.keys(record.dims).length) {
      addScaled(charVec, dimsToVector(record.dims), 1);
      hasChar = true;
    }
    if (hasChar) blocks.character = normalizeL1(charVec);

    const nw = noteWeights(record);
    const noteIds = Object.keys(nw);
    if (noteIds.length) {
      const v = zeros(dims.length);
      for (const id of noteIds) addScaled(v, materialVector(id), nw[id]);
      blocks.notes = normalizeL1(v);
    }

    const present = Object.keys(blocks);
    const totalWeight = present.reduce((s, b) => s + BLOCK_WEIGHTS[b], 0);
    const vector = zeros(dims.length);
    for (const b of present) addScaled(vector, blocks[b], BLOCK_WEIGHTS[b] / totalWeight);

    return {
      vector: normalizeL2(vector),
      blocks: present,
      evidence: totalWeight,
      noteWeights: nw,
    };
  }

  /** Acordes predominantes derivados do vetor (estimativa do algoritmo). */
  function topDims(vector, limit = 5, threshold = 0.3) {
    const max = Math.max(...vector);
    if (max <= 0) return [];
    return vector
      .map((v, i) => ({ id: dims[i], v }))
      .filter((x) => x.v >= max * threshold)
      .sort((a, b) => b.v - a.v || a.id.localeCompare(b.id))
      .slice(0, limit)
      .map((x) => x.id);
  }

  /**
   * Intensidade estimada (1 = discreta, 4 = extremamente intensa), a partir da
   * concentração e do caráter. É uma estimativa do algoritmo, não dado oficial.
   */
  function estimateIntensity(record, vector) {
    const base = { 'eau-de-cologne': 1.3, 'eau-de-toilette': 2.0, 'eau-de-parfum': 2.6, parfum: 3.1, extrait: 3.2, elixir: 3.4 };
    const get = (d) => vector[dimIndex.get(d)] || 0;
    const heavy = get('ambarado') + get('oud') + get('couro') + get('incensado') + 0.6 * get('gourmand') + 0.5 * get('especiado') + 0.4 * get('adocicado');
    const light = get('fresco') + get('citrico') + get('aquatico') + 0.5 * get('almiscarado') + 0.4 * get('verde');
    const start = base[record.concentration] ?? 2.4;
    return Math.round(clamp(start + (heavy - light) * 0.9, 1, 4));
  }

  /** Grau de completude dos dados (0 a 1). */
  function completeness(record) {
    const n = record.notes || {};
    const pyramid = ['top', 'heart', 'base'].filter((t) => (n[t] || []).length).length;
    let s = 0;
    if (record.family) s += 0.2;
    if ((record.character || []).length || (record.dims && Object.keys(record.dims).length)) s += 0.15;
    if (pyramid === 3) s += 0.3;
    else if (pyramid > 0 || (n.flat || []).length) s += 0.2;
    if (record.concentration) s += 0.1;
    if ((record.seasons || []).length || (record.times || []).length) s += 0.1;
    if (record.year) s += 0.05;
    if ((record.perfumers || []).length) s += 0.05;
    if (record.audience) s += 0.05;
    return Math.round(s * 100) / 100;
  }

  return {
    dims,
    dimIndex,
    familyById,
    materialById,
    resolveNote,
    dimsToVector,
    noteWeights,
    vectorize,
    topDims,
    estimateIntensity,
    completeness,
  };
}
