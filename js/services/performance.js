/**
 * Desempenho estimado (fixação e projeção) — campo SOMENTE INFORMATIVO.
 *
 * Não entra no vetor olfativo, na afinidade, no ranking de popularidade nem na seleção das recomendações:
 * é lido apenas pelos cards do resultado (js/ui/result-view.js).
 *
 * Fontes aceitas (docs/METHODOLOGY.md, "Desempenho estimado"):
 *  - a própria marca, na página oficial do produto (ex.: Adel: "Termômetro de fixação" com horas e "Projeção");
 *  - 10ML Fragrance Index (consulta ao vivo, sem cópia para o repositório): escalas editoriais de 1 a 5
 *    para longevity ("1 short" a "5 very long") e projection ("1 skin scent" a "5 fills a room").
 * Nada é deduzido da concentração, da família ou das notas. Sem dado da fonte → "Sem dados suficientes".
 */

export const NO_DATA = 'Sem dados suficientes';
export const PERFORMANCE_DISCLAIMER = 'Desempenho estimado: varia conforme a pele, o clima e a aplicação.';

/** Níveis de projeção exibidos (pedido do proprietário: discreta, moderada, forte ou muito forte). */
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

/** Escala 1–5 da 10ML ("1 short" a "5 very long") → palavra, sem converter em horas (a fonte não informa horas). */
const LONGEVITY_SCALE_LABELS = { 1: 'curta', 2: 'curta a moderada', 3: 'moderada', 4: 'longa', 5: 'muito longa' };

const validHours = (h) => Number.isFinite(h) && h > 0 && h <= 48;
const validScale = (n) => Number.isInteger(n) && n >= 1 && n <= 5;

/**
 * Normaliza o desempenho para o formato interno; devolve null se não houver nenhum dado aproveitável.
 * @param {{longevity?:{hoursUpTo?:number, hours?:number, label?:string, scale?:number}, projection?:{label?:string, level?:string, scale?:number}, projectionHours?:number}} p
 */
export function normalizePerformance(p, source) {
  if (!p || typeof p !== 'object') return null;
  const out = { longevity: null, projection: null, projectionHours: null, source: source || p.source || null };
  const L = p.longevity;
  if (L && typeof L === 'object') {
    const lon = {};
    if (validHours(L.hoursUpTo)) lon.hoursUpTo = L.hoursUpTo;
    if (validHours(L.hours)) lon.hours = L.hours;
    if (typeof L.label === 'string' && L.label.trim()) lon.label = L.label.trim().slice(0, 40);
    if (validScale(L.scale)) lon.scale = L.scale;
    if (lon.hoursUpTo || lon.hours || lon.scale) out.longevity = lon;
  }
  const P = p.projection;
  if (P && typeof P === 'object') {
    const level = PROJECTION_LEVELS.includes(P.level) ? P.level
      : validScale(P.scale) ? projectionLevelFromScale(P.scale)
        : projectionLevelFromLabel(P.label);
    if (level) out.projection = { level, ...(validScale(P.scale) ? { scale: P.scale } : {}) };
  }
  if (validHours(p.projectionHours)) out.projectionHours = p.projectionHours;
  return out.longevity || out.projection || out.projectionHours ? out : null;
}

const hoursText = (h) => `${String(h).replace('.', ',')} h`;

/** Textos prontos para os três campos do card (sempre presentes; "Sem dados suficientes" quando falta). */
export function performanceTexts(perf) {
  const lon = perf?.longevity;
  let longevity = NO_DATA;
  if (lon?.hoursUpTo) longevity = `Até ${hoursText(lon.hoursUpTo)}${lon.label ? ` · ${lon.label.toLowerCase()}` : ''}`;
  else if (lon?.hours) longevity = `Cerca de ${hoursText(lon.hours)}${lon.label ? ` · ${lon.label.toLowerCase()}` : ''}`;
  else if (lon?.scale) {
    const w = LONGEVITY_SCALE_LABELS[lon.scale];
    longevity = `${w.charAt(0).toUpperCase()}${w.slice(1)} (${lon.scale} de 5) · horas não informadas pela fonte`;
  }
  const pr = perf?.projection;
  const projection = pr ? `${PROJECTION_LABELS[pr.level]}${pr.scale ? ` (${pr.scale} de 5)` : ''}` : NO_DATA;
  const projectionDuration = perf?.projectionHours ? `Cerca de ${hoursText(perf.projectionHours)}` : NO_DATA;
  return { longevity, projection, projectionDuration };
}
