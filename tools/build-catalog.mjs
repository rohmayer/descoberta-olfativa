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
 *   data/source/editorial/*.json   registros editoriais (formato interno simplificado)
 *   data/source/imports/*.json|csv importações autorizadas (ver docs/DATA.md)
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalize, slugify } from '../js/utils/text.js';
import { createFeatureModel } from '../js/engine/features.js';
import { quantize } from '../js/engine/similarity.js';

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
}).sort((a, b) => a.id.localeCompare(b.id));

const untranslated = materials.filter((m) => !taxSrc.materialPt[m.en]).map((m) => m.en);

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
const CONCENTRATIONS = new Set(['eau-de-cologne', 'eau-de-toilette', 'eau-de-parfum', 'parfum', 'extrait', 'elixir']);
const CATEGORY_BY_HOUSE_TYPE = { designer: 'designer', niche: 'nicho', heritage: 'tradicional', arabian: 'arabe', artisan: 'artesanal' };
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
  snapshot: '2026-10-29',
};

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
    category: CATEGORY_BY_HOUSE_TYPE[house.type] || 'outra',
    region: MIDDLE_EAST.has(house.country) ? 'oriente-medio' : null,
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
    price: null,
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
    concentration: CONCENTRATIONS.has(r.concentration) ? r.concentration : null,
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
    price: null,
    popularity: null,
    source: { provider: 'editorial', sourceId: id, url: null, verifiedAt: null, file },
    provenance: { type: 'editorial', status: source.status || 'pending_review' },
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
    concentration: CONCENTRATIONS.has(r.concentration) ? r.concentration : null,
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
    price: r.price_range || null,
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
if (existsSync(imDir)) {
  for (const file of readdirSync(imDir).filter((f) => /\.(json|csv)$/.test(f)).sort()) {
    const text = readFileSync(join(imDir, file), 'utf8');
    const rows = file.endsWith('.csv') ? parseCsv(text) : readJson(join(imDir, file));
    rows.forEach((r) => records.push(fromImport(r, `imports/${file}`)));
    sources.push({ id: `import:${file}`, name: file, records: rows.length });
  }
}

// ---------------------------------------------------- 4. Validação e deduplicação
const errors = [];
const seenIds = new Set();
const seenKeys = new Map();
const duplicates = [];
const final = [];

for (const r of records) {
  if (!r.name || !r.brand) { errors.push(`${r.id}: nome ou marca ausente`); continue; }
  if (r.family && !model.familyById.has(r.family)) { errors.push(`${r.id}: família inválida "${r.family}"`); continue; }
  const key = `${normalize(r.brand)}|${normalize(r.name)}|${r.concentration || ''}`;
  if (seenIds.has(r.id) || seenKeys.has(key)) {
    duplicates.push({ id: r.id, duplicateOf: seenKeys.get(key) || r.id });
    continue;
  }
  seenIds.add(r.id);
  seenKeys.set(key, r.id);

  const f = model.vectorize(r);
  if (!f.blocks.length) { errors.push(`${r.id}: sem dados olfativos utilizáveis`); continue; }
  const ctx = deriveContext(r);
  r.climates = ctx.climates;
  r.occasions = ctx.occasions;
  r.accords = model.topDims(f.vector, 5);
  r.intensity = model.estimateIntensity(r, f.vector);
  r.completeness = model.completeness(r);
  r.vector = quantize(f.vector);
  if (!r.unmatchedNotes.length) delete r.unmatchedNotes;
  for (const k of ['aliases', 'perfumers', 'character', 'seasons', 'times']) if (Array.isArray(r[k]) && !r[k].length) delete r[k];
  for (const k of ['year', 'region', 'audienceSource', 'price', 'subfamily']) if (r[k] == null) delete r[k];
  if (r.dims && !Object.keys(r.dims).length) delete r.dims;
  final.push(r);
}

// Ordem estável: popularidade (quando existe) e depois id — garante builds determinísticos.
final.sort((a, b) => (a.popularity ?? 1e9) - (b.popularity ?? 1e9) || a.id.localeCompare(b.id));

// ------------------------------------------------------- 5. Saída
const previousIndexPath = join(CATALOG, 'index.json');
const previousIds = existsSync(previousIndexPath) ? new Set(readJson(previousIndexPath).rows.map((r) => r[0])) : null;

if (existsSync(CATALOG)) {
  for (const f of readdirSync(CATALOG)) if (/^shard-\d+\.json$/.test(f)) rmSync(join(CATALOG, f));
} else mkdirSync(CATALOG, { recursive: true });

const shards = [];
const INDEX_FIELDS = ['id', 'name', 'brand', 'aliases', 'category', 'audience', 'family', 'shard', 'vector', 'popularity', 'completeness', 'region', 'concentration'];
const indexRows = [];

for (let s = 0; s * SHARD_SIZE < final.length; s++) {
  const chunk = final.slice(s * SHARD_SIZE, (s + 1) * SHARD_SIZE);
  const file = `catalog/shard-${String(s).padStart(3, '0')}.json`;
  writeFileSync(join(OUT, file), JSON.stringify({ schemaVersion: SCHEMA_VERSION, records: chunk }));
  shards.push({ file, count: chunk.length });
  for (const r of chunk) {
    indexRows.push([r.id, r.name, r.brand, (r.aliases || []).join('|'), r.category, r.audience, r.family, s, r.vector, r.popularity, r.completeness, r.region, r.concentration]);
  }
}

const generatedAt = new Date().toISOString();
const catalogVersion = `${SCENTO_SOURCE.snapshot}+${final.length}`;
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
    withPyramid: final.filter((r) => ['top', 'heart', 'base'].some((t) => r.notes[t]?.length)).length,
    withPrice: final.filter((r) => r.price).length,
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
  lowCompleteness: final.filter((r) => r.completeness < 0.5).map((r) => r.id),
};
writeFileSync(join(CATALOG, 'build-report.json'), JSON.stringify(report, null, 1));

console.log(`Catálogo: ${final.length} registros em ${shards.length} shard(s).`);
console.log(`Erros: ${errors.length} · Avisos: ${warnings.length} · Duplicados removidos: ${duplicates.length} · Notas sem correspondência: ${unmatchedNotes.size} · Matérias sem tradução: ${untranslated.length}`);
if (errors.length) { console.error(errors.slice(0, 20).join('\n')); process.exitCode = 1; }
