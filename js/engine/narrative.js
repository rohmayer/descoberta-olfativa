/**
 * Geração de textos personalizados (pt-BR) a partir dos dados calculados.
 * Cada frase só é incluída quando há evidência correspondente no perfil — evitando
 * descrições genéricas que serviriam para qualquer pessoa.
 */
import { joinPt, capitalize } from '../utils/text.js';
import { INTENSITY_LABELS } from './olfactory-profile.js';

export const OCCASION_LABELS = {
  'dia-a-dia': 'dia a dia', trabalho: 'trabalho', encontros: 'encontros', eventos: 'eventos sofisticados',
  festas: 'festas', academia: 'academia', noite: 'uso noturno', todas: 'todas as ocasiões',
};
export const CLIMATE_LABELS = { quente: 'clima quente', frio: 'clima frio', ameno: 'clima ameno', todos: 'todos os climas' };

export function createLabeler(taxonomy) {
  const dim = Object.fromEntries(taxonomy.dimensions.map((d) => [d.id, d]));
  const materials = new Map(taxonomy.materials.map((m) => [m.id, m]));
  return {
    dim: (id) => (dim[id]?.label || id).toLowerCase(),
    dimTitle: (id) => dim[id]?.label || id,
    dimPlural: (id) => (dim[id]?.plural || id).toLowerCase(),
    note: (id) => materials.get(id)?.pt || id,
    family: (id) => taxonomy.families[id]?.label || id,
  };
}

export function describeProfile(profile, labels) {
  if (!profile.hasSignal) {
    return ['Ainda não há informações suficientes para identificar um perfil. Avalie positivamente ao menos um perfume ou indique características que você aprecia.'];
  }
  const p = [];
  const accords = profile.accords.map(labels.dim);
  const dominance = profile.dimScores[profile.accords[0]] ?? 0;
  const second = profile.dimScores[profile.accords[1]] ?? 0;
  const strength = second && second / dominance > 0.85 ? 'um equilíbrio entre' : 'uma afinidade marcante por';
  const fam = profile.familyAffinity[0];
  p.push(`Seu perfil revela ${strength} fragrâncias de caráter ${joinPt(accords)}${fam ? `, com maior proximidade da família ${labels.family(fam.id).toLowerCase()}` : ''}.`);

  const recurring = profile.topNotes.filter((n) => n.count >= 2);
  if (recurring.length >= 2) {
    p.push(`Entre os perfumes que você avaliou positivamente, as notas que mais se repetem são ${joinPt(recurring.slice(0, 4).map((n) => labels.note(n.id).toLowerCase()))} — um sinal consistente do que chama sua atenção.`);
  } else if (profile.topNotes.length) {
    p.push(`As notas com maior peso nas suas escolhas incluem ${joinPt(profile.topNotes.slice(0, 4).map((n) => labels.note(n.id).toLowerCase()))}.`);
  }

  if (profile.secondary.length) {
    p.push(`Em segundo plano, aparecem nuances ${joinPt(profile.secondary.slice(0, 3).map(labels.dimPlural))}, que ampliam o repertório sem mudar a essência do seu gosto.`);
  }

  const avoided = [...new Set([...profile.avoidedDims, ...profile.explicitAvoided])];
  if (avoided.length) {
    p.push(`Por outro lado, características ${joinPt(avoided.slice(0, 3).map(labels.dimPlural))} ${profile.explicitAvoided.length ? 'foram indicadas como menos desejadas ou ' : ''}aparecem com frequência entre as fragrâncias que você não gosta — vale ter cautela com composições em que elas predominam.`);
  }

  const ctx = [];
  if (profile.intensity.level && profile.intensity.level !== 'depende') {
    ctx.push(`intensidade ${INTENSITY_LABELS[profile.intensity.level].toLowerCase()}${profile.intensity.source === 'estimada' ? ' (estimada a partir dos seus perfumes)' : ''}`);
  }
  if (profile.occasions.values.length && !profile.occasions.all) ctx.push(`uso em ${joinPt(profile.occasions.values.slice(0, 3).map((o) => OCCASION_LABELS[o] || o))}`);
  if (ctx.length) p.push(`${capitalize(joinPt(ctx))} completam o retrato das suas preferências.`);

  if (profile.contradictions.length) {
    const c = profile.contradictions[0];
    p.push(`Curiosamente, ${c.disliked} — que você não gosta — é muito semelhante a ${c.liked}, que você aprecia. Diferenças sutis de dosagem, concentração ou contexto de uso podem explicar essa divergência.`);
  }
  return p;
}

export function describeRecommendation(item, labels) {
  const r = item.reasons || {};
  const parts = [];
  if (r.sharedDims?.length) {
    parts.push(`Recomendada porque combina características ${joinPt(r.sharedDims.map(labels.dimPlural))} recorrentes entre os perfumes que você avaliou positivamente.`);
  } else {
    parts.push('Recomendada pela proximidade geral com o seu perfil olfativo.');
  }
  if (r.sharedNotes?.length) parts.push(`Traz ${joinPt(r.sharedNotes.map((n) => labels.note(n).toLowerCase()))}, notas de destaque nas suas escolhas.`);
  if (r.anchor) parts.push(`É uma das opções mais próximas de ${r.anchor.name} (${r.anchor.brand}) no catálogo disponível.`);
  if (r.flankerOf) parts.push(`Pertence à mesma linha de ${r.flankerOf}.`);
  if (r.avoidedHere?.length) parts.push(`Atenção: possui traços ${joinPt(r.avoidedHere.map(labels.dimPlural))}, que você tende a evitar — incluída pela forte afinidade nos demais aspectos.`);
  return parts.join(' ');
}
