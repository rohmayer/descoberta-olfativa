/**
 * Funções matemáticas de similaridade olfativa.
 * Vetores densos são arrays numéricos na ordem das dimensões da taxonomia.
 * Vetores esparsos são objetos { chave: peso }.
 * Todas as funções são puras e determinísticas.
 */

export function zeros(n) {
  return new Array(n).fill(0);
}

export function addScaled(target, source, factor = 1) {
  for (let i = 0; i < target.length; i++) target[i] += (source[i] || 0) * factor;
  return target;
}

export function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

export function norm(a) {
  return Math.sqrt(dot(a, a));
}

export function sum(a) {
  let s = 0;
  for (const v of a) s += v;
  return s;
}

/** Normalização L1 (soma 1). Vetor nulo permanece nulo. */
export function normalizeL1(a) {
  const s = sum(a.map(Math.abs));
  return s > 0 ? a.map((v) => v / s) : a.slice();
}

/** Normalização L2 (comprimento 1). Vetor nulo permanece nulo. */
export function normalizeL2(a) {
  const n = norm(a);
  return n > 0 ? a.map((v) => v / n) : a.slice();
}

/** Similaridade de cosseno em [-1, 1]; 0 quando algum vetor é nulo. */
export function cosine(a, b) {
  const na = norm(a);
  const nb = norm(b);
  if (na === 0 || nb === 0) return 0;
  return dot(a, b) / (na * nb);
}

/** Índice de Jaccard ponderado entre vetores esparsos não negativos. */
export function weightedJaccard(a, b) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let num = 0;
  let den = 0;
  for (const k of keys) {
    const x = Math.max(0, a[k] || 0);
    const y = Math.max(0, b[k] || 0);
    num += Math.min(x, y);
    den += Math.max(x, y);
  }
  return den > 0 ? num / den : 0;
}

/** Índice de Jaccard clássico entre conjuntos. */
export function jaccard(setA, setB) {
  const a = new Set(setA);
  const b = new Set(setB);
  if (a.size === 0 && b.size === 0) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

/** Cosseno entre vetores esparsos. */
export function sparseCosine(a, b) {
  let d = 0;
  let na = 0;
  let nb = 0;
  for (const k in a) {
    na += a[k] * a[k];
    if (k in b) d += a[k] * b[k];
  }
  for (const k in b) nb += b[k] * b[k];
  return na > 0 && nb > 0 ? d / Math.sqrt(na * nb) : 0;
}

/** Entropia normalizada (0 = concentrado, 1 = totalmente difuso). */
export function normalizedEntropy(a) {
  const p = normalizeL1(a.map((v) => Math.max(0, v)));
  const n = p.filter((v) => v > 0).length;
  if (n <= 1) return 0;
  let h = 0;
  for (const v of p) if (v > 0) h -= v * Math.log(v);
  return h / Math.log(p.length);
}

const B36 = '0123456789abcdefghijklmnopqrstuvwxyz';

/** Quantiza um vetor em [0,1] para string base-36 compacta (1 caractere por dimensão). */
export function quantize(vector) {
  const max = Math.max(...vector, 0);
  if (max <= 0) return '0'.repeat(vector.length);
  return vector.map((v) => B36[Math.round((Math.max(0, v) / max) * 35)]).join('');
}

export function dequantize(code) {
  return Array.from(code, (c) => B36.indexOf(c) / 35);
}

export function clamp(v, min = 0, max = 1) {
  return Math.min(max, Math.max(min, v));
}

/** Arredondamento estável para evitar diferenças de ponto flutuante na ordenação. */
export function round(v, digits = 6) {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}
