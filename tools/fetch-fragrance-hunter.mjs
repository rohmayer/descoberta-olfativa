#!/usr/bin/env node
/**
 * Atualiza a base aberta Fragrance Hunter (CC BY 4.0) a partir do endereço oficial de distribuição.
 * Uso: NODE_USE_ENV_PROXY=1 node tools/fetch-fragrance-hunter.mjs   (um único download do arquivo publicado)
 * Recusa o arquivo se a licença mudar: nada é gravado sem CC BY 4.0 declarada.
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const URLS = [
  'https://fragrancehunter.ai/studies/data/fragrance-notes-dataset.json',
  'https://raw.githubusercontent.com/jfp-lets-go/fragrance-notes-dataset/main/data/fragrance-notes-dataset.json',
];
let data = null;
for (const url of URLS) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'DescobertaOlfativaBot/1.0 (https://github.com/rohmayer/descoberta-olfativa)' } });
    if (res.ok) { data = await res.json(); console.log(`Baixado de ${url}`); break; }
    console.warn(`${url}: HTTP ${res.status}`);
  } catch (err) { console.warn(`${url}: ${err.message}`); }
}
if (!data) throw new Error('Nenhuma origem respondeu.');
if (data.licenseName !== 'CC BY 4.0') throw new Error(`Licença inesperada (${data.licenseName}); arquivo não gravado.`);
if (!Array.isArray(data.rows) || !data.rows.length) throw new Error('Arquivo sem linhas.');
writeFileSync(join(ROOT, 'data/source/open/fragrance-hunter/fragrance-notes-dataset.json'), JSON.stringify(data));
console.log(`Fragrance Hunter ${data.snapshotGeneratedAt}: ${data.rows.length} linhas.`);
