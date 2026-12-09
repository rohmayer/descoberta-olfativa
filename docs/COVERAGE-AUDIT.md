# Auditoria de cobertura

> Gerado por `tools/coverage-audit.mjs` (roda em `npm run build:catalog`). Não edite à mão.

Duas amostras fixas, definidas antes da medição e nunca alteradas para melhorar resultados. Cada busca é medida na **base local**, em cada **fonte externa** (respostas reais, com a mesma regra de relevância do app) e no **combinado** — a busca completa do app, que só consulta as fontes externas quando a base local traz menos de 4 resultados.

Fontes externas: retrato de 2026-12-09 gravado por `npm run audit:live` (Scento Perfume API e 10ML Fragrance Index). As fontes externas são consultadas ao vivo pelo app; o número pode variar conforme elas crescem.

## Resumo

| Amostra | Itens | Base local | Scento Perfume API | 10ML Fragrance Index | Combinado | Meta 95% |
|---|---:|---:|---:|---:|---:|---|
| Amostra original — 100 perfumes populares no Brasil | 100 | 88.0% | 57.0% | 79.0% | 92.0% | **não atingida** |
| Amostra complementar — 200 itens equilibrados | 200 | 67.5% | 34.5% | 66.0% | 82.0% | **não atingida** |

## Amostra original — 100 perfumes populares no Brasil

Amostra: `data/source/coverage-sample-br.json` (versão 2026-12-09), 100 itens, definida antes da medição. **Meta: 95% encontrados.**

| Métrica | Base local | Scento Perfume API | 10ML Fragrance Index | Combinado (o que o visitante vê) |
|---|---:|---:|---:|---:|
| Encontrados | 88/100 (88.0%) | 57/100 (57.0%) | 79/100 (79.0%) | 92/100 (92.0%) |
| Encontrados em 1º lugar | 88/100 (88.0%) | 56/100 (56.0%) | 75/100 (75.0%) | 91/100 (91.0%) |
| Existe na fonte | 88/100 (88.0%) | 57/100 (57.0%) | 79/100 (79.0%) | 92/100 (92.0%) |
| Existe, mas a busca não trouxe | 0 | 0 | 0 | 0 |
| Sem o perfume, mas mostrou outros (irrelevantes) | 6 | 8 | 1 | 5 |
| Resultados externos descartados pela regra de relevância | — | 230 | 417 | — |

Ausências reais (o perfume não existe na base local nem nas respostas das fontes externas): **8/100**.

Buscas em que o visitante veria resultados sem o perfume procurado: "kaiak", "luna natura", "humor natura", "quasar", "far away avon". (Os resultados mostrados nesses casos contêm todas as palavras distintivas da busca, exatas ou com pequeno erro de digitação — por exemplo outra versão da mesma linha, a mesma fragrância sem concentração conhecida ou outra grafia do nome, como "Kalemat" —; não são substituições só pela marca ou por uma palavra genérica. Grafias diferentes não contam como encontradas.)

### Por segmento

| Segmento | Base local | Scento Perfume API | 10ML Fragrance Index | Combinado |
|---|---:|---:|---:|---:|
| designer | 57/61 (93.4%) | 37/61 (60.7%) | 54/61 (88.5%) | 59/61 (96.7%) |
| nicho | 16/16 (100.0%) | 13/16 (81.3%) | 16/16 (100.0%) | 16/16 (100.0%) |
| arabe | 8/10 (80.0%) | 7/10 (70.0%) | 9/10 (90.0%) | 10/10 (100.0%) |
| nacional | 7/13 (53.8%) | 0/13 (0.0%) | 0/13 (0.0%) | 7/13 (53.8%) |

### Por público

| Público | Base local | Scento Perfume API | 10ML Fragrance Index | Combinado |
|---|---:|---:|---:|---:|
| masculino | 38/44 (86.4%) | 20/44 (45.5%) | 31/44 (70.5%) | 40/44 (90.9%) |
| unissex | 16/18 (88.9%) | 14/18 (77.8%) | 17/18 (94.4%) | 17/18 (94.4%) |
| feminino | 34/38 (89.5%) | 23/38 (60.5%) | 31/38 (81.6%) | 35/38 (92.1%) |

### Completude dos perfumes encontrados

| Dado | Perfumes |
|---|---:|
| Com alguma nota | 92/92 (100.0%) |
| Com pirâmide completa | 72/92 (78.3%) |
| Com família olfativa | 79/92 (85.9%) |
| Com concentração | 74/92 (80.4%) |
| Com imagem autorizada | 6/92 (6.5%) |

### Por marca (marcas com 2 ou mais itens)

| Marca | Itens | Base local | Combinado |
|---|---:|---:|---:|
| Dior | 5 | 5 | 5 |
| Yves Saint Laurent | 5 | 5 | 5 |
| Lattafa | 5 | 4 | 5 |
| O Boticário | 5 | 4 | 4 |
| Rabanne | 4 | 4 | 4 |
| Carolina Herrera | 4 | 4 | 4 |
| Giorgio Armani | 4 | 4 | 4 |
| Natura | 4 | 1 | 1 |
| Chanel | 3 | 3 | 3 |
| Jean Paul Gaultier | 3 | 3 | 3 |
| Dolce&Gabbana | 3 | 2 | 3 |
| Azzaro | 2 | 2 | 2 |
| Prada | 2 | 2 | 2 |
| Givenchy | 2 | 2 | 2 |
| Ralph Lauren | 2 | 2 | 2 |
| Calvin Klein | 2 | 2 | 2 |
| Mugler | 2 | 2 | 2 |
| Parfums de Marly | 2 | 2 | 2 |
| Tom Ford | 2 | 2 | 2 |

## Amostra complementar — 200 itens equilibrados

Amostra: `data/source/coverage-sample-complementar.json` (versão 2026-12-09), 200 itens, definida antes da medição. **Meta: 95% encontrados.**

| Métrica | Base local | Scento Perfume API | 10ML Fragrance Index | Combinado (o que o visitante vê) |
|---|---:|---:|---:|---:|
| Encontrados | 135/200 (67.5%) | 69/200 (34.5%) | 132/200 (66.0%) | 164/200 (82.0%) |
| Encontrados em 1º lugar | 135/200 (67.5%) | 68/200 (34.0%) | 122/200 (61.0%) | 164/200 (82.0%) |
| Existe na fonte | 135/200 (67.5%) | 69/200 (34.5%) | 132/200 (66.0%) | 165/200 (82.5%) |
| Existe, mas a busca não trouxe | 0 | 0 | 0 | 1 |
| Sem o perfume, mas mostrou outros (irrelevantes) | 14 | 7 | 13 | 15 |
| Resultados externos descartados pela regra de relevância | — | 511 | 903 | — |

Ausências reais (o perfume não existe na base local nem nas respostas das fontes externas): **35/200**.

Buscas em que o visitante veria resultados sem o perfume procurado: "coffee man", "coffee woman", "glamour boticario", "biografia natura", "essencial oud", "kalimat arabian oud", "bleu de chanel edt", "bleu de chanel edp", "bleu de chanel parfum", "zara tobacco collection", "j'adore l'or", "memoir of a trespasser", "tommy hilfiger tommy", "comme des garcons 2", "dirham ard al zaafaran". (Os resultados mostrados nesses casos contêm todas as palavras distintivas da busca, exatas ou com pequeno erro de digitação — por exemplo outra versão da mesma linha, a mesma fragrância sem concentração conhecida ou outra grafia do nome, como "Kalemat" —; não são substituições só pela marca ou por uma palavra genérica. Grafias diferentes não contam como encontradas.)

### Por segmento

| Segmento | Base local | Scento Perfume API | 10ML Fragrance Index | Combinado |
|---|---:|---:|---:|---:|
| nacional | 15/25 (60.0%) | 0/25 (0.0%) | 0/25 (0.0%) | 15/25 (60.0%) |
| arabe | 17/25 (68.0%) | 8/25 (32.0%) | 19/25 (76.0%) | 22/25 (88.0%) |
| designer | 19/25 (76.0%) | 9/25 (36.0%) | 16/25 (64.0%) | 20/25 (80.0%) |
| nicho | 20/25 (80.0%) | 20/25 (80.0%) | 24/25 (96.0%) | 24/25 (96.0%) |
| recente | 20/25 (80.0%) | 13/25 (52.0%) | 16/25 (64.0%) | 23/25 (92.0%) |
| artesanal | 11/25 (44.0%) | 5/25 (20.0%) | 17/25 (68.0%) | 17/25 (68.0%) |
| popular | 22/25 (88.0%) | 10/25 (40.0%) | 22/25 (88.0%) | 23/25 (92.0%) |
| pouco-conhecido | 11/25 (44.0%) | 4/25 (16.0%) | 18/25 (72.0%) | 20/25 (80.0%) |

### Por público

| Público | Base local | Scento Perfume API | 10ML Fragrance Index | Combinado |
|---|---:|---:|---:|---:|
| masculino | 52/71 (73.2%) | 28/71 (39.4%) | 45/71 (63.4%) | 60/71 (84.5%) |
| compartilhado | 40/74 (54.1%) | 22/74 (29.7%) | 55/74 (74.3%) | 59/74 (79.7%) |
| feminino | 43/55 (78.2%) | 19/55 (34.5%) | 32/55 (58.2%) | 45/55 (81.8%) |

### Completude dos perfumes encontrados

| Dado | Perfumes |
|---|---:|
| Com alguma nota | 161/165 (97.6%) |
| Com pirâmide completa | 135/165 (81.8%) |
| Com família olfativa | 131/165 (79.4%) |
| Com concentração | 121/165 (73.3%) |
| Com imagem autorizada | 3/165 (1.8%) |

### Por marca (marcas com 2 ou mais itens)

| Marca | Itens | Base local | Combinado |
|---|---:|---:|---:|
| O Boticário | 14 | 9 | 9 |
| Lattafa | 10 | 7 | 10 |
| Natura | 8 | 5 | 5 |
| Chanel | 7 | 3 | 3 |
| Dior | 6 | 5 | 5 |
| French Avenue | 4 | 1 | 3 |
| Versace | 4 | 4 | 4 |
| Zara | 4 | 1 | 2 |
| Parfums de Marly | 4 | 4 | 4 |
| Yves Saint Laurent | 4 | 2 | 4 |
| Rabanne | 4 | 4 | 4 |
| Armaf | 3 | 3 | 3 |
| Afnan | 3 | 2 | 3 |
| Rasasi | 3 | 3 | 3 |
| Hugo Boss | 3 | 3 | 3 |
| Valentino | 3 | 3 | 3 |
| Lancôme | 3 | 2 | 2 |
| Amouage | 3 | 1 | 2 |
| Xerjoff | 3 | 3 | 3 |
| Jean Paul Gaultier | 3 | 3 | 3 |
| Zoologist | 3 | 3 | 3 |
| Bvlgari | 3 | 2 | 3 |
| Al Haramain | 2 | 1 | 2 |
| Prada | 2 | 2 | 2 |
| Hermès | 2 | 2 | 2 |
| Burberry | 2 | 2 | 2 |
| Chloé | 2 | 2 | 2 |
| Carolina Herrera | 2 | 2 | 2 |
| Creed | 2 | 2 | 2 |
| Maison Francis Kurkdjian | 2 | 2 | 2 |
| Kilian | 2 | 2 | 2 |
| Giorgio Armani | 2 | 2 | 2 |
| Imaginary Authors | 2 | 0 | 1 |
| D.S. & Durga | 2 | 1 | 1 |
| Commodity | 2 | 0 | 2 |
| Kerosene | 2 | 0 | 0 |

## Curadoria externa

Buscas das amostras cobertas por registros de lotes de curadoria externa (revisão por campo, docs/CURATION-POLICY.md). Os registros incorporados já entram na medição acima.

| Lote | Amostra | Buscas cobertas |
|---|---|---|
| lote-01 | `coverage-sample-br.json` | 1 (club 6 eudora) |
| lote-01 | `coverage-sample-complementar.json` | 6 (egeo bomb black, effervescent, voux turquoise, vulcan black friday, rayhaan terra, zara red temptation) |
| lote-02-nacionais | `coverage-sample-br.json` | 7 (kaiak, essencial natura, malbec, egeo dolce, lily boticario, zaad, club 6 eudora) |
| lote-02-nacionais | `coverage-sample-complementar.json` | 15 (egeo bomb black, malbec gold, malbec ultra bleu, floratta red, arbo boticario, natura homem, kaiak aventura, una natura, imensi eudora, egeo vanilla vibe, zaad mondo, lily absolu, luna absoluta, kriska natura, quasar brave) |

## Catálogo local publicado

| Métrica | Valor |
|---|---:|
| Fragrâncias | 3802 |
| Marcas | 265 |
| Com pirâmide completa (saída, coração e fundo) | 2861/3802 (75.2%) |
| Com alguma nota | 3281/3802 (86.3%) |
| Com família olfativa conhecida | 2326/3802 (61.2%) |
| Com concentração conhecida | 2055/3802 (54.1%) |
| Com dados olfativos suficientes (completude ≥ 0,6, o limite usado pelo algoritmo) | 1915/3802 (50.4%) |
| Com imagem autorizada | 19 |
| Com ano ≥ 2022 conhecido (lançamentos recentes) | 52 |

| Origem do registro | Perfumes |
|---|---:|
| catálogo por marca | 1614 |
| scento-db | 1477 |
| fragrance-hunter | 590 |
| wikidata | 121 |

| Categoria | Perfumes |
|---|---:|
| nacional | 1227 |
| designer | 851 |
| arabe | 771 |
| nicho | 678 |
| outra | 170 |
| tradicional | 94 |
| artesanal | 11 |

## Itens

### Itens — Amostra original — 100 perfumes populares no Brasil

| Busca | Esperado | Segmento | Local | Scento Perfume API | 10ML Fragrance Index | Combinado |
|---|---|---|---:|---:|---:|---|
| sauvage | Sauvage — Dior (eau-de-toilette) | designer | 1º | não | 2º | 1º (local) |
| sauvage elixir | Sauvage Elixir — Dior | designer | 1º | 1º | 1º | 1º (local) |
| bleu de chanel | Bleu de Chanel — Chanel | designer | 1º | não | não | 1º (local) |
| 1 million | 1 Million — Rabanne | designer | 1º | 1º | 1º | 1º (local) |
| invictus | Invictus — Rabanne | designer | 1º | 1º | 1º | 1º (local) |
| 212 vip men | 212 VIP Men — Carolina Herrera | designer | 1º | não | 1º | 1º (local) |
| bad boy | Bad Boy — Carolina Herrera | designer | 1º | não | 1º | 1º (local) |
| acqua di gio | Acqua di Giò — Giorgio Armani | designer | 1º | 1º | 4º | 1º (local) |
| armani code | Armani Code — Giorgio Armani | designer | 1º | 1º | 3º | 1º (local) |
| le male | Le Male — Jean Paul Gaultier | designer | 1º | 1º | não | 1º (local) |
| le male elixir | Le Male Elixir — Jean Paul Gaultier | designer | 1º | 1º | 1º | 1º (local) |
| eros versace | Eros — Versace | designer | 1º | 1º | 1º | 1º (local) |
| light blue pour homme | Light Blue Pour Homme — Dolce&Gabbana | designer | não | não | 1º | 1º (10ML Fragrance Index) |
| the one for men | The One for Men — Dolce&Gabbana | designer | 1º | não | não | 1º (local) |
| boss bottled | Boss Bottled — Hugo Boss | designer | 1º | 1º | 1º | 1º (local) |
| azzaro chrome | Chrome — Azzaro | designer | 1º | 1º | 1º | 1º (local) |
| the most wanted | The Most Wanted — Azzaro | designer | 1º | 1º | 2º | 1º (local) |
| luna rossa carbon | Luna Rossa Carbon — Prada | designer | 1º | 1º | 1º | 1º (local) |
| ysl y | Y — Yves Saint Laurent | designer | 1º | 1º | 1º | 1º (local) |
| la nuit de l'homme | La Nuit de L'Homme — Yves Saint Laurent | designer | 1º | 1º | 1º | 1º (local) |
| gentleman givenchy | Gentleman — Givenchy | designer | 1º | não | 1º | 1º (local) |
| montblanc legend | Legend — Montblanc | designer | 1º | não | 1º | 1º (local) |
| polo blue | Polo Blue — Ralph Lauren | designer | 1º | não | 1º | 1º (local) |
| l.12.12 blanc | L.12.12 Blanc — Lacoste | designer | 1º | não | 1º | 1º (local) |
| ck one | CK One — Calvin Klein | designer | 1º | 1º | 1º | 1º (local) |
| only the brave | Only the Brave — Diesel | designer | 1º | não | 1º | 1º (local) |
| aqva pour homme | Aqva Pour Homme — Bvlgari | designer | 1º | não | 1º | 1º (local) |
| blue seduction | Blue Seduction — Antonio Banderas | designer | não | não | não | não encontrado |
| ferrari black | Ferrari Black — Ferrari | designer | não | não | não | não encontrado |
| polo red | Polo Red — Ralph Lauren | designer | 1º | 1º | 1º | 1º (local) |
| la vie est belle | La Vie Est Belle — Lancôme | designer | 1º | 1º | 1º | 1º (local) |
| good girl | Good Girl — Carolina Herrera | designer | 1º | 1º | 1º | 1º (local) |
| 212 vip rose | 212 VIP Rosé — Carolina Herrera | designer | 1º | não | 1º | 1º (local) |
| olympea | Olympéa — Rabanne | designer | 1º | 1º | 1º | 1º (local) |
| lady million | Lady Million — Rabanne | designer | 1º | não | 1º | 1º (local) |
| j'adore | J'adore — Dior | designer | 1º | 1º | 1º | 1º (local) |
| miss dior | Miss Dior — Dior | designer | 1º | 3º | 1º | 1º (local) |
| coco mademoiselle | Coco Mademoiselle — Chanel | designer | 1º | não | não | 1º (local) |
| chanel n5 | Nº 5 — Chanel | designer | 1º | não | não | 1º (local) |
| libre ysl | Libre — Yves Saint Laurent | designer | 1º | 1º | 1º | 1º (local) |
| black opium | Black Opium — Yves Saint Laurent | designer | 1º | 1º | 1º | 1º (local) |
| mon paris | Mon Paris — Yves Saint Laurent | designer | 1º | 1º | 1º | 1º (local) |
| si armani | Sì — Giorgio Armani | designer | 1º | não | 1º | 1º (local) |
| my way | My Way — Giorgio Armani | designer | 1º | não | 1º | 1º (local) |
| gucci bloom | Bloom — Gucci | designer | 1º | 1º | 1º | 1º (local) |
| alien mugler | Alien — Mugler | designer | 1º | 1º | 1º | 1º (local) |
| angel mugler | Angel — Mugler | designer | 1º | 1º | 1º | 1º (local) |
| flowerbomb | Flowerbomb — Viktor&Rolf | designer | 1º | não | 1º | 1º (local) |
| light blue | Light Blue — Dolce&Gabbana | designer | 1º | não | 1º | 1º (local) |
| burberry her | Her — Burberry | designer | 1º | 1º | 1º | 1º (local) |
| daisy marc jacobs | Daisy — Marc Jacobs | designer | 1º | 1º | 1º | 1º (local) |
| euphoria | Euphoria — Calvin Klein | designer | 1º | 1º | 1º | 1º (local) |
| flower by kenzo | Flower by Kenzo — Kenzo | designer | 1º | não | 1º | 1º (local) |
| l'interdit | L'Interdit — Givenchy | designer | 1º | 1º | 1º | 1º (local) |
| scandal | Scandal — Jean Paul Gaultier | designer | 1º | 1º | 1º | 1º (local) |
| born in roma donna | Donna Born in Roma — Valentino | designer | 1º | 1º | 1º | 1º (local) |
| paradoxe | Paradoxe — Prada | designer | 1º | 1º | 1º | 1º (local) |
| cloud ariana grande | Cloud — Ariana Grande | designer | 1º | 1º | 1º | 1º (local) |
| fantasy britney | Fantasy — Britney Spears | designer | não | não | 1º | 1º (10ML Fragrance Index) |
| aventus | Aventus — Creed | nicho | 1º | 1º | 1º | 1º (local) |
| layton | Layton — Parfums de Marly | nicho | 1º | 1º | 1º | 1º (local) |
| delina | Delina — Parfums de Marly | nicho | 1º | 1º | 1º | 1º (local) |
| baccarat rouge 540 | Baccarat Rouge 540 — Maison Francis Kurkdjian | nicho | 1º | 1º | 1º | 1º (local) |
| naxos | 1861 Naxos — Xerjoff | nicho | 1º | não | 1º | 1º (10ML Fragrance Index) |
| hacivat | Hacivat — Nishane | nicho | 1º | 1º | 1º | 1º (local) |
| interlude man | Interlude Man — Amouage | nicho | 1º | não | 1º | 1º (local) |
| tobacco vanille | Tobacco Vanille — Tom Ford | nicho | 1º | 1º | 1º | 1º (local) |
| oud wood | Oud Wood — Tom Ford | nicho | 1º | 1º | 1º | 1º (local) |
| santal 33 | Santal 33 — Le Labo | nicho | 1º | 1º | 1º | 1º (local) |
| gypsy water | Gypsy Water — Byredo | nicho | 1º | 1º | 1º | 1º (local) |
| angels share | Angels' Share — Kilian Paris | nicho | 1º | 1º | 1º | 1º (local) |
| oud for greatness | Oud for Greatness — Initio Parfums Prives | nicho | 1º | 1º | 1º | 1º (local) |
| red tobacco | Red Tobacco — Mancera | nicho | 1º | 1º | 1º | 1º (local) |
| intense cafe | Intense Cafe — Montale | nicho | 1º | 1º | 1º | 1º (local) |
| wood sage sea salt | Wood Sage & Sea Salt — Jo Malone London | nicho | 1º | não | 1º | 1º (local) |
| khamrah | Khamrah — Lattafa | arabe | 1º | 1º | 1º | 1º (local) |
| khamrah qahwa | Khamrah Qahwa — Lattafa | arabe | 1º | 1º | 1º | 1º (local) |
| asad lattafa | Asad — Lattafa | arabe | 1º | 1º | 1º | 1º (local) |
| yara | Yara — Lattafa | arabe | 1º | 1º | 1º | 1º (local) |
| club de nuit intense man | Club de Nuit Intense Man — Armaf | arabe | 1º | 1º | 1º | 1º (local) |
| 9pm afnan | 9 PM — Afnan | arabe | 1º | não | não | 2º (local) |
| amber oud gold | Amber Oud Gold Edition — Al Haramain | arabe | 1º | 1º | 1º | 1º (local) |
| hawas | Hawas — Rasasi | arabe | não | não | 1º | 1º (10ML Fragrance Index) |
| liquid brun | Liquid Brun — French Avenue | arabe | 1º | 1º | 1º | 1º (local) |
| oud for glory | Bade'e Al Oud Oud for Glory — Lattafa | arabe | não | não | 1º | 1º (10ML Fragrance Index) |
| kaiak | Kaiak — Natura | nacional | não | não | não | não (mostrou 8) |
| essencial natura | Essencial — Natura | nacional | 1º | não | não | 1º (local) |
| luna natura | Luna — Natura | nacional | não | não | não | não (mostrou 8) |
| humor natura | Humor — Natura | nacional | não | não | não | não (mostrou 8) |
| malbec | Malbec — O Boticário | nacional | 1º | não | não | 1º (local) |
| egeo dolce | Egeo Dolce — O Boticário | nacional | 1º | não | não | 1º (local) |
| lily boticario | Lily — O Boticário | nacional | 1º | não | não | 1º (local) |
| quasar | Quasar — O Boticário | nacional | não | não | não | não (mostrou 6) |
| zaad | Zaad — O Boticário | nacional | 1º | não | não | 1º (local) |
| far away avon | Far Away — Avon | nacional | não | não | não | não (mostrou 8) |
| club 6 eudora | Club 6 — Eudora | nacional | 1º | não | não | 1º (local) |
| cumaru instinto | Deo Colônia Cumaru Instinto — L'Occitane au Brésil | nacional | 1º | não | não | 1º (local) |
| granado pink | Pink — Granado | nacional | não | não | não | não encontrado |
| hypnotic poison | Hypnotic Poison — Dior | designer | 1º | 1º | 1º | 1º (local) |
| shalimar | Shalimar — Guerlain | designer | 1º | 1º | 1º | 1º (local) |

### Itens — Amostra complementar — 200 itens equilibrados

| Busca | Esperado | Segmento | Local | Scento Perfume API | 10ML Fragrance Index | Combinado |
|---|---|---|---:|---:|---:|---|
| egeo bomb black | Egeo Bomb Black — O Boticário | nacional | 1º | não | não | 1º (local) |
| effervescent | Effervescent — LAB 8 | nacional | 1º | não | não | 1º (local) |
| voux turquoise | Voux Turquoise — marca não identificada | nacional | 1º | não | não | 1º (local) |
| malbec gold | Malbec Gold — O Boticário | nacional | 1º | não | não | 1º (local) |
| malbec ultra bleu | Malbec Ultra Bleu — O Boticário | nacional | 1º | não | não | 1º (local) |
| coffee man | Coffee Man — O Boticário | nacional | não | não | não | não (mostrou 5) |
| coffee woman | Coffee Woman — O Boticário | nacional | não | não | não | não (mostrou 8) |
| floratta red | Floratta Red — O Boticário | nacional | 1º | não | não | 1º (local) |
| glamour boticario | Glamour — O Boticário | nacional | não | não | não | não (mostrou 6) |
| arbo boticario | Arbo — O Boticário | nacional | 1º | não | não | 1º (local) |
| natura homem | Homem — Natura | nacional | 1º | não | não | 1º (local) |
| kaiak aventura | Kaiak Aventura — Natura | nacional | 1º | não | não | 1º (local) |
| ekos castanha | Ekos Castanha — Natura | nacional | não | não | não | não encontrado |
| una natura | Una — Natura | nacional | 1º | não | não | 1º (local) |
| biografia natura | Biografia — Natura | nacional | não | não | não | não (mostrou 5) |
| essencial oud | Essencial Oud — Natura | nacional | não | não | não | não (mostrou 5) |
| imensi eudora | Imensi — Eudora | nacional | 1º | não | não | 1º (local) |
| egeo vanilla vibe | Egeo Vanilla Vibe — O Boticário | nacional | 1º | não | não | 1º (local) |
| granado bebe | Bebê — Granado | nacional | não | não | não | não encontrado |
| phebo lima da persia | Lima da Pérsia — Phebo | nacional | não | não | não | não encontrado |
| nativa spa | Nativa SPA — O Boticário | nacional | não | não | não | não encontrado |
| zaad mondo | Zaad Mondo — O Boticário | nacional | 1º | não | não | 1º (local) |
| lily absolu | Lily Absolu — O Boticário | nacional | 1º | não | não | 1º (local) |
| quasar evolution | Quasar Evolution — O Boticário | nacional | não | não | não | não encontrado |
| luna absoluta | Luna Absoluta — Natura | nacional | 1º | não | não | 1º (local) |
| vulcan feu | Vulcan Feu — French Avenue | arabe | não | não | 1º | 1º (10ML Fragrance Index) |
| vulcan baie | Vulcan Baie — French Avenue | arabe | não | não | 1º | 1º (10ML Fragrance Index) |
| vulcan sable | Vulcan Sable — French Avenue | arabe | não | não | não | não encontrado |
| vulcan black friday | Vulcan Black Friday — French Avenue | arabe | 1º | não | não | 1º (local) |
| rayhaan terra | Terra — Rayhaan | arabe | 1º | não | não | 1º (local) |
| queen of arabia | Queen of Arabia — Lattafa | arabe | não | não | 1º | 1º (10ML Fragrance Index) |
| king of arabia | King of Arabia — Lattafa | arabe | não | não | 1º | 1º (10ML Fragrance Index) |
| badee al oud sublime | Badee Al Oud Sublime — Lattafa | arabe | 1º | não | 1º | 1º (local) |
| fakhar black | Fakhar Black — Lattafa | arabe | 1º | 1º | 1º | 1º (local) |
| ana abiyedh | Ana Abiyedh — Lattafa | arabe | 1º | 1º | 2º | 1º (local) |
| eclaire lattafa | Eclaire — Lattafa | arabe | 1º | 1º | 1º | 1º (local) |
| his confession | His Confession — Lattafa | arabe | 1º | 1º | 1º | 1º (local) |
| odyssey mandarin sky | Odyssey Mandarin Sky — Armaf | arabe | 1º | 1º | 1º | 1º (local) |
| club de nuit woman | Club de Nuit Woman — Armaf | arabe | 1º | 1º | 2º | 1º (local) |
| club de nuit milestone | Club de Nuit Milestone — Armaf | arabe | 1º | 1º | 1º | 1º (local) |
| supremacy silver | Supremacy Silver — Afnan | arabe | 1º | não | 1º | 1º (local) |
| turathi blue | Turathi Blue — Afnan | arabe | 1º | 1º | 1º | 1º (local) |
| hawas for her | Hawas for Her — Rasasi | arabe | 1º | não | 1º | 1º (local) |
| shuhrah | Shuhrah — Rasasi | arabe | 1º | não | não | 1º (local) |
| amber oud ruby | Amber Oud Ruby Edition — Al Haramain | arabe | 1º | não | 1º | 1º (local) |
| l'aventure al haramain | L'Aventure — Al Haramain | arabe | não | não | 1º | 1º (10ML Fragrance Index) |
| kalimat arabian oud | Kalimat — Arabian Oud | arabe | não | não | não | não (mostrou 2) |
| shaghaf oud | Shaghaf Oud — Swiss Arabian | arabe | 1º | não | 1º | 1º (local) |
| philos pura | Philos Pura — Maison Alhambra | arabe | não | não | não | não encontrado |
| yara moi | Yara Moi — Lattafa | arabe | 1º | não | 1º | 1º (local) |
| bleu de chanel edt | Bleu de Chanel — Chanel (eau-de-toilette) | designer | não | não | não | não (mostrou 1) |
| bleu de chanel edp | Bleu de Chanel — Chanel (eau-de-parfum) | designer | não | não | não | não (mostrou 1) |
| bleu de chanel parfum | Bleu de Chanel — Chanel (parfum) | designer | não | não | não | não (mostrou 1) |
| allure homme sport | Allure Homme Sport — Chanel | designer | 1º | não | não | 1º (local) |
| chance eau tendre | Chance Eau Tendre — Chanel | designer | 1º | não | não | 1º (local) |
| dior homme intense | Dior Homme Intense — Dior | designer | 1º | 1º | 1º | 1º (local) |
| fahrenheit | Fahrenheit — Dior | designer | 1º | 1º | 1º | 1º (local) |
| boss the scent | Boss The Scent — Hugo Boss | designer | 1º | 1º | 1º | 1º (local) |
| spicebomb | Spicebomb — Viktor&Rolf | designer | 1º | não | 1º | 1º (local) |
| born in roma uomo | Uomo Born in Roma — Valentino | designer | 1º | não | 1º | 1º (local) |
| stronger with you | Stronger With You — Emporio Armani | designer | 1º | não | 1º | 1º (local) |
| prada l'homme | L'Homme — Prada | designer | 1º | 1º | 2º | 1º (local) |
| dylan blue | Dylan Blue — Versace | designer | 1º | não | não | 1º (local) |
| terre d'hermes | Terre d'Hermès — Hermès | designer | 1º | não | 1º | 1º (local) |
| twilly hermes | Twilly d'Hermès — Hermès | designer | 1º | 1º | 1º | 1º (local) |
| idole lancome | Idôle — Lancôme | designer | 1º | 1º | 1º | 1º (local) |
| burberry goddess | Goddess — Burberry | designer | 1º | 1º | 1º | 1º (local) |
| bright crystal | Bright Crystal — Versace | designer | 1º | não | 1º | 1º (local) |
| chloe eau de parfum | Chloé — Chloé | designer | 1º | 1º | 1º | 1º (local) |
| good girl supreme | Good Girl Supreme — Carolina Herrera | designer | 1º | não | 1º | 1º (local) |
| alien goddess | Alien Goddess — Mugler | designer | 1º | 1º | 1º | 1º (local) |
| zara red temptation | Red Temptation — Zara | designer | 1º | não | não | 1º (local) |
| zara vibrant leather | Vibrant Leather — Zara | designer | não | não | 1º | 1º (10ML Fragrance Index) |
| zara tobacco collection | Tobacco Collection — Zara | designer | não | não | não | não (mostrou 1) |
| zara gardenia | Gardenia — Zara | designer | não | não | não | não encontrado |
| amouage outlands | Outlands — Amouage | nicho | não | não | 1º | 1º (10ML Fragrance Index) |
| interlude woman | Interlude Woman — Amouage | nicho | não | não | não | não encontrado |
| reflection man | Reflection Man — Amouage | nicho | 1º | 1º | 1º | 1º (local) |
| erba pura | Erba Pura — Xerjoff | nicho | 1º | 1º | 1º | 1º (local) |
| alexandria ii | Alexandria II — Xerjoff | nicho | 1º | 1º | 1º | 1º (local) |
| ani nishane | Ani — Nishane | nicho | 1º | 1º | 1º | 1º (local) |
| silver mountain water | Silver Mountain Water — Creed | nicho | 1º | 1º | 1º | 1º (local) |
| green irish tweed | Green Irish Tweed — Creed | nicho | 1º | 1º | 1º | 1º (local) |
| herod | Herod — Parfums de Marly | nicho | 1º | 1º | 1º | 1º (local) |
| pegasus | Pegasus — Parfums de Marly | nicho | 1º | 1º | 1º | 1º (local) |
| valaya | Valaya — Parfums de Marly | nicho | 1º | 1º | 1º | 1º (local) |
| oud satin mood | Oud Satin Mood — Maison Francis Kurkdjian | nicho | 1º | 1º | 1º | 1º (local) |
| grand soir | Grand Soir — Maison Francis Kurkdjian | nicho | 1º | 1º | 1º | 1º (local) |
| side effect initio | Side Effect — Initio | nicho | 1º | 1º | 1º | 1º (local) |
| kirke | Kirke — Tiziana Terenzi | nicho | 1º | 1º | 1º | 1º (local) |
| love don't be shy | Love, Don't Be Shy — Kilian | nicho | 1º | 1º | 1º | 1º (local) |
| good girl gone bad | Good Girl Gone Bad — Kilian | nicho | 1º | 1º | 1º | 1º (local) |
| mojave ghost | Mojave Ghost — Byredo | nicho | 1º | 1º | 1º | 1º (local) |
| another 13 | Another 13 — Le Labo | nicho | 1º | 1º | 1º | 1º (local) |
| lost cherry | Lost Cherry — Tom Ford | nicho | 1º | 1º | 1º | 1º (local) |
| cedrat boise | Cedrat Boisé — Mancera | nicho | 1º | 1º | 1º | 1º (local) |
| black aoud | Black Aoud — Montale | nicho | 1º | 1º | 1º | 1º (local) |
| gris charnel | Gris Charnel — BDK Parfums | nicho | não | não | 1º | 1º (10ML Fragrance Index) |
| mercurial cashmere | Mercurial Cashmere — Electimuss | nicho | não | não | 1º | 1º (10ML Fragrance Index) |
| hibiscus mahajad | Hibiscus Mahajád — Maison Crivelli | nicho | não | não | 1º | 1º (10ML Fragrance Index) |
| y elixir | Y Elixir — Yves Saint Laurent | recente | não | não | 1º | 1º (10ML Fragrance Index) |
| myslf | MYSLF — Yves Saint Laurent | recente | 1º | 1º | 1º | 1º (local) |
| libre flowers & flames | Libre Flowers & Flames — Yves Saint Laurent | recente | 1º | não | não | 1º (local) |
| the most wanted parfum | The Most Wanted Parfum — Azzaro | recente | 1º | 1º | não | 1º (local) |
| phantom parfum | Phantom Parfum — Rabanne | recente | 1º | 1º | 3º | 1º (local) |
| invictus victory elixir | Invictus Victory Elixir — Rabanne | recente | 1º | 1º | 1º | 1º (local) |
| 1 million royal | 1 Million Royal — Rabanne | recente | 1º | não | 1º | 1º (local) |
| fame rabanne | Fame — Rabanne | recente | 1º | 1º | 1º | 1º (local) |
| good girl blush | Good Girl Blush — Carolina Herrera | recente | 1º | 1º | 1º | 1º (local) |
| la vie est belle l'elixir | La Vie Est Belle L'Elixir — Lancôme | recente | não | não | não | não encontrado |
| miss dior parfum | Miss Dior Parfum — Dior | recente | 1º | 1º | não | 1º (local) |
| j'adore l'or | J'adore L'Or — Dior | recente | não | não | não | não (mostrou 1) |
| eros energy | Eros Energy — Versace | recente | 1º | não | 1º | 1º (local) |
| le beau paradise garden | Le Beau Paradise Garden — Jean Paul Gaultier | recente | 1º | 1º | não | 1º (local) |
| gaultier divine | Gaultier Divine — Jean Paul Gaultier | recente | 1º | 1º | não | 1º (local) |
| boss bottled elixir | Boss Bottled Elixir — Hugo Boss | recente | 1º | 1º | 1º | 1º (local) |
| acqua di gio parfum | Acqua di Giò Parfum — Giorgio Armani | recente | 1º | 1º | não | 1º (local) |
| khamrah dukhan | Khamrah Dukhan — Lattafa | recente | 1º | não | 1º | 1º (local) |
| asad bourbon | Asad Bourbon — Lattafa | recente | não | não | 1º | 1º (10ML Fragrance Index) |
| hawas ice | Hawas Ice — Rasasi | recente | 1º | não | 1º | 1º (local) |
| 9am dive | 9am Dive — Afnan | recente | não | não | 1º | 1º (10ML Fragrance Index) |
| erba gold | Erba Gold — Xerjoff | recente | 1º | não | 1º | 1º (local) |
| althair | Althair — Parfums de Marly | recente | 1º | não | 1º | 1º (local) |
| born in roma coral fantasy | Born in Roma Coral Fantasy — Valentino | recente | 1º | 2º | não | 1º (local) |
| paradoxe intense | Paradoxe Intense — Prada | recente | 1º | 1º | 1º | 1º (local) |
| memoir of a trespasser | Memoir of a Trespasser — Imaginary Authors | artesanal | não | não | não | não (mostrou 1) |
| a city on fire | A City on Fire — Imaginary Authors | artesanal | não | não | 1º | 1º (10ML Fragrance Index) |
| zoologist bat | Bat — Zoologist | artesanal | 1º | 1º | 1º | 1º (local) |
| tyrannosaurus rex zoologist | Tyrannosaurus Rex — Zoologist | artesanal | 1º | não | 1º | 1º (local) |
| hummingbird zoologist | Hummingbird — Zoologist | artesanal | 1º | não | 1º | 1º (local) |
| i don't know what | I Don't Know What — D.S. & Durga | artesanal | não | não | não | não encontrado |
| debaser | Debaser — D.S. & Durga | artesanal | 1º | não | 2º | 1º (local) |
| commodity book | Book — Commodity | artesanal | não | não | 1º | 1º (10ML Fragrance Index) |
| commodity moss | Moss — Commodity | artesanal | não | não | 1º | 1º (10ML Fragrance Index) |
| unknown pleasures kerosene | Unknown Pleasures — Kerosene | artesanal | não | não | não | não encontrado |
| followed kerosene | Followed — Kerosene | artesanal | não | não | não | não encontrado |
| akro night | Night — Akro | artesanal | não | não | não | não encontrado |
| dirty grass heretic | Dirty Grass — Heretic | artesanal | não | não | não | não encontrado |
| missing person phlur | Missing Person — Phlur | artesanal | 1º | não | 1º | 1º (local) |
| gallivant istanbul | Istanbul — Gallivant | artesanal | não | não | não | não encontrado |
| ellis brooklyn myth | Myth — Ellis Brooklyn | artesanal | 1º | não | 1º | 1º (local) |
| henry rose torn | Torn — Henry Rose | artesanal | não | não | 1º | 1º (10ML Fragrance Index) |
| black afgano | Black Afgano — Nasomatto | artesanal | 1º | 1º | 1º | 1º (local) |
| megamare | Megamare — Orto Parisi | artesanal | 1º | 1º | 1º | 1º (local) |
| mango skin | Mango Skin — Vilhelm Parfumerie | artesanal | 1º | 1º | 1º | 1º (local) |
| not a perfume | Not a Perfume — Juliette Has a Gun | artesanal | 1º | 1º | 1º | 1º (local) |
| bois de balincourt | No.04 Bois de Balincourt — Maison Louis Marie | artesanal | não | não | 1º | 1º (10ML Fragrance Index) |
| wonderland peony | Wonderland Peony — Floral Street | artesanal | não | não | não | não encontrado |
| cheirosa 62 | Cheirosa 62 — Sol de Janeiro | artesanal | 1º | não | 1º | 1º (local) |
| montecristo masque | Montecristo — Masque Milano | artesanal | não | não | 1º | 1º (10ML Fragrance Index) |
| acqua di parma colonia | Colonia — Acqua di Parma | popular | 1º | 1º | 1º | 1º (local) |
| english pear freesia | English Pear & Freesia — Jo Malone London | popular | 1º | não | 1º | 1º (local) |
| chanel chance | Chance — Chanel | popular | 1º | não | não | 1º (local) |
| coco noir | Coco Noir — Chanel | popular | não | não | não | não encontrado |
| dior homme | Dior Homme — Dior | popular | 1º | 1º | 1º | 1º (local) |
| eternity calvin klein | Eternity — Calvin Klein | popular | 1º | 1º | 1º | 1º (local) |
| cool water | Cool Water — Davidoff | popular | 1º | 1º | 1º | 1º (local) |
| acqua di gioia | Acqua di Gioia — Giorgio Armani | popular | 1º | não | 1º | 1º (local) |
| burberry touch for men | Touch for Men — Burberry | popular | 1º | não | 1º | 1º (local) |
| versace pour homme | Versace Pour Homme — Versace | popular | 1º | não | 1º | 1º (local) |
| man in black | Man in Black — Bvlgari | popular | 1º | 1º | 1º | 1º (local) |
| omnia crystalline | Omnia Crystalline — Bvlgari | popular | 1º | não | 1º | 1º (local) |
| pleasures estee lauder | Pleasures — Estée Lauder | popular | 1º | não | 1º | 1º (local) |
| tresor | Trésor — Lancôme | popular | 1º | 1º | 1º | 1º (local) |
| opium ysl | Opium — Yves Saint Laurent | popular | não | não | 2º | 1º (10ML Fragrance Index) |
| poison dior | Poison — Dior | popular | 1º | não | 1º | 1º (local) |
| kenzo homme | Kenzo Homme — Kenzo | popular | 1º | não | não | 1º (local) |
| l'eau d'issey | L'Eau d'Issey — Issey Miyake | popular | 1º | 1º | 1º | 1º (local) |
| the only one | The Only One — Dolce&Gabbana | popular | 1º | não | 1º | 1º (local) |
| valentina | Valentina — Valentino | popular | 1º | não | 2º | 1º (local) |
| nina ricci nina | Nina — Nina Ricci | popular | 1º | não | 4º | 1º (local) |
| chloe nomade | Nomade — Chloé | popular | 1º | 1º | 1º | 1º (local) |
| boss bottled night | Boss Bottled Night — Hugo Boss | popular | 1º | 1º | 1º | 1º (local) |
| tommy hilfiger tommy | Tommy — Tommy Hilfiger | popular | não | não | 5º | não (mostrou 4) |
| scandal pour homme | Scandal Pour Homme — Jean Paul Gaultier | popular | 1º | 1º | 1º | 1º (local) |
| encre noire | Encre Noire — Lalique | pouco-conhecido | não | não | 1º | 1º (10ML Fragrance Index) |
| rochas moustache | Moustache — Rochas | pouco-conhecido | não | não | 1º | 1º (10ML Fragrance Index) |
| guerlain vetiver | Vetiver — Guerlain | pouco-conhecido | 1º | 1º | 1º | 1º (local) |
| pour un homme de caron | Pour un Homme de Caron — Caron | pouco-conhecido | 1º | não | 1º | 1º (local) |
| bvlgari black | Black — Bvlgari | pouco-conhecido | não | não | 2º | 1º (10ML Fragrance Index) |
| comme des garcons 2 | 2 — Comme des Garçons | pouco-conhecido | não | não | não | não (mostrou 1) |
| chergui | Chergui — Serge Lutens | pouco-conhecido | não | não | 1º | 1º (10ML Fragrance Index) |
| timbuktu | Timbuktu — L'Artisan Parfumeur | pouco-conhecido | não | não | 1º | 1º (10ML Fragrance Index) |
| philosykos | Philosykos — Diptyque | pouco-conhecido | 1º | 1º | 1º | 1º (local) |
| you or someone like you | You or Someone Like You — Etat Libre d'Orange | pouco-conhecido | não | não | 1º | 1º (10ML Fragrance Index) |
| portrait of a lady | Portrait of a Lady — Frederic Malle | pouco-conhecido | 1º | 1º | 1º | 1º (local) |
| halfeti | Halfeti — Penhaligon's | pouco-conhecido | 1º | 1º | 1º | 1º (local) |
| orange sanguine | Orange Sanguine — Atelier Cologne | pouco-conhecido | 1º | não | 1º | 1º (local) |
| teint de neige | Teint de Neige — Lorenzo Villoresi | pouco-conhecido | não | não | 1º | 1º (10ML Fragrance Index) |
| ambra aurea | Ambra Aurea — Profumum Roma | pouco-conhecido | não | não | 1º | 1º (10ML Fragrance Index) |
| psychedelique jovoy | Psychédélique — Jovoy | pouco-conhecido | 1º | não | 1º | 1º (local) |
| ormonde woman | Ormonde Woman — Ormonde Jayne | pouco-conhecido | 1º | não | 1º | 1º (local) |
| anubis papillon | Anubis — Papillon Artisan Perfumes | pouco-conhecido | não | não | não | não encontrado |
| norne slumberhouse | Norne — Slumberhouse | pouco-conhecido | não | não | não | não encontrado |
| ajmal amber wood | Amber Wood — Ajmal | pouco-conhecido | 1º | não | 1º | 1º (local) |
| nabeel touch me | Touch Me — Nabeel | pouco-conhecido | não | não | não | não encontrado |
| dirham ard al zaafaran | Dirham — Ard Al Zaafaran | pouco-conhecido | não | não | não | não (mostrou 6) |
| kriska natura | Kriska — Natura | pouco-conhecido | 1º | não | não | 1º (local) |
| quasar brave | Quasar Brave — O Boticário | pouco-conhecido | 1º | não | não | 1º (local) |
| molecule 01 | Molecule 01 — Escentric Molecules | pouco-conhecido | não | não | 1º | 1º (10ML Fragrance Index) |
