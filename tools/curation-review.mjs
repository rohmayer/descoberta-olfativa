#!/usr/bin/env node
/**
 * Revisão de um lote de curadoria externa (ver tools/lib/curation.mjs e docs/DATA-SOURCES.md).
 *
 *   npm run curation:review -- private/curadoria/lote-01/bruto.json            → só revisa (nada entra no catálogo)
 *   npm run curation:review -- private/curadoria/lote-01/bruto.json --ao-vivo  → também procura duplicidades na Scento e na 10ML
 *   npm run curation:review -- <lote> --aplicar                                → acrescenta às fichas por marca SÓ os registros permitidos
 *   npm run curation:review -- <lote> --resumo-publico                         → grava data/source/curation-status.json: só marca, nome,
 *                                                                                situação e motivo (sem notas, fontes ou outros dados do lote)
 *
 * O lote bruto e tudo o que é gerado a partir dele ficam em private/ (fora do Git, ver .gitignore):
 * convertido.json (formato nativo, todos os registros), pendentes.json, elegiveis.json e relatorio.md.
 * A ferramenta se recusa a gravar a saída num caminho que o Git publicaria.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, basename, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createFeatureModel } from '../js/engine/features.js';
import { houseKey } from '../js/services/identity.js';
import { normalize } from '../js/utils/text.js';
import { convertRecord, relations } from './lib/curation.mjs';
import { validateBrandFile } from './lib/brand-records.mjs';
import { isTarget, parseTarget } from './audit-match.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const input = args.find((a) => !a.startsWith('--'));
const LIVE = args.includes('--ao-vivo');
const APPLY = args.includes('--aplicar');
const PUBLIC_SUMMARY = args.includes('--resumo-publico');
const outArg = args.find((a) => a.startsWith('--saida='));
if (!input || !existsSync(input)) { console.error('Informe o arquivo do lote (JSON).'); process.exit(2); }

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const lot = readJson(input);
const outDir = resolve(outArg ? outArg.slice(8) : dirname(input));

// Trava: a saída (que contém os dados do lote) nunca pode ficar num caminho publicado pelo Git.
const relOut = relative(ROOT, outDir);
if (!relOut.startsWith('..')) {
  try { execFileSync('git', ['check-ignore', '-q', join(relOut, 'relatorio.md')], { cwd: ROOT }); }
  catch { console.error(`A saída ${relOut} seria publicada pelo Git. Use uma pasta em private/ (ignorada) ou fora do repositório.`); process.exit(2); }
}

const taxonomy = readJson(join(ROOT, 'data/olfactory-taxonomy.json'));
const model = createFeatureModel(taxonomy);
const families = new Set(Object.keys(taxonomy.families));

// Fichas por marca (política de fonte de cada casa).
const brandFiles = [];
for (const region of readdirSync(join(ROOT, 'data/source/brands'))) {
  for (const f of readdirSync(join(ROOT, 'data/source/brands', region)).filter((x) => x.endsWith('.json'))) {
    brandFiles.push({ path: join(ROOT, 'data/source/brands', region, f), region, data: readJson(join(ROOT, 'data/source/brands', region, f)) });
  }
}
const brandFileOf = (brand) => brandFiles.find((b) => houseKey(b.data.brand) === houseKey(brand)) || null;

// Catálogo publicado + registros pendentes das fichas por marca.
const manifest = readJson(join(ROOT, 'data/perfumes.json'));
const catalog = manifest.shards.flatMap((s) => readJson(join(ROOT, 'data', s.file)).records);
const known = [
  ...catalog.map((r) => ({ name: r.name, brand: r.brand, concentration: r.concentration || null, aliases: r.aliases || [], noteIds: Object.values(r.notes || {}).flat(), where: `catálogo (${r.id})` })),
  ...brandFiles.flatMap((b) => (b.data.records || []).filter((r) => !['verificado', 'parcial'].includes(r.verification?.status))
    .map((r) => ({ name: r.name, brand: r.brand || b.data.brand, concentration: r.concentration || null, aliases: r.aliases || [], noteIds: [], where: `ficha da marca, registro ${r.verification?.status} (data/source/brands/${b.region}/${basename(b.path)})` }))),
];

const converted = lot.records.map((rec) => ({ rec, ...convertRecord(rec, { model, brandFile: brandFileOf(rec.brand)?.data, lotDate: lot.date }) }));
const batch = converted.map((c) => ({ name: c.record.name, brand: c.record.brand, concentration: c.record.concentration || null, aliases: c.record.aliases || [], noteIds: c.noteIds, where: 'este lote', ref: c }));

for (const c of converted) {
  c.relations = relations(c, [...known, ...batch.map((b) => (b.ref === c ? { ...b, self: true } : b))]);
  c.live = [];
}

// Duplicidades nas fontes externas ao vivo (mesma regra do app), em ritmo lento.
if (LIVE) {
  const { ScentoProvider } = await import('../js/providers/scento-provider.js');
  const { TenMlProvider } = await import('../js/providers/tenml-provider.js');
  const { APP_CONFIG } = await import('../js/config.js');
  const providers = [new ScentoProvider({ ...APP_CONFIG.providers.scento, timeoutMs: 15000 }), new TenMlProvider({ ...APP_CONFIG.providers.tenml, timeoutMs: 15000 })];
  for (const p of providers) p.setContext({ taxonomy, model });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (const c of converted) {
    for (const p of providers) {
      const items = [];
      for (const q of [`${c.record.brand} ${c.record.name}`, c.record.name]) {
        try { items.push(...(await p.search(q)).items); } catch (e) { c.live.push({ provider: p.id, error: e.kind || e.message }); }
        await sleep(1200);
        if (items.length) break;
      }
      const rel = relations(c, items.map((it) => ({ name: it.name, brand: it.brand, concentration: it.concentration || null, aliases: it.aliases || [], noteIds: [], where: `${p.label} ao vivo (${it.id})` })));
      c.live.push({ provider: p.id, results: items.length, relations: rel.map((r) => ({ kind: r.kind, name: r.other.name, brand: r.other.brand, where: r.other.where })) });
    }
  }
}

// O lote cobriria quais buscas das amostras fixas da auditoria (se autorizado)?
const samples = ['coverage-sample-br.json', 'coverage-sample-complementar.json'].map((f) => ({ f, items: readJson(join(ROOT, 'data/source', f)).items }));
const auditHits = samples.map(({ f, items }) => ({
  file: f,
  hits: items.filter((it) => converted.some((c) => isTarget({ name: c.record.name, brand: c.record.brand, aliases: c.record.aliases || [] }, parseTarget(it)))).map((it) => it[0]),
}));

// Saída.
const groupByBrand = (list) => {
  const out = {};
  for (const c of list) {
    const bf = brandFileOf(c.record.brand);
    const key = bf ? `${bf.region}/${basename(bf.path)}` : `sem-ficha/${normalize(c.record.brand).replace(/\s+/g, '-')}.json`;
    (out[key] ||= { brand: bf?.data.brand || c.record.brand, sourcePolicy: bf?.data.sourcePolicy || null, records: [] }).records.push(c.record);
  }
  return out;
};
const eligible = converted.filter((c) => c.permission.permitted);
const pending = converted.filter((c) => !c.permission.permitted);
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'convertido.json'), `${JSON.stringify({ lot: lot.title, date: lot.date, private: true, brands: groupByBrand(converted) }, null, 2)}\n`);
writeFileSync(join(outDir, 'pendentes.json'), `${JSON.stringify({ lot: lot.title, private: true, brands: groupByBrand(pending) }, null, 2)}\n`);
writeFileSync(join(outDir, 'elegiveis.json'), `${JSON.stringify({ lot: lot.title, brands: groupByBrand(eligible) }, null, 2)}\n`);

const relText = (r) => r.kind === 'duplicado' ? `**duplicado** de "${r.other.name}" (${r.other.brand}) — ${r.other.where}`
  : r.kind === 'flanker' ? `nome contido em outro da mesma casa (flanker, ou nome mais completo do mesmo perfume: revisar; não unificado automaticamente): "${r.other.name}" (${r.other.brand}) — ${r.other.where}`
  : `mesma pirâmide em outra casa (${Math.round(r.similarity * 100)}%), contratipo ou mesma inspiração, não é duplicado: "${r.other.name}" (${r.other.brand}) — ${r.other.where}`;
const lines = [
  `# Revisão do lote: ${lot.title}`, '',
  `Gerado em ${new Date().toISOString().slice(0, 10)} por \`tools/curation-review.mjs\`. **Arquivo privado: não publicar.**`, '',
  `- Registros: ${converted.length} de ${new Set(converted.map((c) => houseKey(c.record.brand))).size} casas`,
  `- Elegíveis para incorporação: **${eligible.length}**`,
  `- Pendentes de autorização/revisão: **${pending.length}**`,
  `- Notas: ${converted.reduce((s, c) => s + c.noteIds.length + c.unmatched.length, 0)} citadas, ${converted.reduce((s, c) => s + c.unmatched.length, 0)} sem correspondência na taxonomia (mantidas como texto, sem peso)`,
  `- Duplicidades na base local: ${converted.filter((c) => c.relations.some((r) => r.kind === 'duplicado')).length}`,
  LIVE ? `- Duplicidades nas fontes ao vivo (Scento, 10ML): ${converted.filter((c) => c.live.some((l) => l.relations?.some((r) => r.kind === 'duplicado'))).length}` : '- Fontes ao vivo: não consultadas (use --ao-vivo)',
  ...auditHits.map((a) => `- Buscas da amostra ${a.file} que este lote cobriria se autorizado: ${a.hits.length} (${a.hits.join(', ') || '—'})`),
  '',
];
for (const c of converted) {
  const r = c.record;
  lines.push(`## ${r.brand} — ${r.name}`, '');
  lines.push(`- Fonte: ${c.rec.url} (verificada em ${c.rec.verified_at || '—'}; ${c.rec.provider})`);
  lines.push(`- Permissão: ${c.permission.permitted ? '**permitido**' : `**pendente** — ${c.permission.reasons.join('; ')}`}`);
  lines.push(`- Concentração: ${c.rec.concentration ? `"${c.rec.concentration}" → ${r.concentration || 'sem correspondência (não convertida)'}` : 'não informada pela fonte'}`);
  lines.push(`- Família: ${c.rec.family_source_label ? `"${r.familySourceLabel}" → ${r.family || '—'}${r.subfamily ? ` / ${r.subfamily}` : ''}` : 'não informada pela fonte'}`);
  lines.push(`- Notas: ${c.pyramid ? 'pirâmide (saída/coração/fundo)' : 'lista sem estágios (sem pirâmide inventada)'}; ${c.noteIds.length} reconhecidas${c.unmatched.length ? `; sem correspondência: ${c.unmatched.join(', ')}` : ''}`);
  const vec = model.vectorize({ ...r, notes: c.pyramid ? { top: r.notes.top, heart: r.notes.heart, base: r.notes.base } : { flat: r.notes.flat }, family: r.family });
  if (vec.blocks.length) lines.push(`- Acordes estimados pelo algoritmo (não são dado da marca): ${model.topDims(vec.vector, 5).join(', ')}`);
  if (r.inspiredBy) lines.push(`- Contratipo declarado no endereço da página: ${r.inspiredBy.name}`);
  lines.push(`- Duplicidades/parentescos: ${c.relations.length ? c.relations.map(relText).join('; ') : 'nenhum na base local, nas fichas por marca ou no lote'}`);
  if (LIVE) for (const l of c.live) lines.push(`- ${l.provider} ao vivo: ${l.error ? `erro (${l.error})` : `${l.results} resultado(s)${l.relations?.length ? `; ${l.relations.map((x) => `${x.kind}: "${x.name}" (${x.brand})`).join('; ')}` : '; nenhum correspondente'}`}`);
  lines.push('');
}
writeFileSync(join(outDir, 'relatorio.md'), `${lines.join('\n')}\n`);
writeFileSync(join(outDir, 'relatorio.json'), `${JSON.stringify(converted.map((c) => ({ brand: c.record.brand, name: c.record.name, permitted: c.permission.permitted, reasons: c.permission.reasons, concentration: c.record.concentration || null, family: c.record.family || null, unmatched: c.unmatched, relations: c.relations.map((r) => ({ kind: r.kind, name: r.other.name, brand: r.other.brand, where: r.other.where })), live: c.live })), null, 2)}\n`);

console.log(`${converted.length} registros · ${eligible.length} elegíveis · ${pending.length} pendentes · saída em ${relOut}`);

// Resumo público (relatórios de cobertura): sem notas, famílias, concentrações, endereços ou textos do lote.
if (PUBLIC_SUMMARY) {
  const reasonCode = (r) => (r.startsWith('licença') ? 'sem-licenca' : r.startsWith('política') ? 'politica-da-marca' : r.startsWith('marca sem ficha') ? 'marca-sem-ficha'
    : r.startsWith('revisão') ? 'revisao-de-direitos-pendente' : r.startsWith('fonte secundária') ? 'fonte-secundaria' : 'outro');
  const statusPath = join(ROOT, 'data/source/curation-status.json');
  const status = existsSync(statusPath) ? readJson(statusPath) : { _comment: '', lots: [] };
  status._comment = 'Situação dos lotes de curadoria externa. Só marca, nome, situação e motivo: os dados dos lotes ficam fora do repositório (private/) até a autorização. Gerado por npm run curation:review -- <lote> --resumo-publico.';
  const id = basename(dirname(resolve(input)));
  const entry = {
    id, date: lot.date, records: converted.length, houses: new Set(converted.map((c) => houseKey(c.record.brand))).size,
    incorporated: eligible.length && APPLY ? eligible.length : 0, pending: pending.length,
    localDuplicates: converted.filter((c) => c.relations.some((r) => r.kind === 'duplicado')).length,
    liveChecked: LIVE, liveDuplicates: LIVE ? converted.filter((c) => c.live.some((l) => l.relations?.some((r) => r.kind === 'duplicado'))).length : null,
    auditSearchesIfAuthorized: Object.fromEntries(auditHits.map((a) => [a.file, a.hits])),
    items: converted.map((c) => ({ brand: c.record.brand, name: c.record.name, status: c.permission.permitted ? (APPLY ? 'incorporado' : 'elegivel') : 'pendente', reasons: [...new Set(c.permission.reasons.map(reasonCode))] })),
  };
  status.lots = [...status.lots.filter((l) => l.id !== id), entry];
  writeFileSync(statusPath, `${JSON.stringify(status, null, 2)}\n`);
  console.log(`Resumo público gravado em data/source/curation-status.json (${id}).`);
}

// Aplicação: só registros permitidos, acrescentados à ficha da marca e validados.
if (APPLY) {
  if (!eligible.length) { console.log('Nada a aplicar: nenhum registro tem uso permitido.'); process.exit(0); }
  for (const c of eligible) {
    const bf = brandFileOf(c.record.brand);
    if (!bf) { console.log(`Pulado (marca sem ficha): ${c.record.brand} — ${c.record.name}`); continue; }
    const { brand, curation, ...rec } = c.record;
    rec.verification = { ...rec.verification, status: rec.sources.some((s) => s.type === 'site-oficial') ? 'verificado' : 'parcial', method: 'leitura-manual-fonte-oficial' };
    const key = (x) => `${normalize(x.name)}|${x.concentration || ''}`;
    const idx = bf.data.records.findIndex((x) => key(x) === key(rec) || (normalize(x.name) === normalize(rec.name) && !x.sources?.length));
    if (idx >= 0) bf.data.records[idx] = rec; else bf.data.records.push(rec);
    const v = validateBrandFile(bf.data, { families }, basename(bf.path));
    if (v.errors?.length) { console.error(`Ficha ${basename(bf.path)} inválida após aplicar:`, v.errors); process.exit(1); }
    writeFileSync(bf.path, `${JSON.stringify(bf.data, null, 2)}\n`);
    console.log(`Aplicado: ${c.record.brand} — ${c.record.name}`);
  }
  console.log('Rode npm run build:catalog para reconstruir o catálogo.');
}
