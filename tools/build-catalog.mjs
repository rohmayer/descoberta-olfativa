#!/usr/bin/env node
/**
 * Build do catálogo local da Descoberta Olfativa.
 *
 * Lê as fontes autorizadas em data/source/, normaliza tudo para o formato interno,
 * valida, deduplica, calcula vetores olfativos e gera:
 *   data/olfactory-taxonomy.json   taxonomia (dimensões, famílias, matérias-primas)
 *   data/perfumes.json             manifesto do catálogo (fontes, licenças, shards)
 *   data/catalog/index.json        índice compacto para busca e pré-seleção de candidatos
 *   data/catalog/shard-NNN.json    registros completos, carregados sob demanda
 *   data/catalog/build-report.json relatório de validação e de alterações
 *
 * Uso: node tools/build-catalog.mjs [--shard-size 500]
 *
 * Fontes suportadas:
 *   data/source/scento/            Scento Perfume Database (CC BY 4.0)
 *   data/source/brands/<região>/*.json catálogo próprio por marca (só verificados/parciais entram)
 *   data/source/editorial/*.json   registros editoriais (formato interno simplificado)
 *   data/source/imports/*.json|csv importações autorizadas (ver docs/DATA.md)
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { normalize, slugify } from '../js/utils/text.js';
import { createFeatureModel } from '../js/engine/features.js';
import { quantize } from '../js/engine/similarity.js';
import { validateBrandFile } from './lib/brand-records.mjs';
import { validateImageEntry, publicImage } from './lib/images.mjs';
import { cleanTitle, fhBrand, nameVariants, brandlessAlias, ACCORD_TO_CHARACTER } from './lib/fragrance-hunter.mjs';
import { identityOf, samePerfume, canonicalEntry, houseKey } from '../js/services/identity.js';
import { CONCENTRATIONS, concentrationFromLabel } from '../js/utils/concentration.js';
import { APPROVED_REVIEW } from './lib/curation.mjs';
import { consolidate } from './lib/performance-consolidation.mjs';
import { normalizePerformance, mergePerformance } from '../js/services/performance.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'data', 'source');
const OUT = join(ROOT, 'data');
const CATALOG = join(OUT, 'catalog');

const args = process.argv.slice(2);
const SHARD_SIZE = Number(args[args.indexOf('--shard-size') + 1]) || 500;
const SCHEMA_VERSION = 1;

// ---------------------------------------------------------------- CSV helper
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const [header, ...data] = rows;
  return data.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const listSplit = (v) => (Array.isArray(v) ? v : String(v || '').split(/\s*[;|]\s*/)).map((x) => String(x).trim()).filter(Boolean);

// ------------------------------------------------------------ 1. Taxonomia
const taxSrc = readJson(join(SRC, 'taxonomy-source.json'));
const scentoMaterials = parseCsv(readFileSync(join(SRC, 'scento', 'materials.csv'), 'utf8'));

const materials = scentoMaterials.map((m) => {
  const famDims = taxSrc.materialFamilies[m.material_family]?.dims || {};
  const dims = taxSrc.materialDimOverrides[m.name] || famDims;
  return {
    id: m.id,
    en: m.name,
    pt: taxSrc.materialPt[m.name] || m.name,
    family: m.material_family,
    origin: m.origin || null,
    aliases: listSplit(m.aliases).filter((a) => a.toLowerCase() !== m.name.toLowerCase()),
    dims,
  };
});
// Matérias-primas citadas por outras fontes e ausentes da Scento (classificação editorial pela família).
for (const x of taxSrc.extraMaterials?.items || []) {
  if (materials.some((m) => m.id === x.id)) continue;
  materials.push({ id: x.id, en: x.en, pt: x.pt, family: x.family, origin: null, aliases: x.aliases || [], dims: taxSrc.materialFamilies[x.family]?.dims || {}, editorial: true });
}
// Sinônimos verificados: o mesmo material com outro nome (ex.: "ozonic notes" = notas marinhas).
for (const [name, syn] of Object.entries(taxSrc.materialSynonyms || {})) {
  if (name.startsWith('_')) continue;
  const m = materials.find((x) => x.id === syn.id);
  if (m && !m.aliases.includes(name)) m.aliases.push(name);
}
materials.sort((a, b) => a.id.localeCompare(b.id));

const untranslated = materials.filter((m) => !m.editorial && !taxSrc.materialPt[m.en]).map((m) => m.en);

const taxonomy = {
  schemaVersion: SCHEMA_VERSION,
  description: 'Taxonomia olfativa da Descoberta Olfativa. Dimensões e pesos são classificações editoriais; matérias-primas derivadas da Scento Perfume Database (CC BY 4.0) com tradução própria.',
  dimensions: taxSrc.dimensions,
  radarAxes: taxSrc.radarAxes,
  families: Object.fromEntries(Object.entries(taxSrc.families).map(([src, f]) => [f.id, { ...f, sourceNames: [src] }])),
  character: taxSrc.characterWords,
  materialFamilies: taxSrc.materialFamilies,
  materials,
};

const model = createFeatureModel(taxonomy);
const familyBySourceName = new Map(Object.entries(taxSrc.families).map(([src, f]) => [src, f.id]));

// ------------------------------------------------------- 2. Normalização
// Concentrações (inclui Deo Parfum e Deo Colônia, preservadas como a marca declara): js/utils/concentration.js
// Posicionamento de mercado (categoria de recomendação) — independente da origem geográfica.
const houseClass = readJson(join(SRC, 'house-classification.json'));
const CATEGORY_BY_HOUSE_TYPE = houseClass.fromScentoType;
function houseCategory(house) {
  const o = houseClass.overrides[house.name];
  if (o) return { category: o.category, source: 'curadoria' };
  return { category: CATEGORY_BY_HOUSE_TYPE[house.type] || 'outra', source: 'scento-house-type' };
}
const MIDDLE_EAST = new Set(['United Arab Emirates', 'Saudi Arabia', 'Oman', 'Kuwait', 'Qatar', 'Bahrain', 'Lebanon', 'India']);
const MASC = /\b(homme|men|man|him|uomo|hombre|masculin|masculino|gentleman|boy|monsieur|male)\b/i;
const FEM = /\b(femme|woman|women|her|donna|mujer|elle|girl|feminin|feminino|she)\b/i;
const AUDIENCE_EXCEPTIONS = new Set(["rose of no man's land"]);

/** Público inferido apenas quando o próprio nome comercial o declara. */
function audienceFromName(name) {
  if (AUDIENCE_EXCEPTIONS.has(name.toLowerCase())) return null;
  const m = MASC.test(name);
  const f = FEM.test(name);
  if (m && !f) return 'masculino';
  if (f && !m) return 'feminino';
  return null;
}

const CLIMATE_BY_SEASON = { summer: 'quente', winter: 'frio', spring: 'ameno', autumn: 'ameno' };
const OCCASIONS_BY_TIME = { day: ['dia-a-dia', 'trabalho'], evening: ['encontros', 'eventos'], night: ['noite', 'festas'] };

function deriveContext(record) {
  const climates = [...new Set((record.seasons || []).map((s) => CLIMATE_BY_SEASON[s]).filter(Boolean))];
  const occasions = [...new Set((record.times || []).flatMap((t) => OCCASIONS_BY_TIME[t] || []))];
  return { climates, occasions };
}

function resolveNotes(names, unmatched) {
  const ids = [];
  for (const n of names) {
    const m = model.resolveNote(n);
    if (m) { if (!ids.includes(m.id)) ids.push(m.id); }
    else unmatched.add(n);
  }
  return ids;
}

const houses = new Map(parseCsv(readFileSync(join(SRC, 'scento', 'houses.csv'), 'utf8')).map((h) => [h.id, h]));
const SCENTO_SOURCE = {
  id: 'scento-db',
  name: 'Scento Perfume Database',
  publisher: 'Scento',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  attribution: 'Scento — https://www.scento.com/perfume-database',
  url: 'https://www.scento.com/perfume-database',
  snapshot: null,
  version: null,
  changes: 'Notas e matérias-primas traduzidas para pt-BR; famílias mapeadas para a taxonomia própria; concentrações normalizadas; '
    + 'vetores olfativos, acordes, intensidade, clima e ocasião derivados pelo algoritmo; público inferido apenas do nome comercial; '
    + 'descrições em inglês não utilizadas; registros deduplicados.',
};
{
  const pkg = readJson(join(SRC, 'scento', 'datapackage.json'));
  SCENTO_SOURCE.version = pkg.version;
  SCENTO_SOURCE.snapshot = String(pkg.version).replace(/\./g, '-');
}

const warnings = [];
const unmatchedNotes = new Set();

function fromScento(p) {
  const house = houses.get(p.house_id) || {};
  const unmatched = new Set();
  const notes = {
    top: resolveNotes(p.top_notes || [], unmatched),
    heart: resolveNotes(p.heart_notes || [], unmatched),
    base: resolveNotes(p.base_notes || [], unmatched),
  };
  if (!notes.top.length && !notes.heart.length && !notes.base.length) notes.flat = resolveNotes(p.notes || [], unmatched);
  unmatched.forEach((n) => unmatchedNotes.add(n));
  const family = familyBySourceName.get(p.family) || null;
  if (p.family && !family) warnings.push(`${p.id}: família desconhecida "${p.family}"`);
  const audience = audienceFromName(p.name);
  return {
    id: `sc-${p.id}`,
    name: p.name,
    brand: p.house,
    aliases: [],
    year: p.year || null,
    perfumers: p.perfumers || [],
    concentration: CONCENTRATIONS.has(p.concentration) ? p.concentration : null,
    category: houseCategory(house).category,
    categorySource: houseCategory(house).source,
    region: MIDDLE_EAST.has(house.country) ? 'oriente-medio' : null, // geografia apenas (não define categoria)
    origin: house.country || null,
    audience,
    audienceSource: audience ? 'nome-comercial' : null,
    family,
    subfamily: familyBySourceName.get(p.secondary_family) || null,
    character: (p.character || []).filter((c) => taxonomy.character[c]),
    notes,
    unmatchedNotes: [...unmatched],
    seasons: p.seasons || [],
    times: p.times_of_day || [],
    popularity: p.popularity_rank || null,
    source: { provider: 'scento-db', sourceId: p.id, url: p.url, verifiedAt: SCENTO_SOURCE.snapshot },
    provenance: { type: 'fonte-licenciada' },
  };
}

function fromEditorial(r, file, source) {
  const id = `ed-${slugify(r.brand)}-${slugify(r.name)}`;
  return {
    id,
    name: r.name,
    brand: r.brand,
    aliases: r.aliases || [],
    year: r.year || null,
    perfumers: r.perfumers || [],
    concentration: concentrationFromLabel(r.concentration),
    category: r.category || 'outra',
    region: r.region || null,
    origin: r.origin || (r.category === 'nacional' ? 'Brazil' : null),
    audience: r.audience || null,
    audienceSource: r.audience ? 'editorial' : null,
    family: r.family || null,
    subfamily: r.subfamily || null,
    character: [],
    dims: r.dims || {},
    notes: { top: [], heart: [], base: [] },
    unmatchedNotes: [],
    seasons: r.seasons || [],
    times: r.times || [],
    popularity: null,
    source: { provider: 'editorial', sourceId: id, url: null, verifiedAt: null, file },
    provenance: { type: 'editorial', status: source.status || 'pending_review' },
  };
}

/** Registro do catálogo próprio por marca (já validado por tools/lib/brand-records.mjs). */
function fromBrand(r, file, meta) {
  const unmatched = new Set();
  const n = r.notes || {};
  const notes = { top: resolveNotes(n.top || [], unmatched), heart: resolveNotes(n.heart || [], unmatched), base: resolveNotes(n.base || [], unmatched) };
  if (n.flat?.length) notes.flat = resolveNotes(n.flat, unmatched);
  const region = file.split('/')[1] || 'br';
  const id = `${region}-${meta.slug}-${slugify(r.name)}${r.concentration ? '-' + slugify(r.concentration) : ''}`;
  const dims = Object.fromEntries((r.accords || []).map((a, i) => [a, Math.max(0.4, 1 - i * 0.15)]));
  const src = r.sources[0];
  return {
    id,
    name: r.name,
    brand: r.brand || meta.brand,
    aliases: r.aliases || [],
    year: r.year || null,
    perfumers: r.perfumers || [],
    concentration: r.concentration || null,
    category: meta.category || 'outra',
    categorySource: meta.category ? 'curadoria' : 'sem-classificacao',
    region: null,
    origin: meta.country || null,
    audience: r.audience || null,
    audienceSource: r.audience ? 'marca' : null,
    inspiredBy: r.inspiredBy || null,
    family: r.family || null,
    subfamily: r.subfamily || null,
    character: r.character || [],
    dims,
    notes,
    unmatchedNotes: [...unmatched],
    seasons: [],
    times: [],
    climatesDeclared: r.climates || [],
    occasionsDeclared: r.occasions || [],
    popularity: null,
    source: { provider: `marca:${meta.slug}`, sourceId: id, url: src.url, verifiedAt: src.checkedAt, sourceType: src.type, file, sources: r.sources },
    provenance: {
      type: 'curadoria-marca', status: r.verification.status, note: r.verification.note || null,
      ...(r.fieldReview ? { fieldReview: r.fieldReview } : {}),
    },
    ...(r.concentrationLabel ? { concentrationLabel: r.concentrationLabel } : {}),
    ...(r.familySourceLabel ? { familySourceLabel: r.familySourceLabel } : {}),
    ...(r.collection ? { collection: r.collection } : {}),
    ...(r.unmatchedNotes?.length ? { sourceNotesWithoutMatch: r.unmatchedNotes } : {}),
    // Desempenho declarado pela marca (informativo; não entra no vetor nem na afinidade).
    ...(r.performance ? { performance: normalizePerformance(r.performance, 'marca') } : {}),
    searchOnly: r.dataLevel === 'identificacao',
  };
}

/** Importação genérica autorizada (JSON array ou CSV) no formato documentado em docs/DATA.md. */
function fromImport(r, file) {
  const unmatched = new Set();
  const id = r.id ? `im-${slugify(r.id)}` : `im-${slugify(r.brand)}-${slugify(r.name)}${r.concentration ? '-' + slugify(r.concentration) : ''}`;
  const notes = {
    top: resolveNotes(listSplit(r.top_notes), unmatched),
    heart: resolveNotes(listSplit(r.heart_notes), unmatched),
    base: resolveNotes(listSplit(r.base_notes), unmatched),
  };
  if (!notes.top.length && !notes.heart.length && !notes.base.length) notes.flat = resolveNotes(listSplit(r.notes), unmatched);
  unmatched.forEach((n) => unmatchedNotes.add(n));
  return {
    id,
    name: r.name,
    brand: r.brand,
    aliases: listSplit(r.aliases),
    year: Number(r.year) || null,
    perfumers: listSplit(r.perfumers),
    concentration: concentrationFromLabel(r.concentration),
    category: r.category || 'outra',
    region: r.region || null,
    origin: r.origin || null,
    audience: r.audience || null,
    audienceSource: r.audience ? 'fonte' : null,
    family: r.family || null,
    subfamily: r.subfamily || null,
    character: listSplit(r.character).filter((c) => taxonomy.character[c]),
    notes,
    unmatchedNotes: [...unmatched],
    seasons: listSplit(r.seasons),
    times: listSplit(r.times),
    popularity: Number(r.popularity) || null,
    source: { provider: r.provider || 'import', sourceId: r.source_id || id, url: r.url || null, license: r.license || null, verifiedAt: r.verified_at || null, file },
    provenance: { type: r.provenance || 'importacao', note: r.provenance_note || 'Importação autorizada.' },
  };
}

// --------------------------------------------------------- 3. Leitura
const records = [];
const sources = [];

const scentoRows = readFileSync(join(SRC, 'scento', 'perfumes.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
scentoRows.forEach((p) => records.push(fromScento(p)));
sources.push({ ...SCENTO_SOURCE, records: scentoRows.length });

// perfumes.csv: mesma base em outro formato. Só entram linhas ausentes do JSONL; divergências são relatadas.
const csvCheck = { file: 'perfumes.csv', present: false, rows: 0, sameIds: 0, added: 0, divergent: [] };
const csvPath = join(SRC, 'scento', 'perfumes.csv');
if (existsSync(csvPath)) {
  csvCheck.present = true;
  const byId = new Map(scentoRows.map((p) => [String(p.id), p]));
  for (const c of parseCsv(readFileSync(csvPath, 'utf8'))) {
    csvCheck.rows++;
    const j = byId.get(c.id);
    const asJson = {
      ...c, year: Number(c.year) || null, popularity_rank: Number(c.popularity_rank) || null,
      perfumers: listSplit(c.perfumers), character: listSplit(c.character), seasons: listSplit(c.seasons), times_of_day: listSplit(c.times_of_day),
      top_notes: listSplit(c.top_notes), heart_notes: listSplit(c.heart_notes), base_notes: listSplit(c.base_notes), notes: listSplit(c.notes),
    };
    if (!j) { records.push(fromScento(asJson)); csvCheck.added++; continue; }
    csvCheck.sameIds++;
    const same = j.name === c.name && j.house === c.house && (j.notes || []).join(';') === asJson.notes.join(';') && (j.family || '') === c.family;
    if (!same) csvCheck.divergent.push(c.id);
  }
}

// Catálogo próprio por marca: data/source/brands/<região>/<marca>.json
const brandsDir = join(SRC, 'brands');
const brandReport = [];
const brandErrors = [];
const brandCtx = {
  dims: new Set(taxonomy.dimensions.map((d) => (typeof d === 'string' ? d : d.id))),
  families: new Set(Object.keys(taxonomy.families)),
  characters: new Set(Object.keys(taxonomy.character)),
  resolveNote: (n) => model.resolveNote(n),
};
if (existsSync(brandsDir)) {
  for (const region of readdirSync(brandsDir).sort()) {
    const dir = join(brandsDir, region);
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
      const rel = `brands/${region}/${file}`;
      const data = readJson(join(dir, file));
      const v = validateBrandFile(data, brandCtx, rel);
      brandErrors.push(...v.errors);
      warnings.push(...v.warnings);
      v.production.forEach((r) => records.push(fromBrand(r, rel, data)));
      brandReport.push({
        file: rel, brand: data.brand, slug: data.slug, region, tier: data.tier || null, category: data.category,
        officialSite: data.officialSite || null, sourcePolicy: data.sourcePolicy,
        production: v.production.length, held: v.held.map((h) => ({ name: h.name, status: h.verification?.status || null, reason: h.heldReason })),
      });
      if (v.production.length) sources.push({ id: `marca:${data.slug}`, name: `Curadoria — ${data.brand}`, license: data.sourcePolicy.classification, records: v.production.length });
    }
  }
}

// Bases abertas licenciadas: Fragrance Hunter — Fragrance Notes Dataset (CC BY 4.0).
// Só acrescenta perfumes que ainda não existem no catálogo (dados já presentes nunca são substituídos).
const openReport = [];
{
  const fhPath = join(SRC, 'open', 'fragrance-hunter', 'fragrance-notes-dataset.json');
  if (existsSync(fhPath)) {
    const fh = readJson(fhPath);
    const rep = { id: 'fragrance-hunter', name: 'Fragrance Hunter — Fragrance Notes Dataset', license: fh.licenseName, snapshot: fh.snapshotGeneratedAt, rows: fh.rows.length, fragrances: 0, added: 0, alreadyInCatalog: 0, excluded: {}, duplicatesInSource: 0, genderSuffixed: 0, newHouses: [] };
    const houseByName = new Map([...houses.values()].map((h) => [normalize(h.name), h]));
    const existing = new Map(); // marca|nome → concentrações já presentes
    for (const r of records) {
      // Variantes dos dois lados: "Dior Homme Intense" (Scento) e "Homme Intense" (Fragrance Hunter) são o mesmo perfume.
      for (const v of nameVariants(r.name, r.brand)) {
        const k = `${normalize(r.brand)}|${v}`;
        if (!existing.has(k)) existing.set(k, new Set());
        existing.get(k).add(r.concentration || '');
      }
    }
    const covered = (brand, name, conc) => nameVariants(name, brand).some((v) => {
      const set = existing.get(`${normalize(brand)}|${v}`);
      return set && (!conc || set.has('') || set.has(conc));
    });
    const candidates = [];
    for (const row of fh.rows.filter((x) => x.canonicalRow)) {
      rep.fragrances++;
      const c = cleanTitle(row.name, row.brand, row.noteListConcentration);
      if (c.excluded || !c.name) { rep.excluded[c.excluded || 'sem-nome'] = (rep.excluded[c.excluded || 'sem-nome'] || 0) + 1; continue; }
      const brand = fhBrand(row.brand);
      if (covered(brand, c.name, c.concentration)) { rep.alreadyInCatalog++; continue; }
      // Título de varejo "… Cologne for Men"/"Perfume for Women" cujo nome-base já existe no catálogo com outra
      // apresentação: mantém o público no nome para não confundir com a fragrância de mesmo nome do outro público.
      if (c.gendered && nameVariants(c.name, brand).some((v) => existing.has(`${normalize(brand)}|${v}`))) { c.name = `${c.name} for ${c.gendered}`; rep.genderSuffixed++; }
      if (covered(brand, c.name, c.concentration)) { rep.alreadyInCatalog++; continue; }
      candidates.push({ row, brand, ...c });
    }
    // Mesmo nome-base com públicos diferentes no varejo (ex.: "Eternity" masculino e feminino): mantém o rótulo para não fundir fragrâncias distintas.
    const byBase = new Map();
    for (const c of candidates) { const k = `${normalize(c.brand)}|${normalize(c.name)}|${c.concentration || ''}`; if (!byBase.has(k)) byBase.set(k, []); byBase.get(k).push(c); }
    for (const group of byBase.values()) {
      const genders = new Set(group.map((g) => g.row.fragranceGender));
      if (group.length > 1 && genders.size > 1) {
        for (const g of group) if (['men', 'women'].includes(g.row.fragranceGender)) { g.name = `${g.name} for ${g.row.fragranceGender === 'men' ? 'Men' : 'Women'}`; rep.genderSuffixed++; }
      }
    }
    const seenFh = new Map();
    for (const c of candidates) {
      const bases = nameVariants(c.name, c.brand).map((v) => `${normalize(c.brand)}|${v}`);
      const conc = c.concentration || '';
      if (bases.some((k) => seenFh.has(k) && (!conc || seenFh.get(k).has('') || seenFh.get(k).has(conc)))) { rep.duplicatesInSource++; continue; }
      bases.forEach((k) => { if (!seenFh.has(k)) seenFh.set(k, new Set()); seenFh.get(k).add(conc); });
      const unmatched = new Set();
      const tier = (t) => resolveNotes((c.row.notes?.[t] || []).map((n) => n.slug), unmatched);
      const notes = { top: tier('top'), heart: tier('heart'), base: tier('base') };
      const unplaced = tier('unplaced');
      if (unplaced.length) notes.flat = unplaced;
      unmatched.forEach((n) => unmatchedNotes.add(n));
      const house = houseByName.get(normalize(c.brand));
      const extra = houseClass.extraHouses[c.brand] || houseClass.extraHouses[c.row.brand];
      const cat = house ? houseCategory(house) : extra ? { category: extra.category, source: 'curadoria' } : { category: 'outra', source: 'sem-classificacao' };
      if (!house && !rep.newHouses.includes(c.brand)) rep.newHouses.push(c.brand);
      const id = `fh-${slugify(c.brand)}-${slugify(c.name)}${c.concentration ? '-' + slugify(c.concentration) : ''}`;
      const official = c.row.sourceType === 'house-official';
      records.push({
        id, name: c.name, brand: c.brand, aliases: [brandlessAlias(c.name, c.brand)].filter(Boolean), year: null, perfumers: [],
        concentration: c.concentration, category: cat.category, categorySource: cat.source,
        region: house && MIDDLE_EAST.has(house.country) ? 'oriente-medio' : null,
        origin: house?.country || extra?.origin || null,
        audience: null, audienceSource: null, family: null, subfamily: null,
        character: [...new Set((c.row.accords || []).map((a) => ACCORD_TO_CHARACTER[a]).filter((x) => taxonomy.character[x]))],
        notes, unmatchedNotes: [...unmatched], seasons: [], times: [], popularity: null,
        source: {
          provider: 'fragrance-hunter', sourceId: c.row.productId, url: c.row.sourceUrl, verifiedAt: fh.snapshotGeneratedAt,
          sourceType: official ? 'site-oficial' : 'varejista', sourceName: c.row.sourceName, originalTitle: c.row.name,
          dataset: 'Fragrance Hunter — Fragrance Notes Dataset', datasetUrl: 'https://fragrancehunter.ai/studies/fragrance-notes-dataset',
          license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', attribution: fh.attribution,
        },
        provenance: {
          type: 'base-aberta', status: 'parcial',
          note: `Notas publicadas por ${c.row.sourceName}${official ? ' (site da marca)' : ' (varejista)'}; ${c.row.noteListConcentration === 'line' ? 'lista escrita para a linha, não para uma concentração; ' : ''}acordes são rótulos editoriais da Fragrance Hunter${c.form === 'oleo' ? '; apresentação em óleo concentrado' : ''}.`,
        },
      });
      rep.added++;
    }
    openReport.push(rep);
    sources.push({ id: 'fragrance-hunter', name: rep.name, license: 'CC BY 4.0', attribution: fh.attribution, url: 'https://fragrancehunter.ai/studies/fragrance-notes-dataset', version: fh.snapshotGeneratedAt, records: rep.added });
  }
}

const edDir = join(SRC, 'editorial');
if (existsSync(edDir)) {
  for (const file of readdirSync(edDir).filter((f) => f.endsWith('.json')).sort()) {
    const data = readJson(join(edDir, file));
    if (data.enabled === false) continue;
    data.records.forEach((r) => records.push(fromEditorial(r, `editorial/${file}`, data.source)));
    sources.push({ id: `editorial:${file}`, name: data.source.name, license: data.source.license, status: data.source.status, records: data.records.length });
  }
}

const imDir = join(SRC, 'imports');
const importErrors = [];
if (existsSync(imDir)) {
  for (const file of readdirSync(imDir).filter((f) => /\.(json|csv)$/.test(f)).sort()) {
    const text = readFileSync(join(imDir, file), 'utf8');
    const rows = file.endsWith('.csv') ? parseCsv(text) : readJson(join(imDir, file));
    // Trava: importação sem licença/autorização informada, ou com revisão de direitos pendente, não entra
    // (lotes de curadoria externa ficam em private/ e passam por npm run curation:review).
    let accepted = 0;
    rows.forEach((r, i) => {
      if (!r.license) { importErrors.push(`imports/${file} linha ${i + 1} (${r.name || '?'}): sem licença/autorização de uso ("license"); registro recusado`); return; }
      if (r.review_status && !APPROVED_REVIEW.has(normalize(r.review_status))) { importErrors.push(`imports/${file} linha ${i + 1} (${r.name || '?'}): revisão de direitos "${r.review_status}"; registro recusado`); return; }
      records.push(fromImport(r, `imports/${file}`));
      accepted++;
    });
    sources.push({ id: `import:${file}`, name: file, records: accepted });
  }
}

// Enriquecimento pelo Wikidata (CC0): só preenche ano e perfumista ausentes, e só quando o nome
// corresponde a um único perfume da marca no catálogo (evita dar o ano do original a outra concentração).
const wikidataReport = { matched: 0, year: 0, perfumers: 0, ambiguous: 0 };
{
  const wdPath = join(SRC, 'open', 'wikidata', 'perfumes.json');
  if (existsSync(wdPath)) {
    const wd = readJson(wdPath);
    const byKey = new Map();
    for (const r of records) {
      const k = `${normalize(r.brand)}|${normalize(r.name)}`;
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k).push(r);
    }
    for (const it of wd.items) {
      const hits = it.brands.flatMap((b) => [`${normalize(b)}|${normalize(it.label)}`, `${normalize(b)}|${normalize(it.label.replace(new RegExp(`^${b}\\s+`, 'i'), ''))}`])
        .flatMap((k) => byKey.get(k) || []);
      const uniq = [...new Set(hits)];
      if (!uniq.length) continue;
      if (uniq.length > 1) { wikidataReport.ambiguous++; continue; }
      const r = uniq[0];
      wikidataReport.matched++;
      r.fieldSources = r.fieldSources || {};
      if (!r.year && it.years.length === 1) { r.year = Number(it.years[0]); r.fieldSources.year = `wikidata:${it.qid}`; wikidataReport.year++; }
      if (!(r.perfumers || []).length && it.perfumers.length) { r.perfumers = it.perfumers; r.fieldSources.perfumers = `wikidata:${it.qid}`; wikidataReport.perfumers++; }
      if (!Object.keys(r.fieldSources).length) delete r.fieldSources;
    }
    sources.push({ id: 'wikidata', name: 'Wikidata', license: 'CC0 1.0', url: 'https://www.wikidata.org', version: wd.retrievedAt, records: wikidataReport.year + wikidataReport.perfumers, note: 'Enriquecimento de campos (ano, perfumista)' });
    // v1.4.3: perfumes do Wikidata (CC0) ausentes do catálogo entram como registros SÓ DE IDENTIFICAÇÃO
    // (nome, marca, ano, perfumista): aparecem na busca, sem notas inventadas, fora das recomendações.
    // Conservador contra duplicatas: qualquer nome parecido (≥ 60% das palavras) na mesma casa barra a entrada.
    const BRAND_ALIASES = {
      'christian dior': 'Dior', 'parfums caron': 'Caron', 'parfums christian dior': 'Dior', 'ysl beauty': 'Yves Saint Laurent',
      'dolce and gabbana': 'Dolce&Gabbana', 'editions de parfums frederic malle': 'Frédéric Malle', 'nicolai paris': 'Nicolaï',
    };
    // Fabricantes e grupos que aparecem como "marca" no Wikidata, mas não são a casa do perfume.
    const NOT_A_HOUSE = new Set(['givaudan s a', 'loreal']);
    const toks = (x) => new Set(normalize(x).split(' ').filter((t) => t.length > 1));
    const byHouse = new Map();
    for (const r of records) { const h = houseKey(r.brand); if (!byHouse.has(h)) byHouse.set(h, []); byHouse.get(h).push(r); }
    const seenWd = new Set();
    const wdHouses = new Map([...houses.values()].map((h) => [normalize(h.name), h]));
    for (const it of wd.items) {
      const brands = it.brands.map((b) => BRAND_ALIASES[normalize(b)] || b);
      const known = brands.find((b) => byHouse.has(houseKey(b)));
      const brand = known || brands.find((b) => normalize(b) !== 'coty') || brands[0];
      if (NOT_A_HOUSE.has(normalize(brand))) { wikidataReport.skippedLicensee = (wikidataReport.skippedLicensee || 0) + 1; continue; }
      if (!known && brands.length > 1 && brands.some((b) => normalize(b) === 'coty')) { wikidataReport.skippedLicensee = (wikidataReport.skippedLicensee || 0) + 1; continue; }
      const name = it.label.replace(new RegExp(`^(${brands.concat(it.brands).map((b) => b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\s+`, 'i'), '').trim();
      if (!name || normalize(name) === normalize(brand) || /^Q\d+$/.test(name)) continue;
      // Perfume licenciado com o nome de outra casa do catálogo ("BOSS ALIVE" sob a Coty): fica de fora.
      if (normalize(brand) === 'coty' && [...byHouse.keys()].some((h) => { const w = h.split(' ').at(-1); return w.length > 3 && w !== 'coty' && normalize(name).split(' ').includes(w); })) { wikidataReport.skippedLicensee = (wikidataReport.skippedLicensee || 0) + 1; continue; }
      const T = toks(name);
      const near = (byHouse.get(houseKey(brand)) || []).some((r) => [r.name, ...(r.aliases || [])].some((n) => {
        const R = toks(n); const inter = [...T].filter((x) => R.has(x)).length;
        return inter && inter / Math.min(T.size, R.size) >= 0.6;
      }));
      const key = `${houseKey(brand)}|${normalize(name)}`;
      if (near || seenWd.has(key)) continue;
      seenWd.add(key);
      const house = wdHouses.get(normalize(brand));
      const sameHouse = (byHouse.get(houseKey(brand)) || [])[0];
      const cat = house ? houseCategory(house) : sameHouse ? { category: sameHouse.category, source: sameHouse.categorySource } : { category: 'outra', source: 'sem-classificacao' };
      const rec = {
        id: `wd-${slugify(brand)}-${slugify(name)}`, name, brand, aliases: [], year: it.years.length === 1 ? Number(it.years[0]) : null,
        perfumers: it.perfumers, concentration: null, category: cat.category, categorySource: cat.source,
        region: house && MIDDLE_EAST.has(house.country) ? 'oriente-medio' : null, origin: house?.country || null,
        audience: null, audienceSource: null, family: null, subfamily: null, character: [], dims: {},
        notes: { top: [], heart: [], base: [] }, unmatchedNotes: [], seasons: [], times: [], popularity: null,
        source: { provider: 'wikidata', sourceId: it.qid, url: `https://www.wikidata.org/wiki/${it.qid}`, verifiedAt: wd.retrievedAt, sourceType: 'base-aberta-licenciada', license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' },
        provenance: { type: 'base-aberta', status: 'parcial', note: 'Registro só de identificação do Wikidata (CC0): nome, marca, ano e perfumista. Sem notas publicadas em fonte aberta; não influencia o perfil nem as recomendações.' },
        searchOnly: true,
      };
      records.push(rec);
      (byHouse.get(houseKey(brand)) || byHouse.set(houseKey(brand), []).get(houseKey(brand))).push(rec);
      wikidataReport.identificationRecords = (wikidataReport.identificationRecords || 0) + 1;
    }
    if (wikidataReport.identificationRecords) sources.push({ id: 'wikidata-identificacao', name: 'Wikidata (registros só de identificação)', license: 'CC0 1.0', url: 'https://www.wikidata.org', version: wd.retrievedAt, records: wikidataReport.identificationRecords });
  }
}

// Popularidade no mercado brasileiro (estrutura independente; só ordena candidatos de afinidade próxima).
const popularity = readJson(join(SRC, 'popularity-br.json'));
const popularityByKey = new Map(popularity.entries.map((e) => [`${normalize(e.brand)}|${normalize(e.name)}`, e]));
const popularityUsed = new Set();
// Imagens de frascos: registro próprio, com licença por imagem (a licença dos dados não cobre imagens).
const imageReg = readJson(join(SRC, 'images.json'));
const imageByKey = new Map();
const imageErrors = [];
for (const e of imageReg.entries) {
  const errs = validateImageEntry(e);
  if (!existsSync(join(ROOT, e.src || ''))) errs.push(`arquivo ausente: ${e.src}`);
  if (errs.length) imageErrors.push(...errs.map((x) => `images.json (${e.brand} ${e.name}): ${x}`));
  else imageByKey.set(`${normalize(e.brand)}|${normalize(e.name)}|${e.concentration || ''}`, e);
}
const imageUsed = new Set();
for (const e of popularity.entries) if (!popularity.tiers[e.tier]) throw new Error(`popularity-br.json: nível inválido ${e.tier} (${e.brand} ${e.name})`);

// ---------------------------------------------------- 4. Validação e deduplicação
const errors = [...brandErrors, ...imageErrors, ...importErrors];
const seenIds = new Set();
const seenKeys = new Map();
const seenIdentities = new Map();
const duplicates = [];
const final = [];

for (const r of records) {
  if (!r.name || !r.brand) { errors.push(`${r.id}: nome ou marca ausente`); continue; }
  if (r.family && !model.familyById.has(r.family)) { errors.push(`${r.id}: família inválida "${r.family}"`); continue; }
  const key = `${normalize(r.brand)}|${normalize(r.name)}|${r.concentration || ''}`;
  if (seenIds.has(r.id) || seenKeys.has(key)) {
    duplicates.push({ id: r.id, duplicateOf: seenKeys.get(key) || r.id, reason: 'mesmo nome e concentração' });
    continue;
  }
  // Mesma identidade entre fontes (js/services/identity.js): marca sem sufixos, nome sem a marca e sem a
  // concentração escrita no fim, nomes alternativos verificados. O primeiro registro (fonte prioritária)
  // prevalece; o nome do descartado vira apelido de busca. Flankers e concentrações diferentes não entram.
  const ident = identityOf(r);
  const kept = (seenIdentities.get(ident.key) || []).find((x) => samePerfume(x.record, r));
  if (kept) {
    duplicates.push({ id: r.id, duplicateOf: kept.record.id, reason: 'mesma identidade (identity.js)', name: r.name, keptName: kept.record.name });
    if (normalize(r.name) !== normalize(kept.record.name)) kept.record.aliases = [...new Set([...(kept.record.aliases || []), r.name])];
    continue;
  }
  if (!seenIdentities.has(ident.key)) seenIdentities.set(ident.key, []);
  seenIdentities.get(ident.key).push({ record: r });
  seenIds.add(r.id);
  seenKeys.set(key, r.id);

  const popKey = `${normalize(r.brand)}|${normalize(r.name)}`;
  const pop = popularityByKey.get(popKey);
  if (pop && (!pop.concentration || pop.concentration === r.concentration)) {
    r.popularityBR = { tier: pop.tier, method: popularity.method, reviewStatus: popularity.reviewStatus };
    popularityUsed.add(popKey);
  }
  const imgKey = `${normalize(r.brand)}|${normalize(r.name)}|${r.concentration || ''}`;
  if (imageByKey.has(imgKey)) {
    r.image = publicImage(imageByKey.get(imgKey));
    imageUsed.add(imgKey);
  }

  // Nome canônico verificado (identity.js): o nome da fonte vira apelido de busca. Feito depois das
  // buscas de popularidade e imagem, que usam o nome original como chave.
  const canon = canonicalEntry(r);
  if (canon && canon.name !== r.name) {
    r.aliases = [...new Set([...(r.aliases || []), r.name])];
    r.name = canon.name;
  }
  // Concentração registrada na evidência da entrada canônica (declarada por uma fonte, nunca deduzida).
  if (canon && !r.concentration && canon.concentration) r.concentration = canon.concentration;
  const f = model.vectorize(r);
  // Registro só de identificação (dataLevel "identificacao"): entra na busca, sem vetor olfativo, e não é recomendado.
  if (!f.blocks.length && !r.searchOnly) { errors.push(`${r.id}: sem dados olfativos utilizáveis`); continue; }
  if (!f.blocks.length) r.searchOnly = true;
  const ctx = deriveContext(r);
  // Clima e ocasião declarados pela marca têm prioridade sobre os derivados.
  r.climates = r.climatesDeclared?.length ? r.climatesDeclared : ctx.climates;
  r.occasions = r.occasionsDeclared?.length ? r.occasionsDeclared : ctx.occasions;
  delete r.climatesDeclared;
  delete r.occasionsDeclared;
  r.accords = model.topDims(f.vector, 5);
  r.intensity = model.estimateIntensity(r, f.vector);
  r.completeness = model.completeness(r);
  r.vector = quantize(f.vector);
  if (r.searchOnly) {
    // Sem dados olfativos: nada de acordes, presença, clima ou ocasião estimados (seriam precisão artificial).
    r.accords = []; r.climates = []; r.occasions = []; r.intensity = null; r.completeness = 0;
  } else delete r.searchOnly;
  // Limitações internas do registro (dados e imagem são independentes).
  const n = r.notes || {};
  const lim = [];
  if (r.searchOnly) lim.push('sem-dados-olfativos');
  else if (!['top', 'heart', 'base'].every((t) => (n[t] || []).length)) lim.push('sem-piramide-completa');
  if (!r.family) lim.push('sem-familia');
  if (!r.concentration) lim.push('sem-concentracao');
  if (!r.image) lim.push('sem-imagem');
  if (lim.length) r.limitations = lim;
  if (!r.unmatchedNotes.length) delete r.unmatchedNotes;
  for (const k of ['aliases', 'perfumers', 'character', 'seasons', 'times']) if (Array.isArray(r[k]) && !r[k].length) delete r[k];
  for (const k of ['year', 'region', 'audienceSource', 'subfamily', 'categorySource']) if (r[k] == null) delete r[k];
  if (r.dims && !Object.keys(r.dims).length) delete r.dims;
  final.push(r);
}

// ------------------------------------------------------- Desempenho (v1.4.6, informativo)
// Ordem por campo: declarado pela marca → relatos consolidados (data/source/performance/relatos.json).
// Não entra no vetor, na afinidade nem na seleção. O relato precisa apontar para o MESMO registro
// (marca, nome e concentração conferidos): versões, flankers e contratipos não herdam desempenho.
const perfReport = { entries: 0, applied: 0, longevity: 0, projection: 0, projectionDuration: 0, fromBrand: 0 };
{
  const path = join(SRC, 'performance', 'relatos.json');
  const relatos = existsSync(path) ? readJson(path).entries : [];
  const byId = new Map(final.map((r) => [r.id, r]));
  perfReport.entries = relatos.length;
  for (const e of relatos) {
    const r = byId.get(e.id);
    if (!r) { errors.push(`performance/relatos.json: "${e.id}" não existe no catálogo`); continue; }
    if (r.brand !== e.brand || r.name !== e.name || (r.concentration || null) !== (e.concentration || null)) {
      errors.push(`performance/relatos.json: "${e.id}" não confere (marca, nome ou concentração mudou)`); continue;
    }
    const c = consolidate(e);
    if (c.errors.length) { errors.push(`performance/relatos.json: "${e.id}": ${c.errors.join('; ')}`); continue; }
    const merged = mergePerformance(r.performance, { ...c, source: 'relatos' });
    if (merged) { r.performance = merged; perfReport.applied++; }
  }
  for (const r of final) {
    if (!r.performance) continue;
    r.performance = mergePerformance(r.performance); // formato único: campos + origem por campo
    if (!r.performance) { delete r.performance; continue; }
    for (const k of ['longevity', 'projection', 'projectionDuration']) if (r.performance[k]) perfReport[k]++;
    if (Object.values(r.performance.sources).includes('marca')) perfReport.fromBrand++;
  }
}

for (const e of popularity.entries) {
  const k = `${normalize(e.brand)}|${normalize(e.name)}`;
  if (!popularityUsed.has(k)) errors.push(`popularity-br.json: "${e.brand} — ${e.name}" não existe no catálogo`);
}

for (const k of imageByKey.keys()) if (!imageUsed.has(k)) errors.push(`images.json: imagem "${k}" sem perfume correspondente (marca, nome e concentração exatos)`);

// Ordem estável: popularidade (quando existe) e depois id — garante builds determinísticos.
final.sort((a, b) => (a.popularity ?? 1e9) - (b.popularity ?? 1e9) || a.id.localeCompare(b.id));

// ------------------------------------------------------- 5. Saída
const previousIndexPath = join(CATALOG, 'index.json');
const previousIds = existsSync(previousIndexPath) ? new Set(readJson(previousIndexPath).rows.map((r) => r[0])) : null;

if (existsSync(CATALOG)) {
  for (const f of readdirSync(CATALOG)) if (/^shard-\d+\.json$/.test(f)) rmSync(join(CATALOG, f));
} else mkdirSync(CATALOG, { recursive: true });

const shards = [];
const INDEX_FIELDS = ['id', 'name', 'brand', 'aliases', 'category', 'audience', 'family', 'shard', 'vector', 'popularity', 'completeness', 'region', 'concentration', 'image'];
const indexRows = [];

for (let s = 0; s * SHARD_SIZE < final.length; s++) {
  const chunk = final.slice(s * SHARD_SIZE, (s + 1) * SHARD_SIZE);
  const file = `catalog/shard-${String(s).padStart(3, '0')}.json`;
  writeFileSync(join(OUT, file), JSON.stringify({ schemaVersion: SCHEMA_VERSION, records: chunk }));
  shards.push({ file, count: chunk.length });
  for (const r of chunk) {
    indexRows.push([r.id, r.name, r.brand, (r.aliases || []).join('|'), r.category, r.audience, r.family, s, r.vector, r.popularity, r.completeness, r.region, r.concentration, r.image?.src || null]);
  }
}

const generatedAt = new Date().toISOString();
// Categoria por casa (para resultados remotos e marcas fora da base local).
taxonomy.houseCategories = {};
for (const h of houses.values()) taxonomy.houseCategories[normalize(h.name)] = houseCategory(h).category;
for (const [name, h] of Object.entries(houseClass.extraHouses)) taxonomy.houseCategories[normalize(name)] ||= h.category;
// Versão do catálogo = conteúdo: muda sempre que um registro, o índice ou a taxonomia mudam.
// O app usa esse valor na URL do índice e dos shards, então cada publicação nova busca arquivos novos.
const contentHash = createHash('sha256').update(JSON.stringify(final)).update(JSON.stringify(indexRows)).update(JSON.stringify(taxonomy)).digest('hex').slice(0, 10);
const catalogVersion = `${SCENTO_SOURCE.snapshot}+${final.length}+${contentHash}`;
writeFileSync(join(CATALOG, 'index.json'), JSON.stringify({ schemaVersion: SCHEMA_VERSION, catalogVersion, fields: INDEX_FIELDS, rows: indexRows }));
writeFileSync(join(OUT, 'olfactory-taxonomy.json'), JSON.stringify(taxonomy));

const count = (fn) => final.reduce((m, r) => { const k = fn(r) ?? 'desconhecido'; m[k] = (m[k] || 0) + 1; return m; }, {});
const manifest = {
  schemaVersion: SCHEMA_VERSION,
  catalogVersion,
  generatedAt,
  recordCount: final.length,
  index: 'catalog/index.json',
  taxonomy: 'olfactory-taxonomy.json',
  shards,
  sources,
  stats: {
    byCategory: count((r) => r.category),
    byAudience: count((r) => r.audience),
    withPopularityBR: final.filter((r) => r.popularityBR).length,
    withAuthorizedImage: final.filter((r) => r.image).length,
    withPyramid: final.filter((r) => ['top', 'heart', 'base'].some((t) => r.notes[t]?.length)).length,
  },
};
writeFileSync(join(OUT, 'perfumes.json'), JSON.stringify(manifest, null, 1));

const report = {
  generatedAt,
  recordCount: final.length,
  errors,
  warnings,
  duplicatesRemoved: duplicates,
  unmatchedNotes: [...unmatchedNotes].sort(),
  untranslatedMaterials: untranslated,
  changes: previousIds
    ? { added: final.filter((r) => !previousIds.has(r.id)).map((r) => r.id), removed: [...previousIds].filter((id) => !seenIds.has(id)) }
    : null,
  scentoCsvCheck: csvCheck,
  brands: brandReport,
  openSources: openReport,
  wikidata: wikidataReport,
  performance: perfReport,
  lowCompleteness: final.filter((r) => r.completeness < 0.5).map((r) => r.id),
};
writeFileSync(join(CATALOG, 'build-report.json'), JSON.stringify(report, null, 1));

console.log(`Catálogo: ${final.length} registros em ${shards.length} shard(s).`);
console.log(`Erros: ${errors.length} · Avisos: ${warnings.length} · Duplicados removidos: ${duplicates.length} · Notas sem correspondência: ${unmatchedNotes.size} · Matérias sem tradução: ${untranslated.length}`);
if (errors.length) { console.error(errors.slice(0, 20).join('\n')); process.exitCode = 1; }
