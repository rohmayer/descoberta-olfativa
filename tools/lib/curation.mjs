/**
 * Revisão de lotes de curadoria externa (registros pesquisados um a um, com a fonte de cada um).
 *
 * Um lote de curadoria NÃO é um arquivo de importação autorizado. Este módulo:
 *  - converte cada registro para o formato nativo do catálogo por marca (docs/DATA.md);
 *  - normaliza notas (taxonomia), família (rótulo da fonte → famílias do app) e concentração
 *    (Deo Parfum e Deo Colônia preservados, nunca convertidos para EDP/EDC);
 *  - revisa CADA CAMPO (docs/CURATION-POLICY.md): fatos são publicáveis sem licença quando a fonte não
 *    registra restrição; restrições bloqueiam só os campos que cobrem; textos e imagens nunca vêm de lote;
 *  - aponta duplicidades (mesma identidade, flanker, mesma pirâmide em outra casa).
 * Nada é inventado: campo ausente na fonte fica ausente.
 */
import { normalize } from '../../js/utils/text.js';
import { concentrationFromLabel } from '../../js/utils/concentration.js';
import { identityOf, samePerfume, houseKey } from '../../js/services/identity.js';
import { SOURCE_RESTRICTIONS } from './brand-records.mjs';

/** Situações de revisão que o PROPRIETÁRIO pode marcar (registradas, mas não são mais exigidas para fatos). */
export const APPROVED_REVIEW = new Set(['aprovado', 'approved', 'autorizado', 'authorized']);

/**
 * Rótulo de família da fonte → famílias do app. A primeira palavra define a família; a segunda, quando
 * for outra família reconhecida, a subfamília. "Oriental" = âmbar (nomenclatura atual de Michael Edwards).
 */
const FAMILY_WORDS = [
  [/^floral branc/, 'floral-branca'],
  [/^(citric|citrus)/, 'citrica'],
  // Chipre: família "Mossy Woods" (Michael Edwards), como no adaptador da 10ML. "Madeira"/"Amaderado": grafias de amadeirado.
  [/^(amadeirad|amaderad|madeira|woody|wood|chypre|chipre)/, 'amadeirada'],
  [/^(ambar|ambarad|amber|oriental|resinos)/, 'ambarada'],
  [/^(aromatic|fougere|verde|green|herbal|ervas)/, 'verde-aromatica'],
  [/^floral/, 'floral'],
  [/^gourmand/, 'gourmand'],
  [/^(frutad|frutal|fruity)/, 'frutada'],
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
  // "Floriental" = floral âmbar (Edwards): família floral, subfamília ambarada.
  if (/^floriental/.test(n)) {
    const rest = mapFamily(n.replace(/^floriental\s*/, '') || null, subLabel);
    return { family: 'floral', subfamily: rest.family && rest.family !== 'floral' ? rest.family : 'ambarada' };
  }
  // Palavras que não são olfativas ("Característica Vegano") não entram na classificação.
  const words = n.replace(/\bcaracteristica\b|\bvegan[oa]s?\b/g, ' ').split(/\s+/).filter(Boolean);
  // A família é a primeira palavra reconhecida ("Lavanda Aromática" → aromática).
  const family = words.map(familyOfWord).find(Boolean) || null;
  let subfamily = null;
  for (const w of [...(subLabel ? normalize(subLabel).split(/\s+/) : []), ...words.slice(1)]) {
    const f = familyOfWord(w);
    if (f && f !== family) { subfamily = f; break; }
  }
  // Sem família reconhecida ("Adocicado"), também não há subfamília: o rótulo original fica registrado.
  return { family, subfamily: family ? subfamily : null };
}

/**
 * A mesma matéria-prima com forma ou origem declarada ("Pétalas de Jasmim", "Óleo de Patchouli da Indonésia",
 * "Sândalo Australiano", "Bergamota da Itália"): só é usada quando o nome exato não existe na taxonomia,
 * e nunca muda a matéria ("Folha de Violeta" continua diferente de violeta: "folha" não é removida).
 */
const ORIGIN_ADJ = 'australian[oa]|italian[oa]|frances[ae]?|indian[oa]|eg[ií]pci[oa]|marroquin[oa]|brasileir[oa]|turc[oa]|bulgar[oa]|espanhol[a]?|siciliano|siciliana|amazonic[oa]|indonesi[oa]|haitian[oa]|chines[a]?|tunisian[oa]|africano|africana|de madagascar|da indonesia|da indonésia|da italia|da itália|do haiti|da australia|da austrália|do brasil|da amazonia|da amazônia|da india|da índia|do egito|do marrocos|da tunisia|da tunísia|da turquia|da bulgaria|da bulgária|da franca|da frança|da calabria|da calábria|do sri lanka|de grasse';
export function withoutQualifiers(raw) {
  return String(raw)
    .replace(/^(?:p[eé]talas?|[oó]leo|ess[eê]ncia|absoluto|extrato|notas?|madeira)\s+(?:de|da|do)\s+/i, '')
    .replace(new RegExp(`\\s+(?:${ORIGIN_ADJ})$`, 'i'), '')
    .trim();
}

export const listOf = (v) => (Array.isArray(v) ? v : String(v ?? '').split(';')).map((x) => String(x).trim()).filter(Boolean);

/** Resolve notas na taxonomia: { ids, names (nome em inglês da taxonomia), unmatched (texto da fonte) }. */
// Trechos de texto que escapam para a lista de notas ("Formato", "São perfumes de alta fixação", "projeção",
// "Coentro Fundo Âmbar" com rótulo de etapa no meio) nunca são notas: descartados, nem como texto sem peso.
const PROSE = /\b(?:formato|fixa[cç][aã]o|proje[cç][aã]o|destaques?|f[oó]rmula|suavidade|aconchegante|ingredientes como|s[aã]o perfumes?|topo|corpo|fundo|sa[ií]da)\b/i;
export const isProse = (raw) => PROSE.test(raw) || String(raw).trim().split(/\s+/).length > 5;

export function resolveList(model, list) {
  const ids = []; const names = []; const unmatched = [];
  for (const raw of list) {
    const m = model.resolveNote(raw) || model.resolveNote(withoutQualifiers(raw));
    if (!m) { if (!isProse(raw)) unmatched.push(raw); continue; }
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
 * Restrições de uso registradas na política de fonte da marca (sourcePolicy.restrictions), cada uma com o
 * efeito sobre os campos. Uma restrição só bloqueia o que ela cobre (docs/CURATION-POLICY.md):
 *  - imagens / textos: fotos e textos autorais nunca são usados sem licença; não bloqueiam fatos;
 *  - coleta-automatizada: proíbe robôs/raspagem; a leitura manual de uma página continua possível;
 *  - reproducao-de-material: os termos proíbem reproduzir o material do site sem consentimento escrito.
 *    Caso juridicamente incerto para as listas de notas e rótulos de família: ficam "direitos-pendentes";
 *    nome, marca e concentração (identificação nominativa do produto) continuam publicáveis;
 *  - dados-de-produto: os termos proíbem expressamente reutilizar dados/informações de produto: só a
 *    identificação nominativa é publicada;
 *  - uso-nao-aprovado: a marca recusou o uso: nada é publicado.
 */
export const RESTRICTIONS = SOURCE_RESTRICTIONS;
const BLOCKS_OLFACTORY = new Set(['reproducao-de-material', 'dados-de-produto']);

/** Bases de reutilização (texto curto, citado em cada campo). */
export const BASES = {
  identificacao: 'identificação nominativa do produto (nome, marca, concentração)',
  fato: 'informação factual reexpressa em estrutura própria (Lei 9.610/1998, art. 8º; sem cópia de texto, imagem ou da organização da fonte)',
  editorial: 'classificação editorial do projeto a partir do rótulo declarado pela fonte',
  restricao: 'restrição de uso registrada na política da fonte: campo fora da publicação até autorização',
  conflito: 'fontes conflitantes: campo fora da publicação até confirmação',
};

const IDENT_FIELDS = ['name', 'brand', 'aliases', 'concentration'];
const FACT_FIELDS = ['perfumers', 'origin', 'year', 'collection', 'inspiredBy', 'audience'];
const OLFACTORY_FACTS = ['notes', 'familySourceLabel'];

/**
 * Revisão POR CAMPO de um registro convertido (política v1.4.3). A falta de licença, sozinha, não impede
 * fatos; textos e imagens nunca vêm de lote; restrição registrada bloqueia só os campos que ela cobre.
 * Retorna { fieldReview, decision: 'incorporado'|'parcial'|'pendente', pendingFields, reasons, dataLevel }.
 */
export function reviewFields(record, brandFile, { secondary = false, conflicts = [], method: forcedMethod = null, fieldExtras = {} } = {}) {
  const restrictions = (brandFile?.sourcePolicy?.restrictions || []).filter((r) => RESTRICTIONS.has(r));
  const refused = restrictions.includes('uso-nao-aprovado');
  const olfactoryBlocked = restrictions.some((r) => BLOCKS_OLFACTORY.has(r));
  const method = forcedMethod || (secondary ? 'leitura-manual-fonte-secundaria' : 'leitura-manual-fonte-oficial');
  const present = (f) => {
    const v = record[f];
    if (f === 'notes') return ['top', 'heart', 'base', 'flat'].some((t) => (v?.[t] || []).length);
    return Array.isArray(v) ? v.length > 0 : v != null && v !== '';
  };
  const fieldReview = {};
  const pendingFields = [];
  const reasons = [];
  const set = (f, status, basis, extra = {}) => {
    fieldReview[f] = { status, basis, source: 0, method, ...(restrictions.length ? { restrictions } : {}), ...(fieldExtras[f] || {}), ...extra };
  };
  for (const f of IDENT_FIELDS) {
    if (!present(f)) continue;
    if (refused) set(f, 'uso-nao-aprovado', BASES.restricao); else set(f, 'fato-verificado', BASES.identificacao);
  }
  for (const f of FACT_FIELDS) {
    if (!present(f)) continue;
    if (refused) set(f, 'uso-nao-aprovado', BASES.restricao);
    else if (f === 'audience' && secondary) set(f, 'fato-pendente', 'público só é publicado quando declarado pela própria marca');
    else set(f, 'fato-verificado', BASES.fato);
  }
  for (const f of OLFACTORY_FACTS) {
    if (!present(f)) continue;
    if (refused) set(f, 'uso-nao-aprovado', BASES.restricao);
    else if (olfactoryBlocked) set(f, 'direitos-pendentes', BASES.restricao);
    else set(f, 'fato-verificado', BASES.fato);
  }
  for (const f of ['family', 'subfamily']) {
    if (!present(f)) continue;
    const label = fieldReview.familySourceLabel?.status;
    if (label && label !== 'fato-verificado') set(f, label, BASES.restricao);
    else set(f, 'classificacao-editorial', BASES.editorial, { derivedFrom: 'familySourceLabel' });
  }
  for (const { field, note } of conflicts) {
    if (fieldReview[field]) fieldReview[field] = { ...fieldReview[field], status: 'fato-pendente', basis: BASES.conflito, evidence: note };
  }
  for (const [f, rev] of Object.entries(fieldReview)) {
    if (['fato-pendente', 'direitos-pendentes', 'uso-restrito', 'uso-nao-aprovado'].includes(rev.status)) pendingFields.push(f);
  }
  if (refused) reasons.push('marca recusou o uso (uso-nao-aprovado)');
  if (olfactoryBlocked && pendingFields.some((f) => ['notes', 'familySourceLabel', 'family', 'subfamily'].includes(f))) {
    const held = pendingFields.filter((f) => ['notes', 'familySourceLabel', 'family', 'subfamily'].includes(f)).map((f) => (f === 'notes' ? 'notas' : f === 'familySourceLabel' ? 'rótulo de família' : f === 'family' ? 'família' : 'subfamília'));
    reasons.push(`termos da fonte proíbem reproduzir o material sem consentimento escrito: ${held.join(', ')} aguardam autorização (identificação nominativa publicada)`);
  }
  for (const { field, note } of conflicts) if (pendingFields.includes(field)) reasons.push(`${field}: ${note}`);
  const identOk = fieldReview.name?.status === 'fato-verificado';
  const decision = !identOk ? 'pendente' : pendingFields.length ? 'parcial' : 'incorporado';
  const approvedNotes = fieldReview.notes?.status === 'fato-verificado';
  const approvedFamily = fieldReview.family && fieldReview.family.status === 'classificacao-editorial';
  const dataLevel = approvedNotes || approvedFamily ? 'completo' : 'identificacao';
  return { fieldReview, decision, pendingFields, reasons, dataLevel };
}

/** Registro pronto para a ficha da marca: campos pendentes são retirados (não levam valor ao catálogo). */
export function publishableRecord(record, review) {
  const out = {};
  for (const [k, v] of Object.entries(record)) {
    if (k === 'brand' || k === 'curation') continue;
    if (review.pendingFields.includes(k)) continue;
    if (k === 'unmatchedNotes' && review.pendingFields.includes('notes')) continue;
    out[k] = v;
  }
  if (out.audience) out.audienceStatedBy = 'marca';
  if (review.dataLevel === 'identificacao') out.dataLevel = 'identificacao';
  out.fieldReview = review.fieldReview;
  return out;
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
  const secondary = /secundaria/.test(normalize(rec.provider || '')) || normalize(rec.provenance || '') === 'editorial';
  const inspired = inspirationFromUrl(rec.url);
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
      title: rec.source_title || (secondary ? 'Fonte secundária (curadoria externa)' : `Página do produto — ${rec.brand}`),
    }],
    verification: {
      status: rec.verification_status || (secondary ? 'parcial' : 'verificado'),
      method: rec.verification_method || (secondary ? 'leitura-manual-fonte-secundaria' : 'leitura-manual-fonte-oficial'),
      checkedAt: rec.verified_at || lotDate,
      ...(inspired ? { contratipoNotesFromBrand: true } : {}),
      note: [
        rec.verification_note || 'Lote de curadoria externa: registro factual individual.',
        rec.verification_note ? '' : secondary ? 'Fonte secundária (loja especializada); dados factuais conferidos na página citada.' : 'Dados factuais lidos na página oficial do produto.',
        !pyramid && flat.names.length ? 'A fonte lista as notas sem divisão por estágio; nenhuma pirâmide foi inventada.' : '',
        rec.concentration && !concentration ? `Concentração da fonte ("${rec.concentration}") sem correspondência; não convertida.` : '',
      ].filter(Boolean).join(' '),
    },
    curation: {
      provider: rec.provider || null,
      provenance: rec.provenance || null,
      license: rec.license ?? null,
      reviewStatus: rec.review_status || null,
      ...(rec.provenance_note ? { note: rec.provenance_note.trim() } : {}),
      category: rec.category || null,
      ...(listOf(rec.character).length ? { characterSource: listOf(rec.character) } : {}),
    },
  };
  const review = reviewFields(out, brandFile, { secondary, conflicts: rec.conflicts || [], method: rec.verification_method || null, fieldExtras: rec.field_extras || {} });
  return { record: out, review, secondary, noteIds: [...top.ids, ...heart.ids, ...base.ids, ...flat.ids], unmatched, pyramid: Boolean(pyramid) };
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
/** Palavras que não fazem de um nome outro perfume (público, edição, embalagem). */
export const NON_DISTINGUISHING = new Set(['masculino', 'feminino', 'masculina', 'feminina', 'woman', 'women', 'man', 'men', 'homme', 'femme', 'for', 'classico', 'classica', 'original', 'edicao', 'limitada', 'unidades', 'unidade', 'kit']);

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
      if (contains(wa, wb) || contains(wb, wa)) {
        // Nome com ou sem complemento ("Kaiak" × "Kaiak Masculino") e a mesma pirâmide na mesma concentração:
        // provavelmente o mesmo perfume com outro nome comercial; nunca entra como perfume novo.
        const sameConc = !me.concentration || !o.concentration || me.concentration === o.concentration;
        // Só quando as palavras a mais não distinguem perfumes (público, "clássico", edição limitada);
        // "Extreme", "Intense", "Elixir"… são flankers mesmo com pirâmide parecida.
        const extra = (wa.length > wb.length ? wa.filter((w) => !wb.includes(w)) : wb.filter((w) => !wa.includes(w)));
        if (sameConc && extra.every((w) => NON_DISTINGUISHING.has(w)) && o.noteIds?.length >= 4 && conv.noteIds.length >= 4 && jaccard(conv.noteIds, o.noteIds) >= 0.8) {
          out.push({ kind: 'duplicado-provavel', other: o, similarity: Number(jaccard(conv.noteIds, o.noteIds).toFixed(2)) });
        } else out.push({ kind: 'flanker', other: o });
        continue;
      }
    }
    if (!sameHouse && o.noteIds?.length >= 5 && conv.noteIds.length >= 5 && jaccard(conv.noteIds, o.noteIds) >= 0.85) {
      out.push({ kind: 'mesma-piramide', other: o, similarity: Number(jaccard(conv.noteIds, o.noteIds).toFixed(2)) });
    }
  }
  return out;
}
