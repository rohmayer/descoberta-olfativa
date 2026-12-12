/**
 * Desempenho estimado (fixação e projeção) — campo SOMENTE INFORMATIVO.
 *
 * Não entra no vetor olfativo, na afinidade, no DNA olfativo, no ranking de popularidade nem na seleção das
 * recomendações: é lido apenas pelos cards do resultado (js/ui/result-view.js).
 *
 * Fontes, em ordem (docs/METHODOLOGY.md, "Desempenho estimado"):
 *  1. a própria marca, na página oficial do produto (ex.: Adel: "Termômetro de fixação" e "Projeção");
 *  2. base complementar de relatos (data/source/performance/relatos.json): relatos públicos independentes
 *     consolidados por tools/lib/performance-consolidation.mjs (mediana, faixa recorrente, consistência);
 *  3. 10ML Fragrance Index (consulta ao vivo, sem cópia): só a PROJEÇÃO (escala 1–5); a escala de
 *     longevidade da 10ML não define horas e por isso não é convertida em faixa de horas.
 * Nada é deduzido da concentração, da família ou das notas. Sem dado → "Sem dados suficientes".
 */

export const NO_DATA = 'Sem dados suficientes';
/** Aviso único da seção de recomendações (redação do proprietário, v1.4.6). */
export const PERFORMANCE_NOTICE = 'As estimativas de fixação e projeção são baseadas em informações disponíveis e relatos de utilização, podendo variar conforme a pele, o clima e a aplicação.';

/** Faixas de fixação (categorias de apresentação definidas pelo proprietário). */
export const LONGEVITY_BUCKETS = [
  { min: 0, max: 4, label: 'Até 4 horas' },
  { min: 4, max: 6, label: '4 a 6 horas' },
  { min: 6, max: 8, label: '6 a 8 horas' },
  { min: 8, max: 10, label: '8 a 10 horas' },
  { min: 10, max: 12, label: '10 a 12 horas' },
  { min: 12, max: null, label: '12 horas ou mais' },
];

/** Faixa que contém o valor (limite inferior incluído: 8 h → "8 a 10 horas"). */
export function longevityBucket(hours) {
  if (!Number.isFinite(hours) || hours <= 0 || hours > 48) return null;
  return LONGEVITY_BUCKETS.find((b) => hours >= b.min && (b.max === null || hours < b.max)) || null;
}

/** Níveis de projeção exibidos. */
export const PROJECTION_LEVELS = ['discreta', 'moderada', 'forte', 'muito-forte'];
export const PROJECTION_LABELS = { discreta: 'Discreta', moderada: 'Moderada', forte: 'Forte', 'muito-forte': 'Muito forte' };

/** Rótulos de projeção usados pelas marcas → nível exibido. Rótulo desconhecido não é convertido. */
const PROJECTION_WORDS = [
  [/^(?:suave|leve|discreta|intima|rente a pele|baixa|fraca)$/, 'discreta'],
  [/^(?:moderada|media|mediana)$/, 'moderada'],
  [/^(?:alta|forte|intensa|marcante)$/, 'forte'],
  [/^(?:muito alta|muito forte|extrema|enorme|muito intensa)$/, 'muito-forte'],
];
const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export function projectionLevelFromLabel(label) {
  const n = fold(label);
  for (const [re, level] of PROJECTION_WORDS) if (re.test(n)) return level;
  return null;
}

/** Escala 1–5 da 10ML → nível exibido (1 = "skin scent" e 2 ficam em "discreta"; 5 = "fills a room"). */
export function projectionLevelFromScale(n) {
  const v = Math.round(Number(n));
  if (!(v >= 1 && v <= 5)) return null;
  return v <= 2 ? 'discreta' : v === 3 ? 'moderada' : v === 4 ? 'forte' : 'muito-forte';
}

const validHours = (h) => Number.isFinite(h) && h > 0 && h <= 48;
const validScale = (n) => Number.isInteger(n) && n >= 1 && n <= 5;

/**
 * Normaliza o desempenho para o formato interno; devolve null se não houver dado aproveitável.
 * Fixação aceita: { min, max } (faixa consolidada; precisa ser uma das faixas de apresentação) ou
 * { hoursUpTo } da escala da própria marca (Adel: níveis de 2 em 2 horas, "até 6h" = "4 a 6 horas").
 * @returns {{longevity:{min:number,max:number|null}|null, projection:{level:string}|null, projectionDuration:{min:number,max:number}|null, source:string|null}|null}
 */
export function normalizePerformance(p, source) {
  if (!p || typeof p !== 'object') return null;
  const out = { longevity: null, projection: null, projectionDuration: null, source: source || p.source || null };
  const L = p.longevity;
  if (L && typeof L === 'object') {
    let b = null;
    if (Number.isFinite(L.min)) b = LONGEVITY_BUCKETS.find((x) => x.min === L.min && x.max === (L.max ?? null)) || null;
    else if (validHours(L.hoursUpTo)) b = LONGEVITY_BUCKETS.find((x) => x.max === L.hoursUpTo) || null;
    if (b) out.longevity = { min: b.min, max: b.max };
  }
  const P = p.projection;
  if (P && typeof P === 'object') {
    const level = PROJECTION_LEVELS.includes(P.level) ? P.level
      : validScale(P.scale) ? projectionLevelFromScale(P.scale)
        : projectionLevelFromLabel(P.label);
    if (level) out.projection = { level };
  }
  const D = p.projectionDuration;
  if (D && typeof D === 'object' && validHours(D.min) && validHours(D.max) && D.max >= D.min && D.max <= 24) {
    out.projectionDuration = { min: D.min, max: D.max };
  }
  if (!(out.longevity || out.projection || out.projectionDuration)) return null;
  // Origem por campo (marca, relatos, 10ml), quando o registro já vem consolidado pelo build.
  out.sources = {};
  for (const k of ['longevity', 'projection', 'projectionDuration']) {
    if (out[k]) out.sources[k] = (p.sources && typeof p.sources[k] === 'string' ? p.sources[k] : null) || out.source;
  }
  return out;
}

/** "30 min", "1 hora", "2,5 horas". */
function durationPart(h, withUnit = true) {
  if (h < 1) return `${Math.round(h * 60)} min`;
  const n = String(Math.round(h * 2) / 2).replace('.', ',');
  return withUnit ? `${n} ${h === 1 ? 'hora' : 'horas'}` : n;
}

export function durationText({ min, max }) {
  if (min === max) return `Cerca de ${durationPart(min)}`;
  if (min < 1 && max <= 1) return `${durationPart(min)} a ${max === 1 ? '1 hora' : durationPart(max)}`;
  if (min < 1) return `${durationPart(min)} a ${durationPart(max)}`;
  return `${durationPart(min, false)} a ${durationPart(max)}`;
}

/** Textos prontos para os três campos do card (sempre presentes; "Sem dados suficientes" quando falta). */
export function performanceTexts(perf) {
  const lon = perf?.longevity;
  const bucket = lon ? LONGEVITY_BUCKETS.find((b) => b.min === lon.min && b.max === lon.max) : null;
  return {
    longevity: bucket ? bucket.label : NO_DATA,
    projection: perf?.projection ? PROJECTION_LABELS[perf.projection.level] : NO_DATA,
    projectionDuration: perf?.projectionDuration ? durationText(perf.projectionDuration) : NO_DATA,
  };
}

/** Combina fontes por campo, na ordem dada (a primeira com o campo vence); guarda a origem de cada campo. */
export function mergePerformance(...list) {
  const out = { longevity: null, projection: null, projectionDuration: null, sources: {} };
  for (const p of list) {
    if (!p) continue;
    for (const k of ['longevity', 'projection', 'projectionDuration']) {
      if (!out[k] && p[k]) { out[k] = p[k]; out.sources[k] = p.sources?.[k] || p.source || null; }
    }
  }
  return out.longevity || out.projection || out.projectionDuration ? out : null;
}
