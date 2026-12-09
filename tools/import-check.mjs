#!/usr/bin/env node
/**
 * Ferramenta do proprietário para importar perfumes de um arquivo CSV ou JSON autorizado.
 *   npm run import:check -- caminho/arquivo.csv            → só valida e mostra o relatório
 *   npm run import:check -- caminho/arquivo.csv --aplicar  → copia para data/source/imports/ e reconstrói o catálogo
 * Colunas: ver docs/DATA.md ("Importação autorizada"). Obrigatórias: name, brand, license, url, verified_at.
 */
import { readFileSync, copyFileSync, existsSync } from 'node:fs';
import { join, dirname, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createFeatureModel } from '../js/engine/features.js';
import { concentrationFromLabel } from '../js/utils/concentration.js';
import { APPROVED_REVIEW } from './lib/curation.mjs';
import { normalize } from '../js/utils/text.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [file, flag] = process.argv.slice(2);
if (!file || !existsSync(file)) { console.error('Informe um arquivo .csv ou .json existente.'); process.exit(2); }
const ext = extname(file).toLowerCase();
if (!['.csv', '.json'].includes(ext)) { console.error('Formato aceito: .csv ou .json'); process.exit(2); }

function parseCsv(text) {
  const rows = []; let row = []; let field = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (c === '"') q = false; else field += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(field); field = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(field); field = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const [h, ...d] = rows;
  return d.map((r) => Object.fromEntries(h.map((k, i) => [k.trim(), (r[i] ?? '').trim()])));
}

const text = readFileSync(file, 'utf8');
const parsed = ext === '.csv' ? parseCsv(text) : JSON.parse(text);
if (!Array.isArray(parsed)) {
  console.error(parsed?.records ? 'Este arquivo é um lote de curadoria (objeto com "records"), não uma importação autorizada. Revise-o com: npm run curation:review -- <arquivo>' : 'O JSON deve ser uma lista de registros.');
  process.exit(2);
}
const rows = parsed;
const model = createFeatureModel(JSON.parse(readFileSync(join(ROOT, 'data/olfactory-taxonomy.json'), 'utf8')));
const list = (v) => (Array.isArray(v) ? v : String(v || '').split(';')).map((x) => String(x).trim()).filter(Boolean);
const errors = []; const warns = []; let ok = 0;
rows.forEach((r, i) => {
  const at = `linha ${i + 2} (${r.name || '?'})`;
  for (const k of ['name', 'brand', 'license', 'url', 'verified_at']) if (!r[k]) errors.push(`${at}: campo obrigatório "${k}" vazio`);
  if (r.url && !/^https:\/\//.test(r.url)) errors.push(`${at}: url deve começar com https://`);
  if (/fragrantica|fimgs\.net/i.test(`${r.url} ${r.provider || ''}`)) errors.push(`${at}: Fragrantica não autorizado como fonte`);
  if (r.verified_at && !/^\d{4}-\d{2}-\d{2}$/.test(r.verified_at)) errors.push(`${at}: verified_at no formato AAAA-MM-DD`);
  if (/pre[cç]o|price/i.test(Object.keys(r).join(' '))) errors.push(`${at}: o projeto não trabalha com preços`);
  if (r.review_status && !APPROVED_REVIEW.has(normalize(r.review_status))) errors.push(`${at}: revisão de direitos "${r.review_status}" — lote de curadoria pendente não é importação autorizada (use npm run curation:review)`);
  if (r.concentration && !concentrationFromLabel(r.concentration)) warns.push(`${at}: concentração "${r.concentration}" sem correspondência; fica sem concentração (não é convertida)`);
  const notes = ['top_notes', 'heart_notes', 'base_notes', 'notes'].flatMap((k) => list(r[k]));
  const unknown = notes.filter((n) => !model.resolveNote(n));
  if (unknown.length) warns.push(`${at}: notas sem correspondência na taxonomia (ficam registradas, sem peso): ${unknown.join(', ')}`);
  if (!notes.length && !r.family && !r.character) warns.push(`${at}: sem dados olfativos; o perfume aparece na busca, mas pouco ajuda nas recomendações`);
  ok++;
});
console.log(`${rows.length} linhas lidas · ${errors.length} erros · ${warns.length} avisos`);
errors.forEach((e) => console.log(`ERRO  ${e}`));
warns.forEach((w) => console.log(`aviso ${w}`));
if (errors.length) process.exit(1);
if (flag === '--aplicar') {
  const dest = join(ROOT, 'data/source/imports', basename(file));
  copyFileSync(file, dest);
  console.log(`Copiado para ${dest}. Reconstruindo…`);
  execFileSync('npm', ['run', 'build:catalog'], { cwd: ROOT, stdio: 'inherit' });
} else console.log('Validação concluída. Rode de novo com --aplicar para importar.');
