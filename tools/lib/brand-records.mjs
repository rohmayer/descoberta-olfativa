/**
 * Catálogo próprio por marca (data/source/brands/<região>/<marca>.json).
 *
 * Regras (docs/DATA-SOURCES.md e docs/DATA.md):
 *  - Só entram em produção registros com verification.status "verificado" ou "parcial",
 *    com ao menos uma fonte (url https + checkedAt) e algum dado olfativo (notas, família ou acordes).
 *  - "verificado" exige fonte primária da marca (site/catálogo/documentação oficial).
 *  - Registros gerados por IA nunca podem ser marcados como verificados (verification.method "ia" é recusado).
 *  - Ingredientes da composição (INCI) não são notas olfativas.
 *  - Contratipo (inspiredBy) não pode herdar a pirâmide do original sem confirmação da própria marca.
 *  - Tudo que não passa fica fora da produção e aparece como pendente no relatório de cobertura.
 */

import { CONCENTRATIONS } from '../../js/utils/concentration.js';
import { normalizePerformance } from '../../js/services/performance.js';

export const PRODUCTION_STATUSES = new Set(['verificado', 'parcial']);
export const ALL_STATUSES = new Set(['verificado', 'parcial', 'pendente', 'nao-verificado', 'rejeitado']);
export const PRIMARY_SOURCE_TYPES = new Set(['site-oficial', 'catalogo-oficial', 'documentacao-oficial', 'autorizacao-da-marca']);
export const SOURCE_TYPES = new Set([...PRIMARY_SOURCE_TYPES, 'revendedor-autorizado', 'loja-especializada', 'portal-permitido', 'base-aberta-licenciada']);
export const SOURCE_POLICY_CLASSES = new Set([
  'Licença aberta verificada', 'Consulta autorizada', 'Curadoria permitida', 'Curadoria factual permitida', 'Autorização pendente', 'Uso restrito', 'Não verificada',
]);

/** Restrições de uso registradas na política da fonte (sourcePolicy.restrictions); efeito em tools/lib/curation.mjs. */
export const SOURCE_RESTRICTIONS = new Set(['imagens', 'textos', 'coleta-automatizada', 'reproducao-de-material', 'dados-de-produto', 'uso-nao-aprovado']);

/**
 * Revisão por campo (política de curadoria v1.4.3, docs/CURATION-POLICY.md). Cada campo do registro pode ter
 * situação própria: só os APROVADOS são publicados; um campo pendente não leva valor ao catálogo.
 */
export const FIELD_STATUSES = new Set([
  'fato-verificado', 'fato-pendente', 'classificacao-editorial', 'estimativa-algoritmica', 'licenca-aberta-verificada',
  'autorizacao-expressa-verificada', 'direitos-pendentes', 'uso-restrito', 'uso-nao-aprovado',
]);
export const APPROVED_FIELD_STATUSES = new Set(['fato-verificado', 'classificacao-editorial', 'estimativa-algoritmica', 'licenca-aberta-verificada', 'autorizacao-expressa-verificada']);
export const REVIEWABLE_FIELDS = new Set([
  'name', 'brand', 'aliases', 'concentration', 'year', 'perfumers', 'origin', 'collection', 'flankerOf', 'audience', 'notes',
  'family', 'subfamily', 'familySourceLabel', 'inspiredBy', 'image', 'description', 'performance',
]);
/** Valor presente no registro para o campo (para impedir publicar um campo pendente). */
const hasValue = (r, f) => {
  const v = r?.[f];
  if (f === 'notes') return ['top', 'heart', 'base', 'flat'].some((t) => arr(v?.[t]).length);
  return Array.isArray(v) ? v.length > 0 : v != null && v !== '';
};
const AUDIENCES = new Set(['masculino', 'feminino', 'unissex']);
const CLIMATES = new Set(['quente', 'frio', 'ameno']);
const OCCASIONS = new Set(['dia-a-dia', 'trabalho', 'encontros', 'eventos', 'noite', 'festas']);

/** Termos típicos de listas INCI (composição química) que não são notas olfativas. */
const INCI = /^(alcohol( denat\.?)?|aqua|water|parfum|fragrance|linalool|limonene|citronellol|geraniol|citral|eugenol|isoeugenol|coumarin|benzyl (alcohol|benzoate|salicylate|cinnamate)|hexyl cinnamal|amyl cinnamal|alpha-isomethyl ionone|hydroxycitronellal|cinnamal|cinnamyl alcohol|farnesol|anise alcohol|butylphenyl methylpropional|bht|benzophenone-\d|ethylhexyl methoxycinnamate|propylene glycol|dipropylene glycol|tocopherol|ci \d+)$/i;

const isHttps = (u) => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };
const isDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
const arr = (v) => (Array.isArray(v) ? v : []);

/**
 * Valida um arquivo de marca inteiro.
 * @param {object} file conteúdo do JSON
 * @param {{ dims:Set<string>, families:Set<string>, characters:Set<string>, resolveNote:(n:string)=>any }} ctx
 * @returns {{ errors:string[], warnings:string[], production:object[], held:object[] }}
 */
export function validateBrandFile(file, ctx, fileName = '') {
  const errors = [];
  const warnings = [];
  const production = [];
  const held = [];
  const where = (msg) => `${fileName}: ${msg}`;

  if (!file || typeof file !== 'object') return { errors: [where('JSON inválido')], warnings, production, held };
  if (!file.brand || !file.slug) errors.push(where('brand e slug são obrigatórios'));
  if (!SOURCE_POLICY_CLASSES.has(file.sourcePolicy?.classification)) errors.push(where(`sourcePolicy.classification inválida: ${file.sourcePolicy?.classification}`));

  for (const x of arr(file.sourcePolicy?.restrictions)) if (!SOURCE_RESTRICTIONS.has(x)) errors.push(where(`sourcePolicy.restrictions: restrição desconhecida "${x}"`));

  const seen = new Set();
  for (const [i, r] of arr(file.records).entries()) {
    const id = `${file.slug}#${i + 1} ${r?.name || '?'}`;
    const recErrors = [];
    const status = r?.verification?.status;
    if (!r?.name) recErrors.push('nome ausente');
    if (!ALL_STATUSES.has(status)) recErrors.push(`verification.status inválido: ${status}`);
    if (r?.verification?.method === 'ia' && PRODUCTION_STATUSES.has(status)) recErrors.push('registro gerado por IA não pode ser marcado como verificado/parcial');
    const key = `${(r?.name || '').toLowerCase()}|${r?.concentration || ''}`;
    if (seen.has(key)) recErrors.push('duplicado no arquivo (mesmo nome e concentração)');
    seen.add(key);
    if (r?.concentration && !CONCENTRATIONS.has(r.concentration)) recErrors.push(`concentração inválida: ${r.concentration}`);
    if (r?.audience && !AUDIENCES.has(r.audience)) recErrors.push(`público inválido: ${r.audience}`);
    if (r?.audience && r.audienceStatedBy !== 'marca') recErrors.push('público só pode ser informado quando declarado pela marca (audienceStatedBy: "marca")');
    if (r?.family && !ctx.families.has(r.family)) recErrors.push(`família inválida: ${r.family}`);
    if (r?.subfamily && !ctx.families.has(r.subfamily)) recErrors.push(`subfamília inválida: ${r.subfamily}`);
    for (const a of arr(r?.accords)) if (!ctx.dims.has(a)) recErrors.push(`acorde fora da taxonomia: ${a}`);
    for (const c of arr(r?.character)) if (!ctx.characters.has(c)) recErrors.push(`característica fora da taxonomia: ${c}`);
    for (const c of arr(r?.climates)) if (!CLIMATES.has(c)) recErrors.push(`clima inválido: ${c}`);
    for (const o of arr(r?.occasions)) if (!OCCASIONS.has(o)) recErrors.push(`ocasião inválida: ${o}`);

    const notes = r?.notes || {};
    const allNotes = ['top', 'heart', 'base', 'flat'].flatMap((t) => arr(notes[t]));
    // Uma lista INCI tem vários desses termos; um só (ex.: "Coumarin" numa pirâmide) é nota declarada pela marca.
    const inciTerms = allNotes.filter((n) => INCI.test(String(n).trim()));
    for (const n of allNotes) {
      if (inciTerms.length >= 2 && inciTerms.includes(n)) recErrors.push(`"${n}" é ingrediente da composição (INCI), não nota olfativa`);
      else if (!ctx.resolveNote(n)) recErrors.push(`nota sem correspondência na taxonomia: ${n}`);
    }
    if (r?.inspiredBy && allNotes.length && !r?.verification?.contratipoNotesFromBrand) {
      recErrors.push('contratipo com pirâmide: confirme que as notas vêm da própria marca (verification.contratipoNotesFromBrand)');
    }

    const sources = arr(r?.sources);
    const validSources = sources.filter((s) => isHttps(s.url) && isDate(s.checkedAt) && SOURCE_TYPES.has(s.type));
    if (sources.length !== validSources.length) recErrors.push('fonte inválida (exige url https, checkedAt AAAA-MM-DD e type conhecido)');

    // Desempenho (v1.4.5): informativo, só o declarado por fonte; exige revisão aprovada do campo.
    if (r?.performance !== undefined) {
      if (!normalizePerformance(r.performance)) recErrors.push('performance: sem fixação, projeção ou duração reconhecíveis');
      if (!APPROVED_FIELD_STATUSES.has(r?.fieldReview?.performance?.status)) recErrors.push('performance: exige fieldReview.performance aprovado');
    }
    for (const [f, rev] of Object.entries(r?.fieldReview || {})) {
      if (!REVIEWABLE_FIELDS.has(f)) recErrors.push(`fieldReview: campo desconhecido "${f}"`);
      if (!FIELD_STATUSES.has(rev?.status)) recErrors.push(`fieldReview.${f}: situação inválida "${rev?.status}"`);
      else if (!APPROVED_FIELD_STATUSES.has(rev.status) && hasValue(r, f)) recErrors.push(`fieldReview.${f}: campo "${rev.status}" não pode levar valor ao catálogo`);
      if (rev?.status === 'licenca-aberta-verificada' && !rev.license) recErrors.push(`fieldReview.${f}: licença aberta exige o nome da licença`);
      if (rev?.status === 'autorizacao-expressa-verificada' && !rev.evidence) recErrors.push(`fieldReview.${f}: autorização expressa exige evidência`);
    }

    const hasOlfactory = allNotes.length > 0 || Boolean(r?.family) || arr(r?.accords).length > 0;
    // Registro só de identificação (nome, marca, concentração…): aparece na busca, não entra nas recomendações.
    const identificationOnly = r?.dataLevel === 'identificacao';
    if (PRODUCTION_STATUSES.has(status)) {
      if (!validSources.length) recErrors.push('verificado/parcial exige ao menos uma fonte com URL e data');
      if (!hasOlfactory && !identificationOnly) recErrors.push('verificado/parcial exige dados olfativos (notas, família ou acordes) ou dataLevel "identificacao"');
      if (status === 'verificado' && !validSources.some((s) => PRIMARY_SOURCE_TYPES.has(s.type))) recErrors.push('"verificado" exige fonte oficial da marca');
    }

    if (recErrors.length) {
      // Registros de produção com erro são bloqueados; pendentes com erro só geram aviso.
      if (PRODUCTION_STATUSES.has(status)) errors.push(...recErrors.map((e) => where(`${id}: ${e}`)));
      else warnings.push(...recErrors.map((e) => where(`${id}: ${e}`)));
      held.push({ ...r, brand: file.brand, heldReason: recErrors.join('; ') });
      continue;
    }
    if (PRODUCTION_STATUSES.has(status)) production.push({ ...r, brand: r.brand || file.brand });
    else held.push({ ...r, brand: file.brand, heldReason: r?.verification?.note || status });
  }
  return { errors, warnings, production, held };
}
