# Formato dos dados

## Registro interno (shards)

Campos ausentes são omitidos ou `null`. **Nunca** preencha um campo com suposição.

| Campo | Tipo | Observação |
|---|---|---|
| `id` | string | único; prefixo indica a origem (`sc-` Scento DB, `br-` catálogo por marca, `ed-` editorial, `im-` importação, `scento-api:` API, `manual:` usuário) |
| `name`, `brand` | string | obrigatórios |
| `aliases` | string[] | nomes alternativos (buscáveis) |
| `year`, `perfumers` | número, string[] | só quando verificados pela fonte |
| `concentration` | `eau-de-cologne` · `deo-colonia` · `eau-de-toilette` · `deo-parfum` · `eau-de-parfum` · `parfum` · `extrait` · `elixir` | `deo-parfum` (Deo Parfum) e `deo-colonia` (Deo Colônia / Desodorante Colônia) são denominações comerciais brasileiras preservadas como a marca declara; nunca são convertidas para EDP/EDC (`js/utils/concentration.js`) |
| `category` | `arabe` · `designer` · `nicho` · `nacional` · `artesanal` · `contratipo` · `tradicional` · `outra` | da classificação da casa na fonte |
| `region`, `origin` | string | `oriente-medio`; país da casa |
| `audience` + `audienceSource` | `masculino`/`feminino` + `nome-comercial`/`marca`/`editorial`/`fonte` | público sugerido; só quando declarado |
| `family`, `subfamily` | id da taxonomia | ex.: `amadeirada`, `gourmand` |
| `character` | string[] | palavras de caráter da fonte (acordes descritivos) |
| `dims` | objeto | características editoriais/manuais `{dimensão: peso}` |
| `notes.top/heart/base` | id[] | pirâmide (ids de matérias-primas) |
| `notes.flat` | id[] | lista sem pirâmide |
| `unmatchedNotes` | string[] | notas da fonte sem correspondência na taxonomia |
| `seasons`, `times` | string[] | estações e horários da fonte |
| `climates`, `occasions` | string[] | **derivados** (estimativa do algoritmo) |
| `accords` | string[] | dimensões predominantes **derivadas** |
| `intensity` | 1–4 | **estimativa** do algoritmo |
| `popularity` | número | posição de popularidade na fonte (1 = mais conhecido) |
| `popularityBR` | `{tier, method, reviewStatus}` | nível de popularidade no Brasil (`muito-popular` · `popular` · `entusiastas` · `menos-conhecida`; ausente = não verificada). Vem de `data/source/popularity-br.json`; não afeta a afinidade |
| `categorySource` | string | origem da categoria: tipo da casa na Scento ou correção de `house-classification.json` |
| `inspiredBy` | `{brand, name}` | perfume que inspirou um contratipo (só registros por marca) |
| `image` | `{src, width, height, alt, license, licenseUrl, author, attribution, sourceUrl, verifiedAt}` | foto do frasco autorizada para o perfume e a concentração exatos. Vem de `data/source/images.json` (ver `docs/IMAGES.md`); ausente = placeholder |
| `completeness` | 0–1 | completude dos dados |
| `vector` | string | vetor quantizado (base 36) — derivado |
| `source` | `{provider, sourceId, url, verifiedAt}` | identificador e link na fonte, data da verificação |
| `provenance` | `{type, status?, note?}` | `fonte-licenciada` · `curadoria-marca` · `api-externa` · `editorial` · `usuario` · `importacao` |

### Tipos de informação

| Tipo | Exemplos | Como aparece |
|---|---|---|
| Dados da fonte | família, notas, caráter, estações, concentração | “Fonte dos dados: …” |
| Classificação editorial | registros `editorial`, mapeamento nota → dimensão | identificado como preliminar |
| Avaliação comunitária | — (não utilizada nesta versão) | — |
| Estimativa do algoritmo | intensidade, acordes, clima, ocasião, afinidade, confiança | rotulado “estimativa”/“estimada” |

## Importação autorizada (`data/source/imports/*.json` ou `*.csv`)

Use somente dados com permissão de reutilização. Colunas (listas separadas por `;` no CSV):

```
name, brand, concentration, category, audience, family, subfamily, character,
top_notes, heart_notes, base_notes, notes, aliases, year, perfumers, seasons, times,
popularity, provider, source_id, url, license, verified_at, provenance, provenance_note
```

- `family`: id da taxonomia (`data/olfactory-taxonomy.json → families`).
- Notas: nome em inglês ou português; são resolvidas para a taxonomia. As sem correspondência ficam em `unmatchedNotes` e no relatório do build.
- Duplicados (mesma marca + nome + concentração) são descartados e listados no relatório.

Exemplo JSON:

```json
[{ "name": "Exemplo", "brand": "Casa", "category": "nicho", "family": "amadeirada",
   "top_notes": "Bergamot; Pink Pepper", "base_notes": "Vetiver; Cedarwood",
   "provider": "minha-fonte", "license": "autorizado por contrato X", "verified_at": "2026-12-01" }]
```

Antes de importar, valide o arquivo com a ferramenta do proprietário:

```bash
npm run import:check -- caminho/arquivo.csv
```

Ela recusa linhas sem `name`, `brand`, `license`, `url` (https) ou `verified_at` (AAAA-MM-DD), linhas com `review_status` pendente, qualquer coluna de preço e fontes do Fragrantica, e avisa sobre notas fora da taxonomia (INCI não é nota) e concentrações sem correspondência. Com `--aplicar`, copia o arquivo para `data/source/imports/` e reconstrói o catálogo. Depois: `npm test`.

O build também recusa (erro) qualquer linha de `data/source/imports/` sem `license` ou com `review_status` diferente de aprovado: um arquivo colocado ali por engano não chega ao site.

## Lote de curadoria externa (privado até a autorização)

Um lote de curadoria é um JSON com `records` (mesmas colunas da importação, mais `review_status`, `family_source_label`, `subfamily_source_label`), pesquisado registro a registro, com a fonte de cada um. **Não é importação autorizada.** O arquivo bruto e tudo o que é gerado dele ficam em `private/` (no `.gitignore`), nunca no repositório público.

```bash
npm run curation:review -- private/curadoria/<lote>/bruto.json --ao-vivo --resumo-publico
```

- Converte cada registro para o formato do catálogo por marca (abaixo): concentração comercial preservada (`concentrationLabel` guarda o rótulo da fonte), família mapeada do rótulo da fonte (`familySourceLabel` guarda o original; sem rótulo, sem família), notas resolvidas na taxonomia (as sem correspondência ficam como texto, sem peso), lista sem estágios fica em `notes.flat` (nenhuma pirâmide inventada), contratipo declarado no endereço da própria página da marca em `inspiredBy`.
- Permissão (dupla trava): base de reutilização (`license` no registro **ou** política da marca `Licença aberta verificada`, `Consulta autorizada` ou `Curadoria permitida`) **e** `review_status: "aprovado"` marcado pelo proprietário. Fonte secundária exige confirmação da marca.
- Duplicidades com a regra de identidade do app (`js/services/identity.js`) contra o catálogo, as fichas por marca, o próprio lote e, com `--ao-vivo`, a Scento e a 10ML. Flankers e "mesma pirâmide em outra casa" (contratipos) são apontados, nunca unificados.
- Saída em `private/…/`: `convertido.json`, `pendentes.json`, `elegiveis.json`, `relatorio.md`. Com `--resumo-publico`, grava `data/source/curation-status.json` só com marca, nome, situação e motivo (usado em `docs/CATALOG-COVERAGE.md` e `docs/COVERAGE-AUDIT.md`). Com `--aplicar`, acrescenta às fichas por marca **somente** os registros permitidos e valida as fichas.

### Planilha do proprietário → lote (v1.4.4)

```bash
node tools/csv-to-lot.mjs private/importacao/<planilha>.csv private/curadoria/<lote>/bruto.json
```

Colunas esperadas: Marca, Perfume, Nome no site, Gênero, Concentração, Volume (ml), Família olfativa,
Subfamília, Notas de topo/coração/fundo, Descrição olfativa oficial, Ocasião, Estação, Intensidade,
Inspirado em, Preço (R$), Disponível no site, Fonte (site oficial), Observações. **Usadas**: marca, nome,
gênero, concentração, família, subfamília, notas por etapa, fonte. **Só para identificação**: volume, nome no
site (conflito de concentração), disponibilidade (indisponível ≠ inexistente). **Nunca usadas**: preço,
descrição (só matérias-primas citadas explicitamente, com `derivedFrom: descricao-oficial`, quando não há
notas), ocasião, estação, intensidade e "Inspirado em" (estimativas editoriais). Kits e perfumes capilares
são rejeitados; miniatura, outro volume, embalagem de presente, edição limitada e "2 unidades" contam como o
mesmo perfume. O lote vai para `npm run curation:review`, como qualquer lote de curadoria.

## Bases abertas e enriquecimento por campo

- **Base aberta** (`provenance.type: "base-aberta"`, sempre `status: "parcial"`): registros do Fragrance Hunter (CC BY 4.0). `source` traz a página de onde veio cada lista de notas (`url`, `sourceName`, `sourceType: site-oficial|varejista`), o título original e a atribuição. Só entram perfumes que ainda não existem com a mesma marca, nome e concentração (ou concentração não informada); a Scento e a curadoria por marca sempre têm prioridade. Os acordes da base são rótulos editoriais do Fragrance Hunter e alimentam apenas o caráter.
- **Origem por campo** (`fieldSources`): quando o Wikidata (CC0) completa um campo vazio, o registro guarda `fieldSources.year` ou `fieldSources.perfumers` = `wikidata:Q…`. O Wikidata nunca substitui um valor existente e só é usado quando marca e nome correspondem a um único item.
- **Só identificação** (`searchOnly: true`, `dataLevel: "identificacao"`, v1.4.3): registros com nome, casa e, quando houver, ano, perfumista e concentração, sem notas publicáveis — 121 do Wikidata (CC0, id `wd-…`) e os das lojas sem notas estruturadas ou com notas sob restrição. Aparecem na busca e podem ser avaliados, mas têm vetor zerado e nunca entram nas recomendações; `limitations[]` explica o motivo.
- **Apelidos** (`aliases`): nomes sem o prefixo da marca ("Code" para "Armani Code") e apelidos de marca na busca (ysl, ck, mfk, pdm, jpg, d&g…) ajudam a encontrar o perfume, sem criar registros novos.

## Catálogo próprio por marca (`data/source/brands/<região>/<marca>.json`)

Um arquivo por casa (ex.: `data/source/brands/br/natura.json`). O validador está em `tools/lib/brand-records.mjs` e roda no build.

```json
{
  "schemaVersion": 1, "brand": "Natura", "slug": "natura", "country": "Brazil", "category": "nacional",
  "tier": "prioritaria", "officialSite": "https://www.natura.com.br",
  "sourcePolicy": { "classification": "Curadoria permitida", "checkedAt": "2026-12-08", "note": "…" },
  "records": [{
    "name": "Exemplo", "concentration": "eau-de-parfum", "year": 2020, "perfumers": ["…"],
    "family": "amadeirada", "subfamily": "aromatica", "accords": ["amadeirado", "aromatico"],
    "notes": { "top": ["Bergamot"], "heart": ["Lavender"], "base": ["Cedarwood"] },
    "character": ["woody"], "climates": ["ameno"], "occasions": ["trabalho"],
    "audience": "masculino", "audienceStatedBy": "marca", "aliases": [], "inspiredBy": null,
    "sources": [{ "url": "https://…/pagina-do-produto", "type": "site-oficial", "checkedAt": "2026-12-08" }],
    "verification": { "status": "verificado", "method": "manual", "note": "conferido na página oficial" }
  }]
}
```

Regras aplicadas pelo validador:

| Regra | Efeito |
|---|---|
| Só `verificado` ou `parcial` entram em produção | `pendente`, `nao-verificado` e `rejeitado` ficam fora e aparecem no relatório de cobertura |
| `verificado` exige fonte oficial (`site-oficial`, `catalogo-oficial`, `documentacao-oficial`, `autorizacao-da-marca`) | revendedores e lojas permitem no máximo `parcial` |
| Toda fonte exige URL https, `checkedAt` (AAAA-MM-DD) e `type` | o registro é bloqueado se faltar algum |
| Exige dado olfativo (notas, família ou acordes) | sem dado, o registro não entra |
| `verification.method: "ia"` não pode ser `verificado` ou `parcial` | conteúdo gerado por IA nunca vira verificado |
| Notas são resolvidas na taxonomia; termos INCI (Linalool, Alcohol Denat., Limonene…) são recusados | ingrediente não é confundido com nota |
| Contratipo (`inspiredBy`) com notas exige `verification.contratipoNotesFromBrand: true` | a pirâmide do original não é copiada |
| `audience` exige `audienceStatedBy: "marca"` | público só quando declarado |
| Pirâmide parcial é aceita como está | não se completa a pirâmide por suposição |

`accords` são dimensões da taxonomia, na ordem de importância declarada pela fonte. `climates` e `occasions`, quando declarados pela marca, têm prioridade sobre as estimativas do algoritmo.

### Revisão por campo (v1.4.3)

Cada registro de marca pode ter `fieldReview`: um objeto por campo publicado com `status`, `basis` (fundamento), `source` (índice em `sources`), `method` (`leitura-manual-fonte-oficial`, `leitura-manual-fonte-secundaria`, `extracao-automatica-pagina-oficial`…) e, quando houver, `restrictions`, `derivedFrom` e `evidence`. Situações aceitas: `fato-verificado`, `fato-pendente`, `classificacao-editorial`, `estimativa-algoritmica`, `licenca-aberta-verificada`, `autorizacao-expressa-verificada`, `direitos-pendentes`, `uso-restrito`, `uso-nao-aprovado`. Só os aprovados (`fato-verificado`, `classificacao-editorial`, `estimativa-algoritmica`, `licenca-aberta-verificada`, `autorizacao-expressa-verificada`) são publicados; os demais campos ficam vazios. A casa declara em `sourcePolicy.restrictions` o que os termos restringem (`imagens`, `textos`, `coleta-automatizada`, `reproducao-de-material`, `dados-de-produto`, `uso-nao-aprovado`); o validador recusa códigos desconhecidos. Regras completas: `docs/CURATION-POLICY.md`.

### Desempenho declarado pela marca (v1.4.5 — desativado na v1.5.0)

> **Desativado na v1.5.0.** Os dados continuam nas fichas de marca, mas o build retira o campo `performance` (e a revisão por campo correspondente) do catálogo publicado, e `tools/collect-performance.mjs` só roda com `--reativar`. O texto abaixo é histórico.

Campo opcional `performance` no registro de marca, informativo (não entra no vetor nem na afinidade):

```json
"performance": { "longevity": { "label": "Alta", "hoursUpTo": 8 }, "projection": { "label": "Moderada", "level": "moderada" } }
```

Exige `fieldReview.performance` aprovado; o validador recusa valores irreconhecíveis. `node tools/collect-performance.mjs [--aplicar]` lê só as páginas oficiais já guardadas em `private/coleta/cache` (hoje: Adel, bloco "Termômetro de fixação" e "Projeção"), ligando cada registro à página pelo endereço de origem. Rode-o de novo depois de recoletar a loja. No catálogo, o campo recebe `source: "marca"`.

### Base de relatos de desempenho (v1.4.6 — desativada na v1.5.0)

> **Desativada na v1.5.0.** A base `data/source/performance/relatos.json` (226 perfumes) é preservada, mas não é usada no catálogo nem na interface; `tools/performance-import.mjs` só roda com `--reativar`. Nenhuma pesquisa nova é feita. O texto abaixo é histórico.

`data/source/performance/relatos.json` — um item por perfume do catálogo, ligado pelo `id` (exemplo ilustrativo do formato):

```json
{ "id": "sc-dior-sauvage-eau-de-toilette", "brand": "Dior", "name": "Sauvage", "concentration": "eau-de-toilette",
  "longevity": [[6, 8], [8, 10], [12, null]], "projection": ["forte", "muito-forte"], "projectionDuration": [[2, 3], [2, 4]],
  "sources": [{ "url": "https://…", "type": "review" }], "researchedAt": "2026-12-11", "verification": "relatos-de-busca",
  "note": "versão Elixir excluída",
  "consolidated": { "longevity": { "min": 8, "max": 10 }, "projection": "forte", "projectionDuration": { "min": 2, "max": 3.5 },
                    "reports": { "longevity": 3, "projection": 2, "projectionDuration": 2 }, "consistency": "media" } }
```

`longevity` e `projectionDuration`: um par `[mín, máx]` de horas por relato (`máx = null` para "N horas ou mais"). `verification`: `relatos-de-busca` (números lidos nos resultados de busca das páginas citadas) ou `fontes-conferidas`. Só números e níveis; nenhum texto de avaliação. Não usar Fragrantica nem Parfumo.

Atualização: anote a pesquisa num arquivo privado (`private/desempenho/lote-AAAA-MM-DD.txt`, fora do Git), uma linha por perfume:

```
<id>|L:6-8,8-10,12+|P:forte,moderada|D:2-3,1-2|S:https://…,https://…|N:observação curta
```

e rode `node tools/performance-import.mjs private/desempenho/lote-*.txt` (recusa id inexistente, fonte proibida e valor inválido; recalcula o resumo consolidado) e `npm run build:catalog`. O build confere marca, nome e concentração de cada item e aplica: marca → relatos (por campo).

Coleta em lojas oficiais: `NODE_USE_ENV_PROXY=1 node tools/collect-store-facts.mjs --loja=<id> [--limite=N] [--depurar] [--aplicar]` ou `--todas`. Sem `--aplicar`, só mostra o resultado; com `--aplicar`, refaz os registros automáticos da mesma página e mantém os revisados à mão. Relatório em `private/coleta/` (fora do Git).

## Registros editoriais (`data/source/editorial/*.json`)

Formato simplificado com `family` e `dims`, mantido para usos futuros. Defina `"enabled": false` para desativar um arquivo. Os 8 registros preliminares de perfumaria nacional da v1.0 foram movidos para os arquivos por marca com status `pendente` e estão fora da produção.

## Scento Perfume Database (`data/source/scento/`)

Arquivos do repositório oficial: `perfumes.jsonl` (base), `perfumes.csv` (conferido linha a linha com o JSONL; só entrariam linhas ausentes), `houses.csv`, `materials.csv`, `datapackage.json` (versão lida pelo build) e `LICENSE`. Para atualizar, rode `npm run update:scento` ou o workflow manual "Atualizar catálogo".

## Taxonomia (`data/source/taxonomy-source.json`)

Fonte editável das dimensões, eixos do radar, famílias, palavras de caráter, famílias de matérias-primas, exceções por matéria-prima e traduções. O build gera `data/olfactory-taxonomy.json`.
