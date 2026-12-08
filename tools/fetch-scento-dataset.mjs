#!/usr/bin/env node
/**
 * Baixa o snapshot aberto da Scento Perfume Database (CC BY 4.0) do repositório oficial
 * https://github.com/Scento-com/perfume-dataset para data/source/scento/.
 * Interrompe se a licença deixar de ser CC BY 4.0 — nesse caso, revisar antes de usar.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = 'https://raw.githubusercontent.com/Scento-com/perfume-dataset/main';
const FILES = ['LICENSE', 'datapackage.json', 'perfumes.jsonl', 'perfumes.csv', 'houses.csv', 'materials.csv'];
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'source', 'scento');

mkdirSync(OUT, { recursive: true });
const contents = {};
for (const f of FILES) {
  const res = await fetch(`${BASE}/${f}`);
  if (!res.ok) throw new Error(`Falha ao baixar ${f}: HTTP ${res.status}`);
  contents[f] = await res.text();
}
if (!/CC BY 4\.0/.test(contents.LICENSE)) {
  throw new Error('A licença do dataset não é mais CC BY 4.0. Atualização interrompida para revisão manual.');
}
const rows = contents['perfumes.jsonl'].split('\n').filter(Boolean);
rows.forEach((l, i) => { try { JSON.parse(l); } catch { throw new Error(`perfumes.jsonl: linha ${i + 1} inválida`); } });
for (const f of FILES) writeFileSync(join(OUT, f), contents[f]);
console.log(`Scento Perfume Database atualizada: ${rows.length} perfumes.`);
