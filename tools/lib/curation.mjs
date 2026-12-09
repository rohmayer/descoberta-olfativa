/**
 * Revisão de lotes de curadoria externa (registros pesquisados um a um, com a fonte de cada um).
 *
 * Um lote de curadoria NÃO é um arquivo de importação autorizado. Este módulo:
 *  - converte cada registro para o formato nativo do catálogo por marca (docs/DATA.md);
 *  - normaliza notas (taxonomia), família (rótulo da fonte → famílias do app) e concentração
 *    (Deo Parfum e Deo Colônia preservados, nunca convertidos para EDP/EDC);
 *  - decide se o uso está permitido (dupla trava: política da marca/licença E revisão do proprietário);
 *  - aponta duplicidades (mesma identidade, flanker, mesma pirâmide em outra casa).
 * Nada é inventado: campo ausente na fonte fica ausente.
 */
import { normalize } from '../../js/utils/text.js';
import { concentrationFromLabel } from '../../js/utils/concentration.js';
import { identityOf, samePerfume, houseKey } from '../../js/services/identity.js';

/** Políticas de fonte (sourcePolicy.classification) que permitem usar os fatos olfativos com citação. */
export const PERMITTED_POLICIES = new Set(['Licença aberta verificada', 'Consulta autorizada', 'Curadoria permitida']);
/** Situações de revisão que o PROPRIETÁRIO marca depois de conferir os direitos de reutilização. */
export const APPROVED_REVIEW = new Set(['aprovado', 'approved', 'autorizado', 'authorized']);

/**
 * Rótulo de família da fonte → famílias do app. A primeira palavra define a família; a segunda, quando
 * for outra família reconhecida, a subfamília. "Oriental" = âmbar (nomenclatura atual de Michael Edwards).
 */
const FAMILY_WORDS = [
  [/^floral branc/, 'floral-branca'],
  [/^(citric|citrus)/, 'citrica'],
  [/^(amadeirad|woody|wood)/, 'amadeirada'],
  [/^(ambar|ambarad|amber|oriental|resinos)/, 'ambarada'],
  [/^(aromatic|fougere|verde|green|herbal)/, 'verde-aromatica'],
  [/^floral/, 'floral'],
  [/^gourmand/, 'gourmand'],
  [/^(frutad|fruity)/, 'frutada'],
  [/^(especiad|spicy)/, 'especiada'],
  [/^(almiscarad|musk)/, 'almiscarada'],
  [/^(atalcad|powdery)/, 'atalcada'],
  [/^(aquatic|aquos|marinh|mineral)/, 'aquatica-mineral'],
  [/^(couro|leather)/, 'couro-fumaca'],
  [/^oud/, 'oud'],
];

function familyOfWord(w) {
  for (const [re, id] of FAMILY_WORDS) if (re.test(w)) return id;
  return null;
}

/** { family, subfamily } a partir do rótulo da fonte; null quando a fonte não informa. */
export function mapFamily(label, subLabel = null) {
  if (!label) return { family: null, subfamily: null };
  const n = normalize(label);
  if (/^floral branc/.test(n)) return { family: 'floral-branca', subfamily: subLabel ? familyOfWord(normalize(subLabel)) : null };
  const words = n.split(/\s+/).filter(Boolean);
  const family = familyOfWord(words[0]);
  let subfamily = null;
  for (const w of [...(subLabel ? [normalize(subLabel)] : []), ...words.slice(1)]) {
    const f = familyOfWord(w);
    if (f && f !== family) { subfamily = f; break; }
  }
  return { family, subfamily };
}

export const listOf = (v) => (Array.isArray(v) ? v : String(v ?? '').split(';')).map((x) => String(x).trim()).filter(Boolean);

/** Resolve notas na taxonomia: { ids, names (nome em inglês da taxonomia), unmatched (texto da fonte) }. */
export function resolveList(model, list) {
  const ids = []; const names = []; const unmatched = [];
  for (const raw of list) {
    const m = model.resolveNote(raw);
    if (!m) { unmatched.push(raw); continue; }
    if (ids.includes(m.id)) continue;
    ids.push(m.id);
    names.push(m.en || m.id);
  }
  return { ids, names, unmatched };
}

/** Contratipo declarado no endereço da própria página ("...-inspiracao-olfativa-le-male-elixir"). */
export function inspirationFromUrl(url) {
  const m = /inspiracao-olfativa-([a-z0-9-]+?)\/?$/.exec(String(url || '').split('?')[0]);
  return m ? m[1].replace(/-/g, ' ') : null;
}

/**
 * Decisão de uso. Só é permitido quando:
 *  (1) há base de reutilização: licença informada no registro OU política da marca que permite curadoria; e
 *  (2) o proprietário marcou a revisão como aprovada; e
 *  (3) a fonte é da própria marca (fonte secundária exige confirmação da marca).
 */
export function decidePermission(rec, brandFile) {
  const reasons = [];
  const policy = brandFile?.sourcePolicy?.classification || null;
  const hasBasis = Boolean(rec.license) || PERMITTED_POLICIES.has(policy);
  if (!hasBasis) {
    reasons.push(rec.license ? '' : 'licença de reutilização não informada no registro (license: null)');
    reasons.push(brandFile
      ? `política da marca no projeto: "${policy}" (não permite reutilização)`
      : 'marca sem ficha de política de fonte no projeto (data/source/brands)');
  }
  if (!APPROVED_REVIEW.has(normalize(rec.review_status || ''))) reasons.push(`revisão de direitos pendente (review_status: ${rec.review_status || 'ausente'})`);
  const secondary = /secundaria/.test(normalize(rec.provider || '')) || normalize(rec.provenance || '') === 'editorial';
  if (secondary) reasons.push('fonte secundária (revendedor de decants): confirmar com a marca antes de publicar');
  return { permitted: reasons.filter(Boolean).length === 0, reasons: reasons.filter(Boolean), policy };
}

/** Converte um registro do lote para o formato nativo do catálogo por marca (docs/DATA.md). */
export function convertRecord(rec, { model, brandFile, lotDate }) {
  const top = resolveList(model, listOf(rec.top_notes));
  const heart = resolveList(model, listOf(rec.heart_notes));
  const base = resolveList(model, listOf(rec.base_notes));
  const flat = resolveList(model, listOf(rec.notes));
  const pyramid = top.ids.length || heart.ids.length || base.ids.length;
  const unmatched = [...top.unmatched, ...heart.unmatched, ...base.unmatched, ...flat.unmatched];
  const concentration = concentrationFromLabel(rec.concentration);
  const { family, subfamily } = mapFamily(rec.family_source_label, rec.subfamily_source_label);
  const permission = decidePermission(rec, brandFile);
  const inspired = inspirationFromUrl(rec.url);
  const secondary = permission.reasons.some((r) => r.startsWith('fonte secundária'));
  const out = {
    name: rec.name,
    brand: rec.brand,
    ...(listOf(rec.aliases).length ? { aliases: listOf(rec.aliases) } : {}),
    ...(concentration ? { concentration } : {}),
    ...(rec.concentration ? { concentrationLabel: rec.concentration } : {}),
    ...(family ? { family } : {}),
    ...(subfamily ? { subfamily } : {}),
    ...(rec.family_source_label ? { familySourceLabel: [rec.family_source_label, rec.subfamily_source_label].filter(Boolean).join(' / ') } : {}),
    ...(rec.audience ? { audience: rec.audience } : {}),
    ...(listOf(rec.perfumers).length ? { perfumers: listOf(rec.perfumers) } : {}),
    ...(rec.category === 'nacional' || /origem brasil/i.test(rec.provenance_note || '') ? { origin: 'Brazil' } : {}),
    ...(inspired ? { inspiredBy: { brand: null, name: inspired, evidence: 'endereço da página da própria marca' } } : {}),
    notes: pyramid ? { top: top.names, heart: heart.names, base: base.names } : { flat: flat.names },
    ...(unmatched.length ? { unmatchedNotes: unmatched } : {}),
    sources: [{
      type: secondary ? 'loja-especializada' : 'site-oficial',
      url: rec.url,
      checkedAt: rec.verified_at || lotDate,
      title: secondary ? 'Fonte secundária (curadoria externa)' : `Página do produto — ${rec.brand}`,
    }],
    verification: {
      status: 'pendente',
      method: 'curadoria-externa',
      checkedAt: rec.verified_at || lotDate,
      ...(inspired ? { contratipoNotesFromBrand: true } : {}),
      note: [
        'Lote de curadoria externa: registro factual individual.',
        permission.permitted ? 'Uso permitido.' : `Fora da produção: ${permission.reasons.join('; ')}.`,
        !pyramid && flat.names.length ? 'A fonte lista as notas sem divisão por estágio; nenhuma pirâmide foi inventada.' : '',
        rec.concentration && !concentration ? `Concentração da fonte ("${rec.concentration}") sem correspondência; não convertida.` : '',
        rec.provenance_note ? `Nota da curadoria: ${rec.provenance_note.trim()}` : '',
      ].filter(Boolean).join(' '),
    },
    curation: {
      provider: rec.provider || null,
      provenance: rec.provenance || null,
      license: rec.license ?? null,
      reviewStatus: rec.review_status || null,
      category: rec.category || null,
      ...(listOf(rec.character).length ? { characterSource: listOf(rec.character) } : {}),
    },
  };
  return { record: out, permission, noteIds: [...top.ids, ...heart.ids, ...base.ids, ...flat.ids], unmatched, pyramid: Boolean(pyramid) };
}

const jaccard = (a, b) => {
  const A = new Set(a); const B = new Set(b);
  const inter = [...A].filter((x) => B.has(x)).length;
  return A.size + B.size ? inter / (A.size + B.size - inter) : 0;
};

/**
 * Duplicidades e parentescos de um registro convertido em relação a uma lista de perfumes
 * ({name, brand, concentration, aliases, noteIds?, where}).
 *  - "duplicado": mesma identidade (identity.js) — o mesmo perfume;
 *  - "flanker": mesma casa, nome contém o outro com palavras a mais — NÃO é duplicado;
 *  - "mesma-piramide": casa diferente com notas praticamente iguais (contratipo / mesma inspiração) — NÃO é duplicado.
 */
export function relations(conv, others) {
  const me = { name: conv.record.name, brand: conv.record.brand, concentration: conv.record.concentration || null };
  const myNames = [me.name, ...(conv.record.aliases || [])];
  const out = [];
  for (const o of others) {
    if (o.self) continue;
    const sameHouse = houseKey(o.brand) === houseKey(me.brand);
    const oNames = [o.name, ...(o.aliases || [])];
    if (sameHouse && myNames.some((n) => oNames.some((m) => samePerfume({ ...me, name: n }, { brand: o.brand, name: m, concentration: o.concentration || null })))) {
      out.push({ kind: 'duplicado', other: o });
      continue;
    }
    if (sameHouse) {
      const a = identityOf(me).key.split('|')[1];
      const b = identityOf(o).key.split('|')[1];
      const wa = a.split(' '); const wb = b.split(' ');
      const contains = (x, y) => x.length < y.length && x.every((w) => y.includes(w));
      if (contains(wa, wb) || contains(wb, wa)) { out.push({ kind: 'flanker', other: o }); continue; }
    }
    if (!sameHouse && o.noteIds?.length >= 5 && conv.noteIds.length >= 5 && jaccard(conv.noteIds, o.noteIds) >= 0.85) {
      out.push({ kind: 'mesma-piramide', other: o, similarity: Number(jaccard(conv.noteIds, o.noteIds).toFixed(2)) });
    }
  }
  return out;
}
