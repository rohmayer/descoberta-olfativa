#!/usr/bin/env node
/**
 * Gera docs/CATALOG-COVERAGE.md a partir do catálogo construído (data/), do relatório de build,
 * dos arquivos por marca e de data/source/catalog-priorities.json. Não acessa a rede.
 *
 * Uso: node tools/coverage-report.mjs   (rodar depois de npm run build:catalog)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LocalProvider } from '../js/providers/local-provider.js';
import { normalize } from '../js/utils/text.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

const manifest = readJson('data/perfumes.json');
const report = readJson('data/catalog/build-report.json');
const prio = readJson('data/source/catalog-priorities.json');
const records = manifest.shards.flatMap((s) => readJson(`data/${s.file}`).records);

const hasPyramid = (r) => ['top', 'heart', 'base'].every((t) => r.notes?.[t]?.length);
const hasAnyNotes = (r) => ['top', 'heart', 'base', 'flat'].some((t) => r.notes?.[t]?.length);
const byBrand = new Map();
for (const r of records) byBrand.set(r.brand, (byBrand.get(r.brand) || 0) + 1);
const brandCount = (name) => {
  const n = normalize(name).replace(/\s+/g, '');
  for (const [b, c] of byBrand) if (normalize(b).replace(/\s+/g, '') === n) return c;
  return 0;
};
const cat = (c) => records.filter((r) => r.category === c).length;
const pending = report.brands.reduce((s, b) => s + b.held.length, 0);

const local = new LocalProvider({ loader: async (p) => readJson(`data/${p}`) });
await local.init();
const searchRows = [];
for (const q of prio.mandatorySearches) {
  const res = await local.search(q, { offset: 0, limit: 3 });
  const top = res.items[0];
  const nq = normalize(q);
  const exact = top && (nq.includes(normalize(top.name)) || normalize(`${top.brand} ${top.name}`).includes(nq));
  searchRows.push(`| ${q} | ${top ? `${top.name} — ${top.brand}` : '—'} | ${top && exact ? 'sim' : 'não'} |`);
}

const L = [];
const today = manifest.generatedAt.slice(0, 10);
L.push('# Cobertura do catálogo', '');
L.push(`> Gerado automaticamente por \`tools/coverage-report.mjs\` em ${today} (catálogo ${manifest.catalogVersion}). Não edite à mão.`, '');
L.push('## Totais (base local em produção)', '');
L.push('| Indicador | Quantidade |', '|---|---:|');
L.push(`| Perfumes | ${records.length} |`);
L.push(`| Marcas | ${byBrand.size} |`);
L.push(`| Nacionais (Brasil) | ${cat('nacional')} |`);
L.push(`| Árabes | ${cat('arabe')} |`);
L.push(`| Designer | ${cat('designer')} |`);
L.push(`| Nicho | ${cat('nicho')} |`);
L.push(`| Tradicionais / artesanais | ${cat('tradicional')} / ${cat('artesanal')} |`);
L.push(`| Com pirâmide completa (saída, coração e fundo) | ${records.filter(hasPyramid).length} |`);
L.push(`| Com dados parciais (notas incompletas ou só família/acordes) | ${records.filter((r) => !hasPyramid(r)).length} |`);
L.push(`| Sem nenhuma nota (só família/caráter) | ${records.filter((r) => !hasAnyNotes(r)).length} |`);
L.push(`| Pendentes de revisão (fora da produção) | ${pending} |`);
L.push(`| Duplicados removidos no build | ${report.duplicatesRemoved.length} |`, '');

L.push('## Fontes e licenças', '');
L.push('| Fonte | Licença / classificação | Registros | Versão |', '|---|---|---:|---|');
for (const s of manifest.sources) L.push(`| ${s.name} | ${s.license} | ${s.records} | ${s.version || s.snapshot || '—'} |`);
L.push('', `Conferência do \`perfumes.csv\`: ${report.scentoCsvCheck.rows} linhas, ${report.scentoCsvCheck.sameIds} com o mesmo id do JSONL, ${report.scentoCsvCheck.divergent.length} divergentes, ${report.scentoCsvCheck.added} adicionadas.`);
L.push('Scento Perfume API (ao vivo): consultada sob demanda quando a busca local encontra poucos resultados; respostas não são incorporadas à base. Detalhes em `docs/DATA-SOURCES.md`.', '');

L.push('## Perfumaria brasileira — progresso por marca', '');
L.push('| Marca | Prioridade | Em produção | Pendentes | Classificação da fonte | Situação |', '|---|---|---:|---:|---|---|');
const brSlugs = [...prio.brazil.prioritarias, ...prio.brazil.complementares];
for (const slug of brSlugs) {
  const b = report.brands.find((x) => x.slug === slug);
  if (!b) { L.push(`| ${slug} | — | 0 | 0 | arquivo ausente | — |`); continue; }
  const sit = b.production ? 'catalogação iniciada (cobertura do catálogo não comprovada)' : 'não catalogada — aguarda fonte verificável/autorização';
  L.push(`| ${b.brand} | ${b.tier} | ${b.production} | ${b.held.length} | ${b.sourcePolicy.classification} | ${sit} |`);
}
L.push('', 'Nenhuma marca é considerada completamente catalogada sem evidência de cobertura do catálogo oficial.', '');
const held = report.brands.flatMap((b) => b.held.map((h) => `- ${b.brand} — ${h.name}: ${h.status}`));
if (held.length) L.push('### Registros pendentes (fora da produção)', '', ...held, '');

L.push('## Casas internacionais prioritárias', '');
for (const [group, label] of [['designer', 'Designer'], ['nicho', 'Nicho'], ['arabe', 'Árabe']]) {
  const rows = prio.international[group].map((b) => [b, brandCount(b)]);
  L.push(`### ${label}`, '', '| Casa | Perfumes na base local | Scento API (consulta pontual) |', '|---|---:|---|');
  for (const [b, c] of rows) L.push(`| ${b} | ${c} | ${prio.apiCheck.brands[b] || (c ? '—' : 'não consultada')} |`);
  L.push('');
}

L.push('## Chanel', '');
const ch = prio.chanel;
L.push(`Situação: **${ch.status}**. Perfumes na base local: ${brandCount('Chanel')}.`, '', ch.note, '');
L.push('| Linha | Situação |', '|---|---|');
for (const line of ch.lines) {
  const found = records.filter((r) => r.brand === 'Chanel' && r.name === line);
  const conc = (r) => r.concentration || 'concentração não informada pela fonte';
  L.push(`| ${line} | ${found.length ? `na base — ${found.map(conc).join(', ')} (${found[0].provenance?.status || '—'}, ${found[0].source?.sourceType || '—'})` : 'ausente — aguarda autorização ou fonte aberta'} |`);
}
L.push('', 'Enquanto isso, o usuário pode cadastrar manualmente um perfume Chanel com as características que conhece (dados identificados como informados pelo usuário).', '');

L.push('## Buscas obrigatórias na base local', '');
L.push('| Busca | Primeiro resultado local | Encontrado |', '|---|---|---|', ...searchRows, '');
L.push(`Verificação na API ao vivo em ${prio.apiCheck.checkedAt}:`, '');
for (const [k, v] of Object.entries(prio.apiCheck.perfumes)) L.push(`- ${k}: ${v}`);
L.push('');

L.push('## Imagens de frascos', '');
const withImg = records.filter((r) => r.image);
L.push(`Perfumes com imagem autorizada: **${withImg.length}** de ${records.length}. Os demais exibem um placeholder neutro. Regras em docs/IMAGES.md.`, '');
if (withImg.length) {
  L.push('| Perfume | Concentração | Licença | Origem |', '|---|---|---|---|');
  for (const r of withImg) L.push(`| ${r.name} — ${r.brand} | ${r.concentration || '—'} | ${r.image.license} | ${r.image.sourceUrl} |`);
  L.push('');
}

L.push('## Popularidade no Brasil (curadoria editorial)', '');
const popCount = records.reduce((m, r) => { const t = r.popularityBR?.tier || 'nao-verificada'; m[t] = (m[t] || 0) + 1; return m; }, {});
L.push('| Nível | Perfumes |', '|---|---:|', ...Object.entries(popCount).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v} |`), '');
L.push('Classificação preliminar, sem métricas de vendas, avaliações ou buscas; pendente de revisão do curador (ver docs/METHODOLOGY.md).', '');

// Lotes de curadoria externa: só a situação (os dados ficam fora do repositório até a autorização).
const REASON_LABELS = {
  'restricao-de-reproducao-nos-termos': 'termos da fonte proíbem reproduzir o material sem consentimento escrito',
  'uso-nao-aprovado': 'a marca recusou o uso',
  'fontes-conflitantes': 'fontes conflitantes',
};
const FIELD_LABELS = { notes: 'notas', familySourceLabel: 'rótulo de família', family: 'família', subfamily: 'subfamília', audience: 'público' };
const curation = (() => { try { return JSON.parse(readFileSync(join(ROOT, 'data/source/curation-status.json'), 'utf8')).lots; } catch { return []; } })();
if (curation.length) {
  L.push('## Curadoria externa (lotes)', '', 'Registros pesquisados um a um em fontes citadas e revisados **campo a campo** (docs/CURATION-POLICY.md): fatos entram sem licença quando a fonte não registra restrição; um campo coberto por restrição fica pendente sem impedir os demais. O lote bruto fica fora do repositório público (`private/`). Procedimento: `npm run curation:review`.', '');
  L.push('| Lote | Data | Registros | Casas | Incorporados por completo | Incorporados em parte | Pendentes | Duplicados (base local) | Duplicados (Scento e 10ML ao vivo) |', '|---|---|---:|---:|---:|---:|---:|---:|---:|');
  for (const l of curation) L.push(`| ${l.id} | ${l.date} | ${l.records} | ${l.houses} | ${l.incorporated} | ${l.partial ?? 0} | ${l.pending} | ${l.localDuplicates} | ${l.liveChecked ? l.liveDuplicates : 'não consultado'} |`);
  L.push('');
  for (const l of curation) {
    L.push(`### ${l.id}: registros`, '', '| Casa | Perfume | Situação | Campos pendentes | Motivo |', '|---|---|---|---|---|');
    for (const it of l.items) L.push(`| ${it.brand} | ${it.name} | ${it.status} | ${(it.pendingFields || []).map((f) => FIELD_LABELS[f] || f).join(', ') || '—'} | ${it.reasons.map((r) => REASON_LABELS[r] || r).join('; ') || '—'} |`);
    L.push('');
  }
}

L.push('## Lacunas identificadas', '');
const missing = Object.values(prio.international).flat().filter((b) => !brandCount(b));
L.push(`- Casas internacionais prioritárias ausentes da base local: ${missing.join(', ')}.`);
L.push(`- Perfumaria brasileira: ${brSlugs.length} marcas sem registros em produção. Situação de cada site oficial na tabela "Perfumaria brasileira" acima e em docs/DATA-SOURCES.md (HTTP 403, domínios inexistentes ou não confirmados, termos não localizados).`);
L.push('- Chanel: termos do site oficial exigem consentimento prévio por escrito para reprodução de conteúdo; os registros atuais vêm da Wikipédia (CC BY-SA) e ficam como "parcial".');
L.push('- ZARA: o site oficial responde com verificação anti-robô; nenhum dado extraído.');
for (const l of curation) if (l.pending || l.partial) L.push(`- Curadoria externa ${l.id}: ${l.partial || 0} registro(s) com campos pendentes e ${l.pending} pendente(s) por inteiro (tabela acima).`);
L.push(`- Público (masculino/feminino) conhecido em ${records.filter((r) => r.audience).length} de ${records.length} perfumes.`);
L.push('');

writeFileSync(join(ROOT, 'docs', 'CATALOG-COVERAGE.md'), L.join('\n'));
console.log(`docs/CATALOG-COVERAGE.md gerado (${records.length} perfumes, ${byBrand.size} marcas).`);
