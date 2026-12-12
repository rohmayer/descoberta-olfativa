#!/usr/bin/env node
/**
 * Desempenho declarado pela marca (fixação e projeção) — v1.4.5.
 *
 *   node tools/collect-performance.mjs            (simulação: só relata)
 *   node tools/collect-performance.mjs --aplicar  (grava "performance" nos registros do arquivo da marca)
 *
 * Lê SOMENTE as páginas oficiais já guardadas por tools/collect-store-facts.mjs em private/coleta/cache
 * (nenhum pedido novo à loja). Cada registro é ligado à página pelo próprio endereço de origem (sources[0].url).
 * Grava o rótulo e as horas exatamente como a marca declara, como estimativa da própria marca, com revisão por
 * campo "fato-verificado" (dado factual reexpresso em estrutura própria; nenhum texto de venda é copiado).
 * O campo é informativo: não entra no algoritmo de afinidade nem na seleção das recomendações.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { htmlToLines, parseDeclaredPerformance } from './lib/store-facts.mjs';
import { normalizePerformance } from '../js/services/performance.js';

// Desativado na v1.5.0: fixação e projeção foram retiradas da aplicação. Os dados existentes ficam preservados
// nos arquivos internos; nenhuma nova coleta ou atualização é feita sem reativação explícita (--reativar).
if (!process.argv.includes('--reativar')) {
  console.error('Funcionalidade de fixação e projeção desativada (v1.5.0). Nada foi coletado nem gravado.');
  process.exit(2);
}

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APPLY = process.argv.includes('--aplicar');
const TODAY = new Date().toISOString().slice(0, 10);

/** Lojas cuja página oficial declara desempenho em formato reconhecido. */
const STORES = [{ slug: 'adel', host: 'www.useadel.com.br', file: 'br/adel-perfumes.json' }];

const report = [];
for (const s of STORES) {
  const path = join(ROOT, 'data/source/brands', s.file);
  const brand = JSON.parse(readFileSync(path, 'utf8'));
  const st = { loja: s.slug, registros: brand.records.length, semPagina: 0, semDesempenho: 0, comFixacao: 0, comProjecao: 0, rotulosDesconhecidos: [] };
  for (const r of brand.records) {
    const url = r.sources?.[0]?.url;
    const file = url && join(ROOT, 'private/coleta/cache', new URL(url).host, `${createHash('sha1').update(url).digest('hex')}.html`);
    if (!file || !existsSync(file)) { st.semPagina++; continue; }
    const declared = parseDeclaredPerformance(htmlToLines(readFileSync(file, 'utf8')));
    const perf = declared && normalizePerformance(declared);
    if (declared?.projection && !perf?.projection) st.rotulosDesconhecidos.push(`${r.name}: projeção "${declared.projection.label}"`);
    if (!perf) { st.semDesempenho++; delete r.performance; continue; }
    // Formato gravado: o declarado pela marca (rótulo + horas) e o nível de projeção normalizado.
    r.performance = {
      ...(perf.longevity ? { longevity: { label: declared.longevity.label, ...(perf.longevity.hoursUpTo ? { hoursUpTo: perf.longevity.hoursUpTo } : {}) } } : {}),
      ...(perf.projection ? { projection: { label: declared.projection.label, level: perf.projection.level } } : {}),
    };
    if (perf.longevity) st.comFixacao++;
    if (perf.projection) st.comProjecao++;
    r.fieldReview = r.fieldReview || {};
    r.fieldReview.performance = {
      status: 'fato-verificado',
      basis: 'desempenho estimado declarado pela própria marca na página do produto (fixação em horas e projeção), reexpresso em estrutura própria',
      source: 0,
      method: 'extracao-automatica-pagina-oficial',
      checkedAt: r.sources[0].checkedAt || TODAY,
      restrictions: brand.sourcePolicy?.restrictions || [],
    };
  }
  report.push(st);
  if (APPLY) writeFileSync(path, `${JSON.stringify(brand, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
console.log(APPLY ? 'Gravado.' : 'Simulação (use --aplicar para gravar).');
