# Formato dos dados

## Registro interno (shards)

Campos ausentes são omitidos ou `null`. **Nunca** preencha um campo com suposição.

| Campo | Tipo | Observação |
|---|---|---|
| `id` | string | único; prefixo indica a origem (`sc-` Scento DB, `ed-` editorial, `im-` importação, `scento-api:` API, `manual:` usuário) |
| `name`, `brand` | string | obrigatórios |
| `aliases` | string[] | nomes alternativos (buscáveis) |
| `year`, `perfumers` | número, string[] | só quando verificados pela fonte |
| `concentration` | `eau-de-cologne` · `eau-de-toilette` · `eau-de-parfum` · `parfum` · `extrait` · `elixir` | |
| `category` | `arabe` · `designer` · `nicho` · `nacional` · `artesanal` · `contratipo` · `tradicional` · `outra` | da classificação da casa na fonte |
| `region`, `origin` | string | `oriente-medio`; país da casa |
| `audience` + `audienceSource` | `masculino`/`feminino` + `nome-comercial`/`editorial`/`fonte` | público sugerido; só quando declarado |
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
| `price` | string | faixa de preço; só se verificável (atualmente sempre ausente) |
| `popularity` | número | posição de popularidade na fonte (1 = mais conhecido) |
| `completeness` | 0–1 | completude dos dados |
| `vector` | string | vetor quantizado (base 36) — derivado |
| `source` | `{provider, sourceId, url, verifiedAt}` | identificador e link na fonte, data da verificação |
| `provenance` | `{type, status?}` | `fonte-licenciada` · `api-externa` · `editorial` · `usuario` · `importacao` |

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
price_range, popularity, provider, source_id, url, license, verified_at, provenance, provenance_note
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

Depois: `npm run build:catalog` e `npm test`.

## Registros editoriais (`data/source/editorial/*.json`)

Formato simplificado com `family` e `dims`. Defina `"enabled": false` para retirá-los. Os registros atuais de perfumaria nacional estão com `status: pending_review` e **não têm notas** — revise na comunicação oficial de cada marca antes de ampliar.

## Taxonomia (`data/source/taxonomy-source.json`)

Fonte editável das dimensões, eixos do radar, famílias, palavras de caráter, famílias de matérias-primas, exceções por matéria-prima e traduções. O build gera `data/olfactory-taxonomy.json`.
