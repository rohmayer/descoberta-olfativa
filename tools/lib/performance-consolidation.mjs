/**
 * Consolidação de relatos públicos de desempenho (v1.4.6) — determinística e reproduzível.
 *
 * Entrada (data/source/performance/relatos.json, um item por perfume do catálogo):
 *   longevity:          [[min, max], …]  horas de fixação na pele, um par por relato (max null = "N h ou mais")
 *   projection:         ["discreta"|"moderada"|"forte"|"muito-forte", …]  um por relato
 *   projectionDuration: [[min, max], …]  horas em que a projeção é percebida, um par por relato
 *   sources:            [{ url, type }]   páginas consultadas (nunca Fragrantica/Parfumo)
 *
 * Regras:
 *  - cada campo exige ao menos MIN_REPORTS relatos; com menos, o campo fica sem dado;
 *  - fixação: mediana dos pontos médios dos relatos → faixa de apresentação que a contém (a mediana não é
 *    puxada por um relato isolado muito alto ou muito baixo);
 *  - projeção: mediana ordinal dos níveis (discreta < moderada < forte < muito forte);
 *  - duração da projeção: mediana dos inícios e mediana dos fins, arredondadas a meia hora;
 *  - consistência (interna, nunca exibida): parcela de relatos de fixação compatíveis com a faixa escolhida.
 */
import { LONGEVITY_BUCKETS, longevityBucket, PROJECTION_LEVELS } from '../../js/services/performance.js';

export const MIN_REPORTS = 2;
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const half = (x) => Math.round(x * 2) / 2;
const validPair = (p) => Array.isArray(p) && Number.isFinite(p[0]) && p[0] >= 0 && (p[1] === null || (Number.isFinite(p[1]) && p[1] >= p[0])) && (p[1] ?? p[0]) <= 48;

export function consolidate(entry) {
  const errors = [];
  const L = (entry.longevity || []).filter((p) => { const ok = validPair(p); if (!ok) errors.push(`fixação inválida ${JSON.stringify(p)}`); return ok; });
  const P = (entry.projection || []).filter((x) => { const ok = PROJECTION_LEVELS.includes(x); if (!ok) errors.push(`projeção inválida ${x}`); return ok; });
  const D = (entry.projectionDuration || []).filter((p) => { const ok = validPair(p) && p[1] !== null && p[1] <= 24; if (!ok) errors.push(`duração inválida ${JSON.stringify(p)}`); return ok; });
  const out = { longevity: null, projection: null, projectionDuration: null, reports: { longevity: L.length, projection: P.length, projectionDuration: D.length }, consistency: null, errors };
  if (L.length >= MIN_REPORTS) {
    const mids = L.map(([a, b]) => (b === null ? a + 1 : (a + b) / 2));
    const b = longevityBucket(median(mids));
    if (b) {
      out.longevity = { min: b.min, max: b.max };
      const fits = L.filter(([a, bb]) => a < (b.max ?? Infinity) && (bb ?? Infinity) > b.min).length / L.length;
      out.consistency = fits >= 0.75 && L.length >= 3 ? 'alta' : fits >= 0.5 ? 'media' : 'baixa';
    }
  }
  if (P.length >= MIN_REPORTS) {
    const ord = P.map((x) => PROJECTION_LEVELS.indexOf(x)).sort((a, b) => a - b);
    out.projection = { level: PROJECTION_LEVELS[ord[(ord.length - 1) >> 1]] };
  }
  if (D.length >= MIN_REPORTS) {
    const lo = half(median(D.map((p) => p[0])));
    const hi = half(median(D.map((p) => p[1])));
    if (hi > 0) out.projectionDuration = { min: Math.max(0.5, lo), max: Math.max(Math.max(0.5, lo), hi) };
  }
  return out;
}

export { LONGEVITY_BUCKETS };
