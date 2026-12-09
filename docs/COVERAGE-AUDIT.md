# Auditoria de cobertura (amostra fixa do mercado brasileiro)

> Gerado por `tools/coverage-audit.mjs` (roda em `npm run build:catalog`). Não edite à mão.

Amostra: `data/source/coverage-sample-br.json` (versão 2026-12-09), 100 perfumes populares no Brasil, definida antes da medição. **Meta inicial: 95% encontrados.** A meta não comprova cobertura mundial.

## Resultado

| Métrica | Valor |
|---|---:|
| Encontrados (entre os 5 primeiros) | 80/100 (80.0%) |
| Encontrados em 1º lugar | 77/100 (77.0%) |
| Ausentes do catálogo | 20/100 (20.0%) |
| No catálogo, mas a busca não trouxe entre os 5 primeiros | 0 |
| Ausentes com resultados de outros perfumes (possível irrelevância) | 3/20 (15.0%) |
| Meta de 95% | **não atingida** |

### Por segmento

| Segmento | Encontrados |
|---|---:|
| designer | 55/61 (90.2%) |
| nicho | 16/16 (100.0%) |
| arabe | 8/10 (80.0%) |
| nacional | 1/13 (7.7%) |

### Por público

| Público | Encontrados |
|---|---:|
| masculino | 32/44 (72.7%) |
| unissex | 16/18 (88.9%) |
| feminino | 32/38 (84.2%) |

## Catálogo

| Métrica | Valor |
|---|---:|
| Fragrâncias | 2095 |
| Marcas | 186 |
| Com pirâmide completa (saída, coração e fundo) | 1846 (88.1%) |
| Com alguma nota | 2095 (100.0%) |
| Com imagem autorizada | 14 |
| Com ano ≥ 2022 conhecido (lançamentos recentes) | 18 |

| Origem do registro | Perfumes |
|---|---:|
| scento-db | 1478 |
| fragrance-hunter | 606 |
| catálogo por marca | 11 |

| Categoria | Perfumes |
|---|---:|
| designer | 853 |
| nicho | 663 |
| arabe | 469 |
| tradicional | 90 |
| artesanal | 11 |
| nacional | 5 |
| outra | 4 |

## Itens

| Busca | Esperado | Segmento | No catálogo | Posição | 1º resultado |
|---|---|---|---|---:|---|
| sauvage | Sauvage — Dior (eau-de-toilette) | designer | sim | 1 | Sauvage — Dior |
| sauvage elixir | Sauvage Elixir — Dior | designer | sim | 1 | Sauvage Elixir — Dior |
| bleu de chanel | Bleu de Chanel — Chanel | designer | sim | 1 | Bleu de Chanel — Chanel |
| 1 million | 1 Million — Rabanne | designer | sim | 1 | 1 Million — Rabanne |
| invictus | Invictus — Rabanne | designer | sim | 1 | Invictus — Rabanne |
| 212 vip men | 212 VIP Men — Carolina Herrera | designer | sim | 1 | 212 VIP Men — Carolina Herrera |
| bad boy | Bad Boy — Carolina Herrera | designer | sim | 1 | Bad Boy — Carolina Herrera |
| acqua di gio | Acqua di Giò — Giorgio Armani | designer | sim | 1 | Acqua di Giò — Giorgio Armani |
| armani code | Armani Code — Giorgio Armani | designer | sim | 1 | Armani Code — Giorgio Armani |
| le male | Le Male — Jean Paul Gaultier | designer | sim | 1 | Le Male — Jean Paul Gaultier |
| le male elixir | Le Male Elixir — Jean Paul Gaultier | designer | sim | 1 | Le Male Elixir — Jean Paul Gaultier |
| eros versace | Eros — Versace | designer | sim | 1 | Eros — Versace |
| light blue pour homme | Light Blue Pour Homme — Dolce&Gabbana | designer | não | — | — |
| the one for men | The One for Men — Dolce&Gabbana | designer | não | — | The One for Men Eau de Parfum — Dolce&Gabbana |
| boss bottled | Boss Bottled — Hugo Boss | designer | sim | 1 | Boss Bottled — Hugo Boss |
| azzaro chrome | Chrome — Azzaro | designer | sim | 1 | Chrome — Azzaro |
| the most wanted | The Most Wanted — Azzaro | designer | não | — | The Most Wanted Parfum — Azzaro |
| luna rossa carbon | Luna Rossa Carbon — Prada | designer | sim | 1 | Luna Rossa Carbon — Prada |
| ysl y | Y — Yves Saint Laurent | designer | sim | 1 | Y — Yves Saint Laurent |
| la nuit de l'homme | La Nuit de L'Homme — Yves Saint Laurent | designer | sim | 1 | La Nuit de L'Homme — Yves Saint Laurent |
| gentleman givenchy | Gentleman — Givenchy | designer | sim | 1 | Gentleman — Givenchy |
| montblanc legend | Legend — Montblanc | designer | sim | 1 | Legend — Montblanc |
| polo blue | Polo Blue — Ralph Lauren | designer | sim | 1 | Polo Blue — Ralph Lauren |
| l.12.12 blanc | L.12.12 Blanc — Lacoste | designer | sim | 1 | L.12.12 Blanc — Lacoste |
| ck one | CK One — Calvin Klein | designer | sim | 1 | CK One — Calvin Klein |
| only the brave | Only the Brave — Diesel | designer | sim | 1 | Only The Brave — Diesel |
| aqva pour homme | Aqva Pour Homme — Bvlgari | designer | sim | 1 | Aqva Pour Homme — Bvlgari |
| blue seduction | Blue Seduction — Antonio Banderas | designer | não | — | — |
| ferrari black | Ferrari Black — Ferrari | designer | não | — | — |
| polo red | Polo Red — Ralph Lauren | designer | sim | 1 | Polo Red — Ralph Lauren |
| la vie est belle | La Vie Est Belle — Lancôme | designer | sim | 1 | La Vie Est Belle — Lancôme |
| good girl | Good Girl — Carolina Herrera | designer | sim | 1 | Good Girl — Carolina Herrera |
| 212 vip rose | 212 VIP Rosé — Carolina Herrera | designer | sim | 1 | 212 VIP Rosé — Carolina Herrera |
| olympea | Olympéa — Rabanne | designer | sim | 1 | Olympéa — Rabanne |
| lady million | Lady Million — Rabanne | designer | sim | 1 | Lady Million — Rabanne |
| j'adore | J'adore — Dior | designer | sim | 1 | J'adore — Dior |
| miss dior | Miss Dior — Dior | designer | sim | 1 | Miss Dior — Dior |
| coco mademoiselle | Coco Mademoiselle — Chanel | designer | sim | 1 | Coco Mademoiselle — Chanel |
| chanel n5 | Nº 5 — Chanel | designer | sim | 1 | Nº 5 — Chanel |
| libre ysl | Libre — Yves Saint Laurent | designer | sim | 1 | Libre — Yves Saint Laurent |
| black opium | Black Opium — Yves Saint Laurent | designer | sim | 1 | Black Opium — Yves Saint Laurent |
| mon paris | Mon Paris — Yves Saint Laurent | designer | sim | 1 | Mon Paris — Yves Saint Laurent |
| si armani | Sì — Giorgio Armani | designer | sim | 2 | Sì Passione — Giorgio Armani |
| my way | My Way — Giorgio Armani | designer | sim | 1 | Armani My Way — Giorgio Armani |
| gucci bloom | Bloom — Gucci | designer | sim | 1 | Bloom — Gucci |
| alien mugler | Alien — Mugler | designer | sim | 1 | Alien — Mugler |
| angel mugler | Angel — Mugler | designer | sim | 1 | Angel — Mugler |
| flowerbomb | Flowerbomb — Viktor&Rolf | designer | sim | 1 | Flowerbomb — Viktor&Rolf |
| light blue | Light Blue — Dolce&Gabbana | designer | sim | 1 | Light Blue — Dolce&Gabbana |
| burberry her | Her — Burberry | designer | sim | 1 | Her — Burberry |
| daisy marc jacobs | Daisy — Marc Jacobs | designer | sim | 3 | Daisy Love — Marc Jacobs |
| euphoria | Euphoria — Calvin Klein | designer | sim | 1 | Euphoria — Calvin Klein |
| flower by kenzo | Flower by Kenzo — Kenzo | designer | sim | 1 | Flower by Kenzo — Kenzo |
| l'interdit | L'Interdit — Givenchy | designer | sim | 1 | L'Interdit — Givenchy |
| scandal | Scandal — Jean Paul Gaultier | designer | sim | 1 | Scandal — Jean Paul Gaultier |
| born in roma donna | Donna Born in Roma — Valentino | designer | sim | 1 | Donna Born in Roma — Valentino |
| paradoxe | Paradoxe — Prada | designer | sim | 1 | Paradoxe — Prada |
| cloud ariana grande | Cloud — Ariana Grande | designer | sim | 1 | Cloud — Ariana Grande |
| fantasy britney | Fantasy — Britney Spears | designer | não | — | — |
| aventus | Aventus — Creed | nicho | sim | 1 | Aventus — Creed |
| layton | Layton — Parfums de Marly | nicho | sim | 1 | Layton — Parfums de Marly |
| delina | Delina — Parfums de Marly | nicho | sim | 1 | Delina — Parfums de Marly |
| baccarat rouge 540 | Baccarat Rouge 540 — Maison Francis Kurkdjian | nicho | sim | 1 | Baccarat Rouge 540 — Maison Francis Kurkdjian |
| naxos | 1861 Naxos — Xerjoff | nicho | sim | 1 | 1861 Naxos — Xerjoff |
| hacivat | Hacivat — Nishane | nicho | sim | 1 | Hacivat — Nishane |
| interlude man | Interlude Man — Amouage | nicho | sim | 1 | Interlude Man — Amouage |
| tobacco vanille | Tobacco Vanille — Tom Ford | nicho | sim | 1 | Tobacco Vanille — Tom Ford |
| oud wood | Oud Wood — Tom Ford | nicho | sim | 1 | Oud Wood — Tom Ford |
| santal 33 | Santal 33 — Le Labo | nicho | sim | 1 | Santal 33 — Le Labo |
| gypsy water | Gypsy Water — Byredo | nicho | sim | 1 | Gypsy Water — Byredo |
| angels share | Angels' Share — Kilian Paris | nicho | sim | 1 | Angels' Share — Kilian Paris |
| oud for greatness | Oud for Greatness — Initio Parfums Prives | nicho | sim | 1 | Oud for Greatness — Initio Parfums Prives |
| red tobacco | Red Tobacco — Mancera | nicho | sim | 1 | Red Tobacco — Mancera |
| intense cafe | Intense Cafe — Montale | nicho | sim | 1 | Intense Cafe — Montale |
| wood sage sea salt | Wood Sage & Sea Salt — Jo Malone London | nicho | sim | 1 | Wood Sage & Sea Salt — Jo Malone London |
| khamrah | Khamrah — Lattafa | arabe | sim | 1 | Khamrah — Lattafa |
| khamrah qahwa | Khamrah Qahwa — Lattafa | arabe | sim | 1 | Khamrah Qahwa — Lattafa |
| asad lattafa | Asad — Lattafa | arabe | sim | 1 | Asad — Lattafa |
| yara | Yara — Lattafa | arabe | sim | 1 | Yara — Lattafa |
| club de nuit intense man | Club de Nuit Intense Man — Armaf | arabe | sim | 1 | Club de Nuit Intense Man — Armaf |
| 9pm afnan | 9 PM — Afnan | arabe | sim | 2 | 9 PM Elixir — Afnan |
| amber oud gold | Amber Oud Gold Edition — Al Haramain | arabe | sim | 1 | Amber Oud Gold Edition — Al Haramain |
| hawas | Hawas — Rasasi | arabe | não | — | Hawas Ice — Rasasi |
| liquid brun | Liquid Brun — French Avenue | arabe | sim | 1 | Liquid Brun — French Avenue |
| oud for glory | Bade'e Al Oud Oud for Glory — Lattafa | arabe | não | — | — |
| kaiak | Kaiak — Natura | nacional | não | — | — |
| essencial natura | Essencial — Natura | nacional | não | — | — |
| luna natura | Luna — Natura | nacional | não | — | — |
| humor natura | Humor — Natura | nacional | não | — | — |
| malbec | Malbec — O Boticário | nacional | não | — | — |
| egeo dolce | Egeo Dolce — O Boticário | nacional | não | — | — |
| lily boticario | Lily — O Boticário | nacional | não | — | — |
| quasar | Quasar — O Boticário | nacional | não | — | — |
| zaad | Zaad — O Boticário | nacional | não | — | — |
| far away avon | Far Away — Avon | nacional | não | — | — |
| club 6 eudora | Club 6 — Eudora | nacional | não | — | — |
| cumaru instinto | Deo Colônia Cumaru Instinto — L'Occitane au Brésil | nacional | sim | 1 | Deo Colônia Cumaru Instinto — L'Occitane au Brésil |
| granado pink | Pink — Granado | nacional | não | — | — |
| hypnotic poison | Hypnotic Poison — Dior | designer | sim | 1 | Hypnotic Poison — Dior |
| shalimar | Shalimar — Guerlain | designer | sim | 1 | Shalimar — Guerlain |
