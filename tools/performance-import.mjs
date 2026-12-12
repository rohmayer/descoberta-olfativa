#!/usr/bin/env node
/**
 * Pesquisa de desempenho → base complementar (v1.4.6).
 *
 *   node tools/performance-import.mjs private/desempenho/lote-*.txt   (grava data/source/performance/relatos.json)
 *
 * Cada linha do registro de pesquisa (privado) descreve os relatos encontrados para UM perfume do catálogo:
 *   <id do catálogo>|L:6-8,8-10,12+|P:forte,moderada|D:2-3,1-2|S:https://…,https://…|N:observação curta
 * L = fixação relatada (horas), P = projeção relatada, D = duração da projeção relatada (horas),
 * S = páginas consultadas, N = observação própria (versão, reformulação…). Campos sem relato ficam fora.
 * Só números e níveis consolidados são guardados: nenhum texto das avaliações é copiado.
 * Fontes proibidas (Fragrantica, Parfumo) são recusadas. Linhas "#" são comentários.
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { consolidate } from './lib/performance-consolidation.mjs';

// Desativado na v1.5.0: fixação e projeção foram retiradas da aplicação. Os dados existentes ficam preservados
// nos arquivos internos; nenhuma nova coleta ou atualização é feita sem reativação explícita (--reativar).
if (!process.argv.includes('--reativar')) {
  console.error('Funcionalidade de fixação e projeção desativada (v1.5.0). Nada foi coletado nem gravado.');
  process.exit(2);
}

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_ARG = process.argv.find((a) => a.startsWith('--out='));
const OUT = OUT_ARG ? OUT_ARG.slice(6) : join(ROOT, 'data/source/performance/relatos.json');
const FORBIDDEN = /(^|\.)(fragrantica\.[a-z.]+|parfumo\.(?:com|de|net|fr|it))$/i;

const catalog = new Map();
for (const f of readdirSync(join(ROOT, 'data/catalog')).filter((x) => /^shard-\d+\.json$/.test(x))) {
  for (const r of JSON.parse(readFileSync(join(ROOT, 'data/catalog', f), 'utf8')).records) catalog.set(r.id, r);
}
const base = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { schemaVersion: 1, entries: [] };
const byId = new Map(base.entries.map((e) => [e.id, e]));

const sourceType = (host) => (/reddit\.com$/.test(host) ? 'comunidade'
  : /youtube\.com$|youtu\.be$/.test(host) ? 'video'
    : /basenotes|forum|comunidade/.test(host) ? 'forum'
      : 'review');
const pair = (s) => {
  const t = s.trim();
  if (/^\d+(\.\d+)?\+$/.test(t)) return [Number(t.slice(0, -1)), null];
  const m = /^(\d+(?:\.\d+)?)(?:-(\d+(?:\.\d+)?))?$/.exec(t);
  if (!m) throw new Error(`faixa inválida "${s}"`);
  return [Number(m[1]), Number(m[2] ?? m[1])];
};

let added = 0; const problems = [];
for (const file of process.argv.slice(2).filter((a) => !a.startsWith('--'))) {
  const date = (/(\d{4}-\d{2}-\d{2})/.exec(file) || [])[1] || new Date().toISOString().slice(0, 10);
  for (const [n, raw] of readFileSync(file, 'utf8').split('\n').entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const [id, ...parts] = line.split('|');
    const where = `${file}:${n + 1} ${id}`;
    const rec = catalog.get(id.trim());
    if (!rec) { problems.push(`${where}: id não existe no catálogo`); continue; }
    const f = Object.fromEntries(parts.map((p) => [p.slice(0, 1), p.slice(2).trim()]));
    try {
      const sources = (f.S || '').split(',').map((u) => u.trim()).filter(Boolean).map((url) => {
        const host = new URL(url).hostname.replace(/^www\./, '');
        if (FORBIDDEN.test(host)) throw new Error(`fonte não permitida ${host}`);
        return { url, type: sourceType(host) };
      });
      if (!sources.length) throw new Error('sem fontes');
      const entry = {
        id: rec.id, brand: rec.brand, name: rec.name, concentration: rec.concentration || null,
        longevity: f.L ? f.L.split(',').map(pair) : [],
        projection: f.P ? f.P.split(',').map((x) => x.trim()) : [],
        projectionDuration: f.D ? f.D.split(',').map(pair) : [],
        sources, researchedAt: date,
        verification: f.V === 'conferida' ? 'fontes-conferidas' : 'relatos-de-busca',
        ...(f.N ? { note: f.N.slice(0, 160) } : {}),
      };
      const c = consolidate(entry);
      if (c.errors.length) throw new Error(c.errors.join('; '));
      byId.set(rec.id, entry); added++;
    } catch (err) { problems.push(`${where}: ${err.message}`); }
  }
}
// Resumo consolidado gravado junto (faixa, nível, nº de relatos e consistência interna), recalculado a cada importação.
for (const e of byId.values()) {
  const c = consolidate(e);
  e.consolidated = {
    longevity: c.longevity, projection: c.projection?.level || null, projectionDuration: c.projectionDuration,
    reports: c.reports, consistency: c.consistency,
  };
}
base.entries = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
base.method = 'Relatos públicos independentes (avaliações de especialistas e consumidores, blogs, comunidades, revendedores), consolidados por tools/lib/performance-consolidation.mjs: mediana dos pontos médios da fixação → faixa de apresentação; mediana ordinal da projeção; medianas da duração da projeção. Sem Fragrantica/Parfumo. Só números e níveis; nenhum texto das avaliações.';
writeFileSync(OUT, `${JSON.stringify(base, null, 1)}\n`);
console.log(`Importadas ${added} linhas; base com ${base.entries.length} perfumes.`);
if (problems.length) { console.log(problems.join('\n')); process.exitCode = 1; }
