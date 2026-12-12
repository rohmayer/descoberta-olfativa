#!/usr/bin/env node
/**
 * Medição AO VIVO das fontes externas para a auditoria de cobertura.
 *
 * Executar:  npm run audit:live   (depois: npm run build:catalog, que regenera docs/COVERAGE-AUDIT.md)
 * Opção --somente-detalhes: reaproveita o retrato gravado e só busca o detalhe dos perfumes esperados
 * que ainda não o têm (útil quando a regra de correspondência da auditoria muda).
 *
 * Para cada busca das duas amostras fixas (coverage-sample-br.json e coverage-sample-complementar.json),
 * consulta a Scento Perfume API e a 10ML Fragrance Index exatamente como o app faz (mesma busca, mesmo
 * provedor), em ritmo lento (uma busca por vez, ~1,2 s entre buscas), e grava um retrato datado em
 * data/catalog/coverage-audit-live.json.
 *
 * O retrato guarda SOMENTE o que é preciso para medir: id, nome, marca e concentração de cada resultado,
 * e, para os perfumes esperados encontrados, se o detalhe tem notas, família e concentração. Não copia
 * descrições, pirâmides nem a base das fontes (a redistribuição integral não está autorizada).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ScentoProvider } from '../js/providers/scento-provider.js';
import { TenMlProvider } from '../js/providers/tenml-provider.js';
import { createFeatureModel } from '../js/engine/features.js';
import { APP_CONFIG } from '../js/config.js';
import { isTarget, parseTarget } from './audit-match.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const taxonomy = readJson('data/olfactory-taxonomy.json');
const model = createFeatureModel(taxonomy);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const providers = [
  new ScentoProvider({ ...APP_CONFIG.providers.scento, timeoutMs: 15000 }),
  new TenMlProvider({ ...APP_CONFIG.providers.tenml, timeoutMs: 15000 }),
];
for (const p of providers) p.setContext({ taxonomy, model });

const items = [...readJson('data/source/coverage-sample-br.json').items, ...readJson('data/source/coverage-sample-complementar.json').items];
const OUT = join(ROOT, 'data', 'catalog', 'coverage-audit-live.json');
const detailsOnly = process.argv.includes('--somente-detalhes');
const previous = detailsOnly ? JSON.parse(readFileSync(OUT, 'utf8')) : null;
const responses = previous?.responses || {};
const details = previous?.details || {};
if (detailsOnly) {
  let added = 0;
  for (const item of items) {
    const target = parseTarget(item);
    for (const p of providers) {
      const hit = responses[item[0]]?.[p.id]?.items.find((r) => isTarget(r, target));
      if (!hit || hit.id in details) continue;
      await sleep(800);
      const d = await p.getById(hit.id).catch(() => null);
      details[hit.id] = d ? {
        notes: ['top', 'heart', 'base', 'flat'].some((t) => (d.notes?.[t] || []).length),
        pyramid: ['top', 'heart', 'base'].every((t) => (d.notes?.[t] || []).length),
        family: Boolean(d.family), concentration: d.concentration || null, image: Boolean(d.image),
      } : null;
      added++;
    }
  }
  writeFileSync(OUT, JSON.stringify({ ...previous, details }, null, 0));
  console.log(`Detalhes adicionados: ${added}`);
  process.exit(0);
}
let i = 0;
for (const item of items) {
  const [query] = item;
  if (responses[query]) continue;
  const target = parseTarget(item);
  responses[query] = {};
  for (const p of providers) {
    p.failures = 0; p.pausedUntil = 0; // a auditoria mede cada busca isoladamente
    try {
      const res = await p.search(query);
      const list = res.items.map((r) => ({ id: r.id, name: r.name, brand: r.brand, concentration: r.concentration || null }));
      responses[query][p.id] = { status: 'ok', items: list };
      const hit = list.find((r) => isTarget(r, target));
      if (hit && !details[hit.id]) {
        await sleep(600);
        const d = await p.getById(hit.id).catch(() => null);
        details[hit.id] = d ? {
          notes: ['top', 'heart', 'base', 'flat'].some((t) => (d.notes?.[t] || []).length),
          pyramid: ['top', 'heart', 'base'].every((t) => (d.notes?.[t] || []).length),
          family: Boolean(d.family), concentration: d.concentration || null, image: Boolean(d.image),
        } : null;
      }
    } catch (err) {
      responses[query][p.id] = { status: err?.kind || 'error', items: [] };
    }
  }
  i++;
  if (i % 20 === 0) console.log(`${i}/${items.length}…`);
  await sleep(1200);
}

const out = {
  _comment: 'Retrato datado das respostas reais da Scento Perfume API e da 10ML Fragrance Index para as buscas das amostras fixas. Gerado por tools/coverage-audit-live.mjs; apenas id/nome/marca/concentração dos resultados. Não editar à mão.',
  date: new Date().toISOString().slice(0, 10),
  providers: providers.map((p) => ({ id: p.id, label: p.label })),
  responses, details,
};
writeFileSync(OUT, JSON.stringify(out, null, 0));
const errors = Object.values(responses).flatMap((r) => Object.values(r)).filter((r) => r.status !== 'ok').length;
console.log(`Buscas: ${Object.keys(responses).length} · respostas com erro: ${errors}`);
