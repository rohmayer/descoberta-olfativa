#!/usr/bin/env node
/**
 * Auditoria objetiva de cobertura: executa a busca real do app (base local) para cada item da amostra fixa
 * data/source/coverage-sample-br.json e grava docs/COVERAGE-AUDIT.md + data/catalog/coverage-audit.json.
 * Encontrado = o perfume esperado (marca + nome; concentração, quando exigida) aparece entre os 5 primeiros.
 * Ausências corretamente tratadas NÃO contam como encontradas.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LocalProvider } from '../js/providers/local-provider.js';
import { normalize } from '../js/utils/text.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const sample = readJson('data/source/coverage-sample-br.json');
const provider = new LocalProvider({ loader: async (p) => readJson(`data/${p}`) });
await provider.init();

const isTarget = (r, brands, names, conc) => brands.includes(normalize(r.brand)) && (names.includes(normalize(r.name)) || (r.aliases || []).some((a) => names.includes(normalize(a)))) && (!conc || r.concentration === conc);
const rows = [];
for (const [query, brand, name, conc, segment, audience] of sample.items) {
  const brands = brand.split('|').map(normalize);
  const names = name.split('|').map(normalize);
  const inCatalog = provider.rows.some((r) => isTarget(r, brands, names, conc));
  const items = (await provider.search(query, { offset: 0, limit: 5 })).items;
  const pos = items.findIndex((r) => isTarget(r, brands, names, conc));
  const top = items[0] ? `${items[0].name} — ${items[0].brand}` : '—';
  rows.push({ query, brand: brand.split('|')[0], name: name.split('|')[0], conc, segment, audience, inCatalog, position: pos >= 0 ? pos + 1 : null, top, topIsTarget: pos === 0, irrelevantTop: !inCatalog && items.length > 0 });
}

const pct = (n, d) => (d ? `${((100 * n) / d).toFixed(1)}%` : '—');
const total = rows.length;
const found = rows.filter((r) => r.position).length;
const at1 = rows.filter((r) => r.position === 1).length;
const absent = rows.filter((r) => !r.inCatalog).length;
const inButNotFound = rows.filter((r) => r.inCatalog && !r.position).length;
const irrelevant = rows.filter((r) => r.irrelevantTop).length;
const bySeg = {};
for (const r of rows) { const s = (bySeg[r.segment] ||= { total: 0, found: 0 }); s.total++; if (r.position) s.found++; }
const byAud = {};
for (const r of rows) { const s = (byAud[r.audience] ||= { total: 0, found: 0 }); s.total++; if (r.position) s.found++; }

const m = readJson('data/perfumes.json');
const shards = m.shards.map((s) => readJson(`data/${s.file}`).records).flat();
const brandsCount = new Set(shards.map((r) => normalize(r.brand))).size;
const withPyramid = shards.filter((r) => ['top', 'heart', 'base'].every((t) => (r.notes?.[t] || []).length)).length;
const withNotes = shards.filter((r) => ['top', 'heart', 'base', 'flat'].some((t) => (r.notes?.[t] || []).length)).length;
const byProv = shards.reduce((a, r) => { const k = r.source?.provider?.startsWith('marca:') ? 'catálogo por marca' : (r.source?.provider || r.provenance?.type); a[k] = (a[k] || 0) + 1; return a; }, {});
const byCat = shards.reduce((a, r) => { a[r.category] = (a[r.category] || 0) + 1; return a; }, {});
const recent = shards.filter((r) => r.year >= 2022).length;

const summary = { date: new Date().toISOString().slice(0, 10), sampleVersion: sample.version, total, found, at1, absent, inButNotFound, irrelevant, bySeg, byAud,
  catalog: { fragrances: shards.length, brands: brandsCount, withFullPyramid: withPyramid, withAnyNotes: withNotes, withImage: shards.filter((r) => r.image).length, byProvider: byProv, byCategory: byCat, recentSince2022: recent } };
writeFileSync(join(ROOT, 'data', 'catalog', 'coverage-audit.json'), JSON.stringify({ summary, rows }, null, 1));

const L = [];
L.push('# Auditoria de cobertura (amostra fixa do mercado brasileiro)', '', '> Gerado por `tools/coverage-audit.mjs` (roda em `npm run build:catalog`). Não edite à mão.', '');
L.push(`Amostra: \`data/source/coverage-sample-br.json\` (versão ${sample.version}), ${total} perfumes populares no Brasil, definida antes da medição. **Meta inicial: 95% encontrados.** A meta não comprova cobertura mundial.`, '');
L.push('## Resultado', '', '| Métrica | Valor |', '|---|---:|');
L.push(`| Encontrados (entre os 5 primeiros) | ${found}/${total} (${pct(found, total)}) |`);
L.push(`| Encontrados em 1º lugar | ${at1}/${total} (${pct(at1, total)}) |`);
L.push(`| Ausentes do catálogo | ${absent}/${total} (${pct(absent, total)}) |`);
L.push(`| No catálogo, mas a busca não trouxe entre os 5 primeiros | ${inButNotFound} |`);
L.push(`| Ausentes com resultados de outros perfumes (possível irrelevância) | ${irrelevant}/${absent} (${pct(irrelevant, absent)}) |`);
L.push(`| Meta de 95% | ${found / total >= 0.95 ? 'atingida' : '**não atingida**'} |`, '');
L.push('### Por segmento', '', '| Segmento | Encontrados |', '|---|---:|', ...Object.entries(bySeg).map(([k, v]) => `| ${k} | ${v.found}/${v.total} (${pct(v.found, v.total)}) |`), '');
L.push('### Por público', '', '| Público | Encontrados |', '|---|---:|', ...Object.entries(byAud).map(([k, v]) => `| ${k} | ${v.found}/${v.total} (${pct(v.found, v.total)}) |`), '');
L.push('## Catálogo', '', '| Métrica | Valor |', '|---|---:|');
L.push(`| Fragrâncias | ${shards.length} |`, `| Marcas | ${brandsCount} |`, `| Com pirâmide completa (saída, coração e fundo) | ${withPyramid} (${pct(withPyramid, shards.length)}) |`, `| Com alguma nota | ${withNotes} (${pct(withNotes, shards.length)}) |`, `| Com imagem autorizada | ${summary.catalog.withImage} |`, `| Com ano ≥ 2022 conhecido (lançamentos recentes) | ${recent} |`, '');
L.push('| Origem do registro | Perfumes |', '|---|---:|', ...Object.entries(byProv).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v} |`), '');
L.push('| Categoria | Perfumes |', '|---|---:|', ...Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v} |`), '');
L.push('## Itens', '', '| Busca | Esperado | Segmento | No catálogo | Posição | 1º resultado |', '|---|---|---|---|---:|---|');
for (const r of rows) L.push(`| ${r.query} | ${r.name} — ${r.brand}${r.conc ? ` (${r.conc})` : ''} | ${r.segment} | ${r.inCatalog ? 'sim' : 'não'} | ${r.position || '—'} | ${r.top} |`);
L.push('');
writeFileSync(join(ROOT, 'docs', 'COVERAGE-AUDIT.md'), L.join('\n'));
console.log(`Auditoria: ${found}/${total} encontrados (${pct(found, total)}); ${absent} ausentes do catálogo.`);
