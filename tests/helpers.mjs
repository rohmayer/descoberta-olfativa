import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFeatureModel } from '../js/engine/features.js';
import { LocalProvider } from '../js/providers/local-provider.js';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const readJson = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

export const taxonomy = readJson('data/olfactory-taxonomy.json');
export const manifest = readJson('data/perfumes.json');
export const model = createFeatureModel(taxonomy);

let cached;
export function allRecords() {
  if (!cached) cached = manifest.shards.flatMap((s) => readJson(`data/${s.file}`).records);
  return cached;
}

export function find(name, brand) {
  const r = allRecords().find((x) => x.name.toLowerCase() === name.toLowerCase() && (!brand || x.brand.toLowerCase().includes(brand.toLowerCase())));
  if (!r) throw new Error(`Perfume não encontrado no catálogo de teste: ${name}`);
  return r;
}

export function localProvider() {
  return new LocalProvider({ loader: async (path) => readJson(`data/${path}`) });
}
