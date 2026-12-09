#!/usr/bin/env node
/**
 * Converte a planilha de perfumes nacionais do proprietário (CSV) num lote de curadoria privado,
 * no formato lido por `npm run curation:review` (tools/curation-review.mjs).
 *
 *   node tools/csv-to-lot.mjs private/importacao/<arquivo>.csv private/curadoria/<lote>/bruto.json
 *
 * Regras (docs/CURATION-POLICY.md, v1.4.4):
 * - Preço é descartado; volume só ajuda a identificar o produto (nunca cria outro perfume);
 *   disponibilidade não apaga nada; "Inspirado em" só seria usado com evidência (a planilha não traz nenhum).
 * - Estação, intensidade e ocasião da planilha são estimativas: não são publicadas como dado da marca
 *   (o app calcula as suas pela metodologia própria).
 * - A descrição oficial nunca é publicada. Quando a planilha não traz notas estruturadas, ela só é usada
 *   para reconhecer matérias-primas citadas explicitamente que existem na taxonomia: lista sem estágios,
 *   nenhuma pirâmide inventada.
 * - Concentração: o rótulo comercial é preservado; "Perfume" e "Colônia" sem qualificação não viram
 *   concentração. Quando o título do produto no site contradiz a coluna, a concentração fica pendente.
 * A saída contém dados da planilha e precisa ficar em private/ (fora do Git).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createFeatureModel } from '../js/engine/features.js';
import { normalize } from '../js/utils/text.js';
import { concentrationFromLabel } from '../js/utils/concentration.js';
import { splitNotes } from './lib/store-facts.mjs';
import { NON_DISTINGUISHING } from './lib/curation.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [input, output] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!input || !output) { console.error('Uso: node tools/csv-to-lot.mjs <planilha.csv> <saida/bruto.json>'); process.exit(2); }
const rel = relative(ROOT, resolve(output));
if (!rel.startsWith('..')) {
  try { execFileSync('git', ['check-ignore', '-q', rel], { cwd: ROOT }); }
  catch { console.error(`${rel} seria publicado pelo Git. Use private/.`); process.exit(2); }
}

/** CSV com aspas (RFC 4180). */
export function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((x) => x.trim()));
  const decode = (v) => v.replace(/&#(\d+);/g, (m, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCharCode(parseInt(n, 16)));
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), decode((r[i] ?? '').trim())])));
}

const taxonomy = JSON.parse(readFileSync(join(ROOT, 'data/olfactory-taxonomy.json'), 'utf8'));
const model = createFeatureModel(taxonomy);

// Palavras genéricas que, sozinhas, não identificam uma matéria-prima numa descrição comercial.
const GENERIC = new Set(['flor', 'flores', 'floral', 'florais', 'fruta', 'frutas', 'frutal', 'frutais', 'madeira', 'madeiras', 'amadeirado', 'amadeirada',
  'notas', 'nota', 'acorde', 'acordes', 'especiarias', 'especiaria', 'ervas', 'folhas', 'folha', 'resina', 'resinas', 'doce', 'doces', 'verde', 'verdes',
  'fresco', 'fresca', 'citrico', 'citrica', 'citricos', 'ambar', 'ambarado', 'oriental', 'aquatico', 'aquatica', 'marinho', 'mar', 'brisa', 'pele', 'cor', 'ouro', 'rosa claro',
  // Nomes de família, não matérias-primas.
  'fougere', 'chypre', 'chipre', 'gourmand', 'aromatico', 'aromatica', 'floriental', 'almiscarado', 'atalcado']);
const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'com', 'em', 'a', 'o', 'as', 'os', 'um', 'uma', 'que', 'para', 'por', 'na', 'no', 'nas', 'nos', 'ao', 'se', 'sua', 'seu']);

/** Matérias-primas citadas explicitamente num texto (maior expressão primeiro, sem sobreposição). */
export function materialsInText(text) {
  const words = normalize(text).split(/\s+/).filter(Boolean);
  const used = new Array(words.length).fill(false);
  const found = [];
  for (let n = 4; n >= 1; n--) {
    for (let i = 0; i + n <= words.length; i++) {
      if (used.slice(i, i + n).some(Boolean)) continue;
      const phrase = words.slice(i, i + n).join(' ');
      if (STOP.has(words[i]) || STOP.has(words[i + n - 1]) || GENERIC.has(phrase) || phrase.length < 3) continue;
      // "cor-de-rosa" / "tons de rosa" não são a flor.
      if (phrase === 'rosa' && (words[i - 1] === 'de' && ['cor', 'tons', 'tom'].includes(words[i - 2]))) continue;
      const id = model.resolveNote(phrase);
      if (!id) continue;
      for (let k = i; k < i + n; k++) used[k] = true;
      if (!found.some((f) => f.id === id)) found.push({ id, phrase, pos: i });
    }
  }
  return found.sort((a, b) => a.pos - b.pos);
}

// Rótulos explícitos de etapa numa descrição ("Notas de saída:", "Topo:", "Corpo:", "Fundo:").
const STAGE_LABEL = /(?:notas?\s+(?:de\s+)?)?(topo|sa[ií]da|cabe[cç]a|corpo|cora[cç][aã]o|fundo)\s*:/gi;
const STAGE_OF = (w) => (/^(topo|sa|cabe)/i.test(w) ? 'top' : /^(corpo|cora)/i.test(w) ? 'heart' : 'base');

/** Pirâmide declarada explicitamente na descrição: só matérias reconhecidas em cada etapa rotulada. */
export function stagesInText(text) {
  const marks = [...text.matchAll(STAGE_LABEL)];
  if (marks.length < 2) return null;
  const out = { top: [], heart: [], base: [] };
  marks.forEach((m, k) => {
    const end = k + 1 < marks.length ? marks[k + 1].index : text.length;
    const chunk = text.slice(m.index + m[0].length, end).split(/\s\|\s|\.\s|caminho olfativo/i)[0];
    out[STAGE_OF(m[1])].push(...materialsInText(chunk).map((x) => x.phrase));
  });
  return ['top', 'heart', 'base'].filter((t) => out[t].length).length >= 2 ? out : null;
}

const AUDIENCE = { feminino: 'feminino', masculino: 'masculino', unissex: 'unissex' };
const NATIONAL = new Set(['natura', 'o boticario', 'eudora', 'jequiti']);
const CONC_IN_TITLE = [
  [/\bdeo[- ]?parfum\b/, 'deo-parfum'], [/\b(desodorante|deo)[- ]?col[oô]nia\b/, 'deo-colonia'], [/\beau de parfum\b/, 'eau-de-parfum'],
  [/\beau de toilette\b/, 'eau-de-toilette'], [/\b(eau de cologne|agua de colonia)\b/, 'eau-de-cologne'], [/\bextrait\b/, 'extrait'],
];

const rows = parseCsv(readFileSync(input, 'utf8'));
const rawNoteSet = (x) => new Set(['Notas de topo', 'Notas de coração', 'Notas de fundo'].flatMap((k) => String(x[k] || '').split(/\s*(?:,|;|\se\s)\s*/)).map(normalize).filter(Boolean));
function sameRawNotes(a, b) {
  const A = rawNoteSet(a); const B = rawNoteSet(b);
  if (A.size < 4 || B.size < 4) return false;
  return [...A].filter((x) => B.has(x)).length / Math.min(A.size, B.size) >= 0.8;
}
const sameName = new Map();
for (const r of rows) { const k = `${normalize(r.Marca)}|${normalize(r.Perfume)}`; sameName.set(k, (sameName.get(k) || 0) + 1); }

const stats = { rows: rows.length, fromDescription: 0, concentrationConflicts: [], renamed: [] };
const records = rows.map((r, i) => {
  const brand = r.Marca;
  // "Miniatura" é tamanho de frasco, não outro perfume: o nome fica sem a palavra (volume só identifica).
  const miniature = /\bminiatura\b/i.test(r.Perfume);
  // Volume e concentração escritos no nome ("Eudora Eau De Parfum 75ml") saem do nome.
  let name = r.Perfume.replace(/\bminiatura\b/gi, ' ').replace(/\b\d+\s*ml\b/gi, ' ').replace(/\s+/g, ' ').trim();
  if (/\d+\s*ml\b/i.test(r.Perfume)) name = name.replace(/\s+(?:eau de (?:parfum|toilette|cologne)|deo parfum|desodorante col[oô]nia)$/i, '').trim();
  const audience = AUDIENCE[normalize(r['Gênero'])] || null;
  // Mesmo nome na mesma marca com público diferente (Biografia Feminino × Masculino): versões distintas.
  const baseName = (x) => normalize(x.Perfume.replace(/\bminiatura\b/gi, ' '));
  const twins = rows.filter((x) => normalize(x.Marca) === normalize(brand) && baseName(x) === baseName(r));
  // Só são versões distintas se as notas também diferem. Mesmas notas com público diferente = o mesmo perfume
  // com público contraditório na planilha (ex.: Essencial Oud "Feminino" × miniatura "Masculino"): não separa.
  const otherGender = twins.filter((x) => normalize(x['Gênero']) !== normalize(r['Gênero']));
  const genderSplit = otherGender.length > 0 && otherGender.some((x) => !sameRawNotes(x, r));
  if (twins.length > 1 && genderSplit && audience && !normalize(name).includes(audience)) {
    name = `${name} ${audience === 'feminino' ? 'Feminino' : audience === 'masculino' ? 'Masculino' : 'Unissex'}`;
    stats.renamed.push(`${brand} ${r.Perfume} → ${name}`);
  }
  const label = r['Concentração'];
  const concentration = concentrationFromLabel(label);
  const title = normalize(r['Nome no site']);
  const titleConc = CONC_IN_TITLE.find(([re]) => re.test(title))?.[1] || null;
  const conflicts = [];
  if (concentration && titleConc && titleConc !== concentration) {
    conflicts.push({ field: 'concentration', note: `a planilha informa "${label}", mas o nome do produto no site indica ${titleConc}` });
    stats.concentrationConflicts.push(`${brand} ${name}: "${label}" × título "${r['Nome no site']}"`);
  }
  // Limpeza da planilha: texto da página colado depois das notas ("… Vanilla. Ação; Resultado …"),
  // asteriscos de nota de rodapé e o "Â" perdido em "mbar".
  const clean = (t) => String(t || '').replace(/\.\s*(?:a[cç][aã]o|resultado)\b[\s\S]*$/i, '').replace(/\*/g, '').replace(/(?<!\p{L})mbar\b/gu, 'Âmbar');
  const stage = (k) => splitNotes(clean(r[k])).filter((x) => !/^\d+$/.test(x)).join(';');
  const hasStages = Boolean(r['Notas de topo'] || r['Notas de coração'] || r['Notas de fundo']);
  let flat = '';
  let fromText = null;
  const fieldExtras = {};
  if (!hasStages && r['Descrição olfativa oficial']) {
    const desc = r['Descrição olfativa oficial'];
    fromText = stagesInText(desc);
    if (fromText) {
      stats.fromDescription++; stats.pyramidFromDescription = (stats.pyramidFromDescription || 0) + 1;
      fieldExtras.notes = { derivedFrom: 'descricao-oficial', evidence: 'etapas rotuladas explicitamente na descrição oficial (texto não publicado); só matérias reconhecidas na taxonomia' };
    } else {
      const mats = materialsInText(desc);
      if (mats.length) {
        flat = mats.map((m) => m.phrase).join(';');
        stats.fromDescription++;
        fieldExtras.notes = { derivedFrom: 'descricao-oficial', evidence: 'matérias-primas citadas explicitamente na descrição oficial (texto não publicado); sem estágios, sem pirâmide' };
      }
    }
  }
  const familyLabel = r['Família olfativa'] || null;
  return {
    name,
    brand,
    category: NATIONAL.has(normalize(brand)) ? 'nacional' : null,
    provider: 'planilha-do-proprietario',
    url: r['Fonte (site oficial)'],
    verified_at: null,
    license: null,
    provenance: 'planilha-do-proprietario',
    provenance_note: 'Planilha de perfumes nacionais enviada pelo proprietário, compilada a partir dos sites oficiais.',
    review_status: 'revisao-por-campo',
    verification_status: 'parcial',
    verification_method: 'planilha-do-proprietario-fonte-oficial',
    verification_note: 'Planilha do proprietário compilada a partir da página oficial citada; a página não foi conferida nesta revisão (acesso bloqueado ou domínio não liberado). Preço, textos de venda e estimativas da planilha não foram usados.',
    source_title: `Página do produto — ${brand} (via planilha do proprietário)`,
    concentration: label || null,
    family_source_label: familyLabel,
    subfamily_source_label: familyLabel ? r['Subfamília'] || null : null,
    top_notes: fromText ? fromText.top.join(';') : stage('Notas de topo'),
    heart_notes: fromText ? fromText.heart.join(';') : stage('Notas de coração'),
    base_notes: fromText ? fromText.base.join(';') : stage('Notas de fundo'),
    notes: flat,
    audience,
    conflicts,
    field_extras: fieldExtras,
    _row: i + 2,
    _miniature: miniature,
    _volume: r['Volume (ml)'] || null,
    _available: r['Disponível no site'] || null,
  };
});

// Mesmo perfume em outro volume (miniatura × frasco grande): mesma marca, nome, concentração e público,
// com notas iguais ou ausentes num dos dois. Fica só um registro; o outro é contado como já existente.
const excluded = [];
// Kits com vários perfumes ("Trio de Colônias…") não são um perfume único: rejeitados.
for (let i = records.length - 1; i >= 0; i--) {
  if (/^(?:trio|kit|duo|conjunto)\b/i.test(records[i].name)) {
    excluded.push({ row: records[i]._row, brand: records[i].brand, name: records[i].name, reason: 'rejeitado-kit-com-varios-produtos' });
    records.splice(i, 1);
  } else if (/\bpara cabelos?\b/i.test(records[i].name)) {
    // Perfume capilar: outro tipo de produto (aplicação no cabelo), não uma fragrância para a pele comparável.
    excluded.push({ row: records[i]._row, brand: records[i].brand, name: records[i].name, reason: 'rejeitado-perfume-capilar' });
    records.splice(i, 1);
  }
}
const noteSet = (x) => new Set([x.top_notes, x.heart_notes, x.base_notes, x.notes].join(';').split(';').map(normalize).filter(Boolean));
const overlap = (A, B) => (!A.size || !B.size ? 0 : [...A].filter((x) => B.has(x)).length / Math.min(A.size, B.size));
const keep = [];
for (const rec of records) {
  // Nome sem palavras que não distinguem perfumes ("Edição Limitada", "2 unidades", "Woman"); concentração e
  // público iguais ou não informados num dos dois.
  // "com Lata" é embalagem de presente (o mesmo perfume); "Maculino" é erro de digitação de "Masculino" na planilha.
  const core = (x) => normalize(x.name).replace(/\bcom lata\b/g, ' ').replace(/\bmaculino\b/g, 'masculino').split(' ')
    .filter((w) => w && !NON_DISTINGUISHING.has(w) && !/^\d+$/.test(w)).join(' ');
  const compat = (a, b) => !a || !b || a === b;
  const twin = keep.find((k) => normalize(k.brand) === normalize(rec.brand) && core(k) === core(rec)
    && compat(concentrationFromLabel(k.concentration), concentrationFromLabel(rec.concentration))
    && (compat(k.audience, rec.audience) || (noteSet(k).size >= 4 && overlap(noteSet(k), noteSet(rec)) >= 0.8)));
  if (twin && twin.audience && rec.audience && twin.audience !== rec.audience) {
    // Mesmo perfume (mesmas notas) com públicos diferentes na planilha: o público fica pendente.
    twin.conflicts.push({ field: 'audience', note: `a planilha informa públicos diferentes (${twin.audience} e ${rec.audience}) para o mesmo perfume, com as mesmas notas` });
  }
  if (twin) {
    const a = noteSet(twin); const b = noteSet(rec);
    const inter = [...a].filter((x) => b.has(x)).length;
    const same = !a.size || !b.size || inter / Math.min(a.size, b.size) >= 0.8;
    if (same) {
      const reason = /\bcom lata\b/i.test(rec.name) ? 'mesmo-perfume-embalagem-presente' : /unidade|kit/i.test(rec.name) ? 'kit-do-mesmo-perfume' : /edi[cç][aã]o/i.test(rec.name) ? 'edicao-limitada-do-mesmo-perfume' : normalize(rec.name) === normalize(twin.name) ? 'mesmo-perfume-outro-volume' : 'mesmo-perfume-outro-nome';
      excluded.push({ row: rec._row, brand: rec.brand, name: rec.name, reason, keptRow: twin._row });
      if (reason === 'mesmo-perfume-outro-nome') twin.aliases = [...new Set([...(twin.aliases ? String(twin.aliases).split(';') : []), rec.name])].join(';');
      // As notas mais completas ficam no registro mantido.
      if (!a.size && b.size) for (const f of ['top_notes', 'heart_notes', 'base_notes', 'notes', 'family_source_label', 'subfamily_source_label', 'field_extras']) twin[f] = rec[f];
      continue;
    }
    // Notas diferentes: outra versão (reformulação, flanker). Fica separada se o nome distingue;
    // nomes idênticos com notas diferentes são um conflito e ficam fora até revisão.
    if (normalize(rec.name) === normalize(twin.name)) {
      excluded.push({ row: rec._row, brand: rec.brand, name: rec.name, reason: 'mesmo-nome-com-notas-diferentes', keptRow: twin._row });
      continue;
    }
  }
  keep.push(rec);
}

// A mesma pirâmide (4+ notas das colunas da planilha) em perfumes de NOMES diferentes da mesma marca é
// provável cópia entre linhas (ex.: Kaiak Extremo × Kaiak Urbe). Sem conferir a página oficial, não dá para
// saber qual linha está certa: as notas de todos os envolvidos ficam pendentes.
const columnNotes = (x) => new Set([x.top_notes, x.heart_notes, x.base_notes].join(';').split(';').map(normalize).filter(Boolean));
const copiedPyramids = [];
for (const a of keep) {
  const A = columnNotes(a);
  if (A.size < 4) continue;
  // Um nome contido no outro ("Lily" × "Splash Lily") é outra versão da mesma fragrância: mesma pirâmide é esperada.
  const words = (x) => normalize(x.name).split(' ').filter((w) => w && !NON_DISTINGUISHING.has(w));
  const nested = (x, y) => { const X = words(x); const Y = new Set(words(y)); return X.every((w) => Y.has(w)); };
  const same = keep.filter((b) => b !== a && normalize(b.brand) === normalize(a.brand) && columnNotes(b).size === A.size
    && [...columnNotes(b)].every((n) => A.has(n)) && !nested(a, b) && !nested(b, a));
  if (!same.length) continue;
  a.conflicts.push({ field: 'notes', note: `mesma pirâmide de ${same.map((b) => `"${b.name}"`).join(', ')} na planilha (possível cópia entre linhas); página oficial não conferida` });
  copiedPyramids.push(`${a.brand} ${a.name} = ${same.map((b) => b.name).join(', ')}`);
}

const lot = {
  title: 'Lote 02 — planilha de perfumes nacionais (grandes marcas)',
  date: new Date().toISOString().slice(0, 10),
  purpose: 'Importação dos perfumes ainda ausentes do catálogo (revisão por campo, v1.4.4).',
  count: keep.length,
  rowsReceived: records.length,
  excluded,
  records: keep,
};
mkdirSync(dirname(resolve(output)), { recursive: true });
writeFileSync(output, `${JSON.stringify(lot, null, 2)}\n`);
console.log(`${records.length} linhas → ${keep.length} registros em ${rel}; fora do lote: ${excluded.length} (${excluded.map((e) => `${e.brand} ${e.name} [${e.reason}]`).join(' | ')})`);
console.log(`notas reconhecidas na descrição oficial (sem notas estruturadas): ${stats.fromDescription} (com etapas rotuladas: ${stats.pyramidFromDescription || 0})`);
console.log(`renomeados por público: ${stats.renamed.join(' | ') || '—'}`);
console.log(`pirâmides repetidas entre nomes diferentes (notas pendentes): ${copiedPyramids.join(' | ') || '—'}`);
console.log(`conflitos de concentração: ${stats.concentrationConflicts.length}`);
for (const c of stats.concentrationConflicts) console.log(`  ${c}`);
