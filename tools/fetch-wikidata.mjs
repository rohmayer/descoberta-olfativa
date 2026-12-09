#!/usr/bin/env node
/**
 * Atualiza data/source/open/wikidata/perfumes.json a partir do Wikidata Query Service (dados CC0).
 * Uso: NODE_USE_ENV_PROXY=1 node tools/fetch-wikidata.mjs   (uma única consulta SPARQL; sem coleta em massa)
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const QUERY = `SELECT ?item ?itemLabel ?brandLabel ?makerLabel ?date ?creatorLabel WHERE {
  ?item wdt:P31/wdt:P279* wd:Q131746 .
  OPTIONAL { ?item wdt:P1716 ?brand } OPTIONAL { ?item wdt:P176 ?maker }
  OPTIONAL { ?item wdt:P571|wdt:P577 ?date } OPTIONAL { ?item wdt:P170|wdt:P287 ?creator }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,fr,pt". } }`;
const res = await fetch(`https://query.wikidata.org/sparql?query=${encodeURIComponent(QUERY)}`, {
  headers: { Accept: 'application/sparql-results+json', 'User-Agent': 'DescobertaOlfativaBot/1.0 (https://github.com/rohmayer/descoberta-olfativa)' },
});
if (!res.ok) throw new Error(`Wikidata respondeu ${res.status}`);
const items = new Map();
for (const b of (await res.json()).results.bindings) {
  const qid = b.item.value.split('/').pop();
  const e = items.get(qid) || { qid, label: b.itemLabel?.value, brands: new Set(), years: new Set(), perfumers: new Set() };
  for (const k of ['brandLabel', 'makerLabel']) if (b[k]) e.brands.add(b[k].value);
  if (b.date && /^\d{4}/.test(b.date.value)) e.years.add(b.date.value.slice(0, 4));
  if (b.creatorLabel) e.perfumers.add(b.creatorLabel.value);
  items.set(qid, e);
}
const out = [...items.values()].filter((e) => e.brands.size && e.label && e.label !== e.qid)
  .map((e) => ({ qid: e.qid, label: e.label, brands: [...e.brands].sort(), years: [...e.years].sort(), perfumers: [...e.perfumers].sort() }))
  .sort((a, b) => a.qid.localeCompare(b.qid));
writeFileSync(join(ROOT, 'data/source/open/wikidata/perfumes.json'), JSON.stringify({
  source: 'Wikidata', license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  retrievedAt: new Date().toISOString().slice(0, 10), query: QUERY.replace(/\s+/g, ' '), items: out,
}, null, 1));
console.log(`Wikidata: ${out.length} perfumes com marca.`);
