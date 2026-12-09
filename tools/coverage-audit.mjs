#!/usr/bin/env node
/**
 * Auditoria objetiva de cobertura (roda em `npm run build:catalog`).
 *
 * Mede duas amostras fixas, definidas antes da medição e nunca editadas para melhorar resultados:
 *  - data/source/coverage-sample-br.json — 100 perfumes populares no Brasil (amostra original);
 *  - data/source/coverage-sample-complementar.json — 200 itens equilibrados por segmento e público.
 *
 * Para cada item mede:
 *  - BASE LOCAL: a busca real do app na base publicada;
 *  - FONTES EXTERNAS: as respostas reais da Scento e da 10ML gravadas por `npm run audit:live`
 *    (data/catalog/coverage-audit-live.json, datado), passadas pela MESMA regra de relevância do app;
 *  - COMBINADO: a busca completa do app (CatalogService), com a base local e as fontes externas
 *    reproduzindo esse retrato — exatamente o que o visitante vê na primeira página.
 * Encontrado = o perfume esperado (marca + nome; concentração, quando exigida) aparece entre os resultados
 * (até 5 na base local e em cada fonte; primeira página no combinado). Ausências NÃO contam como encontradas.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LocalProvider } from '../js/providers/local-provider.js';
import { CatalogService } from '../js/services/catalog-service.js';
import { parseQuery, relevanceScore } from '../js/services/relevance.js';
import { BRAND_SEARCH_ALIASES } from '../js/services/search-index.js';
import { APP_CONFIG } from '../js/config.js';
import { normalize } from '../js/utils/text.js';
import { isTarget, parseTarget } from './audit-match.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const local = new LocalProvider({ loader: async (p) => readJson(`data/${p}`) });
await local.init();

const livePath = join(ROOT, 'data', 'catalog', 'coverage-audit-live.json');
const live = existsSync(livePath) ? JSON.parse(readFileSync(livePath, 'utf8')) : null;
const EXT = live ? live.providers : [];
const extLabel = Object.fromEntries(EXT.map((p) => [p.id, p.label]));

// Fontes externas reproduzindo o retrato gravado (mesma interface dos provedores reais).
const replay = (p) => ({
  id: p.id, label: p.label, enabled: true, isAvailable: () => true,
  async search(q) {
    const r = live.responses[q]?.[p.id];
    if (!r || r.status !== 'ok') throw Object.assign(new Error('sem resposta'), { kind: r?.status || 'error' });
    return { items: r.items.map((it) => ({ ...it, provider: p.id, remote: true })), total: r.items.length, hasMore: false };
  },
});
const service = new CatalogService({ providers: { local, remote: EXT.map(replay), links: [] }, config: APP_CONFIG });

const relevant = (q) => { const parsed = parseQuery(q); return (it) => relevanceScore(parsed, it, BRAND_SEARCH_ALIASES[normalize(it.brand)] || []) > 0; };
const recordInfo = (r) => r && ({
  notes: ['top', 'heart', 'base', 'flat'].some((t) => (r.notes?.[t] || []).length),
  pyramid: ['top', 'heart', 'base'].every((t) => (r.notes?.[t] || []).length),
  family: Boolean(r.family), concentration: r.concentration || null, image: Boolean(r.image),
});

async function measure(item) {
  const [query, , , , segment, audience] = item;
  const t = parseTarget(item);
  const row = { query, brand: item[1].split('|')[0], name: item[2].split('|')[0], conc: item[3], segment, audience };
  // Base local
  // As linhas do índice têm os apelidos; os resultados da busca, não: o alvo é reconhecido também pelo id.
  const targetIds = new Set(local.rows.filter((r) => isTarget(r, t)).map((r) => r.id));
  const hit = (r) => targetIds.has(r.id) || isTarget(r, t);
  const inCatalogRec = local.rows.find((r) => targetIds.has(r.id));
  const items = (await local.search(query, { offset: 0, limit: 5 })).items;
  const pos = items.findIndex(hit);
  row.local = { inCatalog: Boolean(inCatalogRec), position: pos >= 0 ? pos + 1 : null, top: items[0] ? `${items[0].name} — ${items[0].brand}` : null, shownWhenAbsent: !inCatalogRec && items.length > 0 ? items.length : 0 };
  row.localInfo = inCatalogRec ? recordInfo(await local.getById(inCatalogRec.id)) : null;
  // Fontes externas (retrato datado), com a regra de relevância do app
  row.ext = {};
  for (const p of EXT) {
    const r = live.responses[query]?.[p.id];
    if (!r) { row.ext[p.id] = { status: 'sem-medicao' }; continue; }
    const kept = r.items.filter(relevant(query));
    const rawHit = r.items.find((x) => isTarget(x, t));
    const keptPos = kept.slice(0, 5).findIndex((x) => isTarget(x, t));
    row.ext[p.id] = { status: r.status, raw: r.items.length, kept: kept.length, discarded: r.items.length - kept.length, rawHit: Boolean(rawHit), position: keptPos >= 0 ? keptPos + 1 : null, keptWrong: keptPos < 0 ? kept.length : 0, info: rawHit ? live.details?.[rawHit.id] || null : null };
  }
  // Combinado: a busca do app, como o visitante vê
  if (live) {
    const res = await service.search(query);
    const cpos = res.items.findIndex(hit);
    const via = cpos >= 0 ? (res.items[cpos].remote ? res.items[cpos].provider : 'local') : null;
    row.combined = { position: cpos >= 0 ? cpos + 1 : null, via, shown: res.items.length, remoteQueried: res.remoteQueried };
  }
  row.anywhere = Boolean(inCatalogRec) || Object.values(row.ext).some((e) => e.rawHit);
  return row;
}

const pct = (n, d) => (d ? `${((100 * n) / d).toFixed(1)}%` : '—');
const frac = (n, d) => `${n}/${d} (${pct(n, d)})`;
const foundLocal = (r) => Boolean(r.local.position);
const foundExt = (id) => (r) => Boolean(r.ext[id]?.position);
const foundCombined = (r) => Boolean(r.combined?.position);
const group = (rows, key) => rows.reduce((a, r) => ((a[r[key]] ||= []).push(r), a), {});

function sampleSection(L, title, file, sample, rows) {
  const n = rows.length;
  L.push(`## ${title}`, '', `Amostra: \`${file}\` (versão ${sample.version}), ${n} itens, definida antes da medição. **Meta: 95% encontrados.**`, '');
  const head = ['Métrica', 'Base local', ...EXT.map((p) => p.label), ...(live ? ['Combinado (o que o visitante vê)'] : [])];
  L.push(`| ${head.join(' | ')} |`, `|${head.map((_, i) => (i ? '---:' : '---')).join('|')}|`);
  const cols = (fnLocal, fnExt, fnComb) => [fnLocal(), ...EXT.map((p) => fnExt(p.id)), ...(live ? [fnComb()] : [])];
  L.push(`| Encontrados | ${cols(() => frac(rows.filter(foundLocal).length, n), (id) => frac(rows.filter(foundExt(id)).length, n), () => frac(rows.filter(foundCombined).length, n)).join(' | ')} |`);
  L.push(`| Encontrados em 1º lugar | ${cols(() => frac(rows.filter((r) => r.local.position === 1).length, n), (id) => frac(rows.filter((r) => r.ext[id]?.position === 1).length, n), () => frac(rows.filter((r) => r.combined?.position === 1).length, n)).join(' | ')} |`);
  L.push(`| Existe na fonte | ${cols(() => frac(rows.filter((r) => r.local.inCatalog).length, n), (id) => frac(rows.filter((r) => r.ext[id]?.rawHit).length, n), () => frac(rows.filter((r) => r.anywhere).length, n)).join(' | ')} |`);
  L.push(`| Existe, mas a busca não trouxe | ${cols(() => rows.filter((r) => r.local.inCatalog && !r.local.position).length, (id) => rows.filter((r) => r.ext[id]?.rawHit && !r.ext[id]?.position).length, () => rows.filter((r) => r.anywhere && !r.combined?.position).length).join(' | ')} |`);
  L.push(`| Sem o perfume, mas mostrou outros (irrelevantes) | ${cols(() => rows.filter((r) => r.local.shownWhenAbsent).length, (id) => rows.filter((r) => r.ext[id]?.keptWrong).length, () => rows.filter((r) => !r.combined?.position && r.combined?.shown).length).join(' | ')} |`);
  if (live) L.push(`| Resultados externos descartados pela regra de relevância | — | ${EXT.map((p) => rows.reduce((a, r) => a + (r.ext[p.id]?.discarded || 0), 0)).join(' | ')} | — |`);
  L.push('');
  const realAbsent = rows.filter((r) => !r.anywhere);
  L.push(`Ausências reais (o perfume não existe na base local nem nas respostas das fontes externas): **${realAbsent.length}/${n}**.`, '');
  if (live) {
    const bad = rows.filter((r) => !r.combined?.position && r.combined?.shown);
    L.push(`Buscas em que o visitante veria resultados sem o perfume procurado: ${bad.length ? bad.map((r) => `"${r.query}"`).join(', ') : 'nenhuma'}. (Os resultados mostrados nesses casos contêm todas as palavras distintivas da busca, exatas ou com pequeno erro de digitação — por exemplo outra versão da mesma linha, a mesma fragrância sem concentração conhecida ou outra grafia do nome, como "Kalemat" —; não são substituições só pela marca ou por uma palavra genérica. Grafias diferentes não contam como encontradas.)`, '');
  }
  const seg = (key, label) => {
    const g = group(rows, key);
    L.push(`### Por ${label}`, '', `| ${label[0].toUpperCase() + label.slice(1)} | Base local | ${EXT.map((p) => p.label).join(' | ')}${live ? ' | Combinado' : ''} |`, `|---|---:|${EXT.map(() => '---:').join('|')}${EXT.length ? '|' : ''}${live ? '---:|' : ''}`);
    for (const [k, rs] of Object.entries(g)) L.push(`| ${k} | ${frac(rs.filter(foundLocal).length, rs.length)} | ${EXT.map((p) => frac(rs.filter(foundExt(p.id)).length, rs.length)).join(' | ')}${live ? ` | ${frac(rs.filter(foundCombined).length, rs.length)}` : ''} |`);
    L.push('');
  };
  seg('segment', 'segmento');
  seg('audience', 'público');
  // Completude dos encontrados (registro usado: local quando existe; senão o detalhe externo)
  const comp = rows.map((r) => r.localInfo || Object.values(r.ext).find((e) => e.info)?.info).filter(Boolean);
  if (comp.length) {
    L.push('### Completude dos perfumes encontrados', '', '| Dado | Perfumes |', '|---|---:|');
    L.push(`| Com alguma nota | ${frac(comp.filter((c) => c.notes).length, comp.length)} |`, `| Com pirâmide completa | ${frac(comp.filter((c) => c.pyramid).length, comp.length)} |`, `| Com família olfativa | ${frac(comp.filter((c) => c.family).length, comp.length)} |`, `| Com concentração | ${frac(comp.filter((c) => c.concentration).length, comp.length)} |`, `| Com imagem autorizada | ${frac(comp.filter((c) => c.image).length, comp.length)} |`, '');
  }
  // Por marca (marcas com 2+ itens na amostra)
  const byBrand = Object.entries(group(rows, 'brand')).filter(([, rs]) => rs.length >= 2).sort((a, b) => b[1].length - a[1].length);
  if (byBrand.length) {
    L.push('### Por marca (marcas com 2 ou mais itens)', '', `| Marca | Itens | Base local${live ? ' | Combinado' : ''} |`, `|---|---:|---:|${live ? '---:|' : ''}`);
    for (const [b, rs] of byBrand) L.push(`| ${b} | ${rs.length} | ${rs.filter(foundLocal).length}${live ? ` | ${rs.filter(foundCombined).length}` : ''} |`);
    L.push('');
  }
}

function itemsSection(L, title, rows) {
  L.push(`### Itens — ${title}`, '', `| Busca | Esperado | Segmento | Local | ${EXT.map((p) => p.label).join(' | ')}${live ? ' | Combinado' : ''} |`, `|---|---|---|---:|${EXT.map(() => '---:').join('|')}${EXT.length ? '|' : ''}${live ? '---|' : ''}`);
  const cell = (e) => (!e || e.status === 'sem-medicao' ? '—' : e.status !== 'ok' ? `erro (${e.status})` : e.position ? `${e.position}º` : e.rawHit ? 'existe, não exibido' : 'não');
  for (const r of rows) {
    const comb = r.combined ? (r.combined.position ? `${r.combined.position}º (${r.combined.via === 'local' ? 'local' : extLabel[r.combined.via] || r.combined.via})` : r.combined.shown ? `não (mostrou ${r.combined.shown})` : 'não encontrado') : '';
    L.push(`| ${r.query} | ${r.name} — ${r.brand === '*' ? 'marca não identificada' : r.brand}${r.conc ? ` (${r.conc})` : ''} | ${r.segment} | ${r.local.position ? `${r.local.position}º` : r.local.inCatalog ? 'existe, não exibido' : 'não'} | ${EXT.map((p) => cell(r.ext[p.id])).join(' | ')}${live ? ` | ${comb}` : ''} |`);
  }
  L.push('');
}

const samples = [
  ['Amostra original — 100 perfumes populares no Brasil', 'data/source/coverage-sample-br.json'],
  ['Amostra complementar — 200 itens equilibrados', 'data/source/coverage-sample-complementar.json'],
];
const results = [];
for (const [title, file] of samples) {
  const sample = readJson(file);
  const rows = [];
  for (const item of sample.items) rows.push(await measure(item));
  results.push({ title, file, sample, rows });
}

// Catálogo publicado
const m = readJson('data/perfumes.json');
const shards = m.shards.map((s) => readJson(`data/${s.file}`).records).flat();
const N = shards.length;
const cat = {
  fragrances: N,
  brands: new Set(shards.map((r) => normalize(r.brand))).size,
  withFullPyramid: shards.filter((r) => ['top', 'heart', 'base'].every((t) => (r.notes?.[t] || []).length)).length,
  withAnyNotes: shards.filter((r) => ['top', 'heart', 'base', 'flat'].some((t) => (r.notes?.[t] || []).length)).length,
  withFamily: shards.filter((r) => r.family).length,
  withConcentration: shards.filter((r) => r.concentration).length,
  withImage: shards.filter((r) => r.image).length,
  sufficient: shards.filter((r) => (r.completeness ?? 0) >= 0.6).length, // mesmo limite do algoritmo (olfactory-profile.js)
  recentSince2022: shards.filter((r) => r.year >= 2022).length,
  byProvider: shards.reduce((a, r) => { const k = r.source?.provider?.startsWith('marca:') ? 'catálogo por marca' : (r.source?.provider || r.provenance?.type); a[k] = (a[k] || 0) + 1; return a; }, {}),
  byCategory: shards.reduce((a, r) => { a[r.category] = (a[r.category] || 0) + 1; return a; }, {}),
};

const summarize = ({ rows }) => ({
  total: rows.length,
  local: rows.filter(foundLocal).length,
  ...Object.fromEntries(EXT.map((p) => [p.id, rows.filter(foundExt(p.id)).length])),
  combined: live ? rows.filter(foundCombined).length : null,
  anywhere: rows.filter((r) => r.anywhere).length,
  shownWithoutTarget: live ? rows.filter((r) => !r.combined?.position && r.combined?.shown).length : null,
});
const summary = { date: new Date().toISOString().slice(0, 10), liveSnapshot: live?.date || null, samples: results.map((r) => ({ file: r.file, version: r.sample.version, ...summarize(r) })), catalog: cat };
writeFileSync(join(ROOT, 'data', 'catalog', 'coverage-audit.json'), JSON.stringify({ summary, samples: results.map((r) => ({ file: r.file, rows: r.rows })) }, null, 1));

const L = [];
L.push('# Auditoria de cobertura', '', '> Gerado por `tools/coverage-audit.mjs` (roda em `npm run build:catalog`). Não edite à mão.', '');
L.push('Duas amostras fixas, definidas antes da medição e nunca alteradas para melhorar resultados. Cada busca é medida na **base local**, em cada **fonte externa** (respostas reais, com a mesma regra de relevância do app) e no **combinado** — a busca completa do app, que só consulta as fontes externas quando a base local traz menos de 4 resultados.', '');
L.push(live ? `Fontes externas: retrato de ${live.date} gravado por \`npm run audit:live\` (${EXT.map((p) => p.label).join(' e ')}). As fontes externas são consultadas ao vivo pelo app; o número pode variar conforme elas crescem.` : 'Fontes externas: sem retrato gravado (`npm run audit:live`); apenas a base local foi medida.', '');
L.push('## Resumo', '', `| Amostra | Itens | Base local | ${EXT.map((p) => p.label).join(' | ')}${live ? ' | Combinado | Meta 95%' : ''} |`, `|---|---:|---:|${EXT.map(() => '---:').join('|')}${EXT.length ? '|' : ''}${live ? '---:|---|' : ''}`);
for (const r of results) {
  const s = summarize(r);
  L.push(`| ${r.title} | ${s.total} | ${pct(s.local, s.total)} | ${EXT.map((p) => pct(s[p.id], s.total)).join(' | ')}${live ? ` | ${pct(s.combined, s.total)} | ${s.combined / s.total >= 0.95 ? 'atingida' : '**não atingida**'}` : ''} |`);
}
L.push('');
for (const r of results) sampleSection(L, r.title, r.file, r.sample, r.rows);
const curationLots = existsSync(join(ROOT, 'data/source/curation-status.json')) ? JSON.parse(readFileSync(join(ROOT, 'data/source/curation-status.json'), 'utf8')).lots : [];
if (curationLots.some((l) => l.pending)) {
  L.push('## Curadoria externa pendente', '', 'Buscas das amostras que lotes de curadoria externa cobririam **se** a reutilização for autorizada. Não entram na medição acima: os registros ainda estão fora do catálogo (docs/CATALOG-COVERAGE.md, "Curadoria externa").', '', '| Lote | Amostra | Buscas cobertas se autorizado |', '|---|---|---|');
  for (const l of curationLots) for (const [f, hits] of Object.entries(l.auditSearchesIfAuthorized || {})) L.push(`| ${l.id} | \`${f}\` | ${hits.length}${hits.length ? ` (${hits.join(', ')})` : ''} |`);
  L.push('');
}
L.push('## Catálogo local publicado', '', '| Métrica | Valor |', '|---|---:|');
L.push(`| Fragrâncias | ${N} |`, `| Marcas | ${cat.brands} |`, `| Com pirâmide completa (saída, coração e fundo) | ${frac(cat.withFullPyramid, N)} |`, `| Com alguma nota | ${frac(cat.withAnyNotes, N)} |`, `| Com família olfativa conhecida | ${frac(cat.withFamily, N)} |`, `| Com concentração conhecida | ${frac(cat.withConcentration, N)} |`, `| Com dados olfativos suficientes (completude ≥ 0,6, o limite usado pelo algoritmo) | ${frac(cat.sufficient, N)} |`, `| Com imagem autorizada | ${cat.withImage} |`, `| Com ano ≥ 2022 conhecido (lançamentos recentes) | ${cat.recentSince2022} |`, '');
L.push('| Origem do registro | Perfumes |', '|---|---:|', ...Object.entries(cat.byProvider).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v} |`), '');
L.push('| Categoria | Perfumes |', '|---|---:|', ...Object.entries(cat.byCategory).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v} |`), '');
L.push('## Itens', '');
for (const r of results) itemsSection(L, r.title, r.rows);
writeFileSync(join(ROOT, 'docs', 'COVERAGE-AUDIT.md'), L.join('\n'));
for (const r of results) { const s = summarize(r); console.log(`Auditoria ${r.file}: local ${s.local}/${s.total}${live ? ` · combinado ${s.combined}/${s.total}` : ''} · existe em alguma fonte ${s.anywhere}/${s.total}`); }
