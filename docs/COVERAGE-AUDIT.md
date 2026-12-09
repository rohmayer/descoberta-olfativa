# Auditoria de cobertura

> Gerado por `tools/coverage-audit.mjs` (roda em `npm run build:catalog`). Não edite à mão.

Duas amostras fixas, definidas antes da medição e nunca alteradas para melhorar resultados. Cada busca é medida na **base local**, em cada **fonte externa** (respostas reais, com a mesma regra de relevância do app) e no **combinado** — a busca completa do app, que só consulta as fontes externas quando a base local traz menos de 4 resultados.

Fontes externas: sem retrato gravado (`npm run audit:live`); apenas a base local foi medida.

## Resumo

| Amostra | Itens | Base local |  |
|---|---:|---:|
| Amostra original — 100 perfumes populares no Brasil | 100 | 82.0% |  |
| Amostra complementar — 200 itens equilibrados | 200 | 52.5% |  |

## Amostra original — 100 perfumes populares no Brasil

Amostra: `data/source/coverage-sample-br.json` (versão 2026-12-09), 100 itens, definida antes da medição. **Meta: 95% encontrados.**

| Métrica | Base local |
|---|---:|
| Encontrados | 82/100 (82.0%) |
| Encontrados em 1º lugar | 82/100 (82.0%) |
| Existe na fonte | 82/100 (82.0%) |
| Existe, mas a busca não trouxe | 0 |
| Sem o perfume, mas mostrou outros (irrelevantes) | 1 |

Ausências reais (o perfume não existe na base local nem nas respostas das fontes externas): **18/100**.

### Por segmento

| Segmento | Base local |  |
|---|---:|
| designer | 57/61 (93.4%) |  |
| nicho | 16/16 (100.0%) |  |
| arabe | 8/10 (80.0%) |  |
| nacional | 1/13 (7.7%) |  |

### Por público

| Público | Base local |  |
|---|---:|
| masculino | 34/44 (77.3%) |  |
| unissex | 16/18 (88.9%) |  |
| feminino | 32/38 (84.2%) |  |

### Completude dos perfumes encontrados

| Dado | Perfumes |
|---|---:|
| Com alguma nota | 82/82 (100.0%) |
| Com pirâmide completa | 62/82 (75.6%) |
| Com família olfativa | 70/82 (85.4%) |
| Com concentração | 63/82 (76.8%) |
| Com imagem autorizada | 3/82 (3.7%) |

### Por marca (marcas com 2 ou mais itens)

| Marca | Itens | Base local |
|---|---:|---:|
| Dior | 5 | 5 |
| Yves Saint Laurent | 5 | 5 |
| Lattafa | 5 | 4 |
| O Boticário | 5 | 0 |
| Rabanne | 4 | 4 |
| Carolina Herrera | 4 | 4 |
| Giorgio Armani | 4 | 4 |
| Natura | 4 | 0 |
| Chanel | 3 | 3 |
| Jean Paul Gaultier | 3 | 3 |
| Dolce&Gabbana | 3 | 2 |
| Azzaro | 2 | 2 |
| Prada | 2 | 2 |
| Givenchy | 2 | 2 |
| Ralph Lauren | 2 | 2 |
| Calvin Klein | 2 | 2 |
| Mugler | 2 | 2 |
| Parfums de Marly | 2 | 2 |
| Tom Ford | 2 | 2 |

## Amostra complementar — 200 itens equilibrados

Amostra: `data/source/coverage-sample-complementar.json` (versão 2026-12-09), 200 itens, definida antes da medição. **Meta: 95% encontrados.**

| Métrica | Base local |
|---|---:|
| Encontrados | 105/200 (52.5%) |
| Encontrados em 1º lugar | 103/200 (51.5%) |
| Existe na fonte | 106/200 (53.0%) |
| Existe, mas a busca não trouxe | 1 |
| Sem o perfume, mas mostrou outros (irrelevantes) | 17 |

Ausências reais (o perfume não existe na base local nem nas respostas das fontes externas): **94/200**.

### Por segmento

| Segmento | Base local |  |
|---|---:|
| nacional | 0/25 (0.0%) |  |
| arabe | 15/25 (60.0%) |  |
| designer | 18/25 (72.0%) |  |
| nicho | 17/25 (68.0%) |  |
| recente | 20/25 (80.0%) |  |
| artesanal | 8/25 (32.0%) |  |
| popular | 20/25 (80.0%) |  |
| pouco-conhecido | 7/25 (28.0%) |  |

### Por público

| Público | Base local |  |
|---|---:|
| masculino | 41/71 (57.7%) |  |
| compartilhado | 31/74 (41.9%) |  |
| feminino | 33/55 (60.0%) |  |

### Completude dos perfumes encontrados

| Dado | Perfumes |
|---|---:|
| Com alguma nota | 106/106 (100.0%) |
| Com pirâmide completa | 91/106 (85.8%) |
| Com família olfativa | 82/106 (77.4%) |
| Com concentração | 75/106 (70.8%) |
| Com imagem autorizada | 3/106 (2.8%) |

### Por marca (marcas com 2 ou mais itens)

| Marca | Itens | Base local |
|---|---:|---:|
| O Boticário | 14 | 0 |
| Lattafa | 10 | 7 |
| Natura | 8 | 0 |
| Chanel | 7 | 3 |
| Dior | 6 | 4 |
| French Avenue | 4 | 0 |
| Versace | 4 | 4 |
| Zara | 4 | 0 |
| Parfums de Marly | 4 | 4 |
| Yves Saint Laurent | 4 | 2 |
| Rabanne | 4 | 4 |
| Armaf | 3 | 3 |
| Afnan | 3 | 2 |
| Rasasi | 3 | 3 |
| Hugo Boss | 3 | 3 |
| Valentino | 3 | 3 |
| Lancôme | 3 | 2 |
| Amouage | 3 | 1 |
| Xerjoff | 3 | 3 |
| Jean Paul Gaultier | 3 | 3 |
| Zoologist | 3 | 0 |
| Bvlgari | 3 | 2 |
| Al Haramain | 2 | 1 |
| Prada | 2 | 2 |
| Hermès | 2 | 2 |
| Burberry | 2 | 1 |
| Chloé | 2 | 2 |
| Carolina Herrera | 2 | 2 |
| Creed | 2 | 2 |
| Maison Francis Kurkdjian | 2 | 2 |
| Kilian | 2 | 0 |
| Giorgio Armani | 2 | 2 |
| Imaginary Authors | 2 | 0 |
| D.S. & Durga | 2 | 1 |
| Commodity | 2 | 0 |
| Kerosene | 2 | 0 |

## Catálogo local publicado

| Métrica | Valor |
|---|---:|
| Fragrâncias | 2095 |
| Marcas | 186 |
| Com pirâmide completa (saída, coração e fundo) | 1849/2095 (88.3%) |
| Com alguma nota | 2095/2095 (100.0%) |
| Com família olfativa conhecida | 1482/2095 (70.7%) |
| Com concentração conhecida | 1280/2095 (61.1%) |
| Com dados suficientes para recomendação | 0/2095 (0.0%) |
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

### Itens — Amostra original — 100 perfumes populares no Brasil

| Busca | Esperado | Segmento | Local |  |
|---|---|---|---:|
| sauvage | Sauvage — Dior (eau-de-toilette) | designer | 1º |  |
| sauvage elixir | Sauvage Elixir — Dior | designer | 1º |  |
| bleu de chanel | Bleu de Chanel — Chanel | designer | 1º |  |
| 1 million | 1 Million — Rabanne | designer | 1º |  |
| invictus | Invictus — Rabanne | designer | 1º |  |
| 212 vip men | 212 VIP Men — Carolina Herrera | designer | 1º |  |
| bad boy | Bad Boy — Carolina Herrera | designer | 1º |  |
| acqua di gio | Acqua di Giò — Giorgio Armani | designer | 1º |  |
| armani code | Armani Code — Giorgio Armani | designer | 1º |  |
| le male | Le Male — Jean Paul Gaultier | designer | 1º |  |
| le male elixir | Le Male Elixir — Jean Paul Gaultier | designer | 1º |  |
| eros versace | Eros — Versace | designer | 1º |  |
| light blue pour homme | Light Blue Pour Homme — Dolce&Gabbana | designer | não |  |
| the one for men | The One for Men — Dolce&Gabbana | designer | 1º |  |
| boss bottled | Boss Bottled — Hugo Boss | designer | 1º |  |
| azzaro chrome | Chrome — Azzaro | designer | 1º |  |
| the most wanted | The Most Wanted — Azzaro | designer | 1º |  |
| luna rossa carbon | Luna Rossa Carbon — Prada | designer | 1º |  |
| ysl y | Y — Yves Saint Laurent | designer | 1º |  |
| la nuit de l'homme | La Nuit de L'Homme — Yves Saint Laurent | designer | 1º |  |
| gentleman givenchy | Gentleman — Givenchy | designer | 1º |  |
| montblanc legend | Legend — Montblanc | designer | 1º |  |
| polo blue | Polo Blue — Ralph Lauren | designer | 1º |  |
| l.12.12 blanc | L.12.12 Blanc — Lacoste | designer | 1º |  |
| ck one | CK One — Calvin Klein | designer | 1º |  |
| only the brave | Only the Brave — Diesel | designer | 1º |  |
| aqva pour homme | Aqva Pour Homme — Bvlgari | designer | 1º |  |
| blue seduction | Blue Seduction — Antonio Banderas | designer | não |  |
| ferrari black | Ferrari Black — Ferrari | designer | não |  |
| polo red | Polo Red — Ralph Lauren | designer | 1º |  |
| la vie est belle | La Vie Est Belle — Lancôme | designer | 1º |  |
| good girl | Good Girl — Carolina Herrera | designer | 1º |  |
| 212 vip rose | 212 VIP Rosé — Carolina Herrera | designer | 1º |  |
| olympea | Olympéa — Rabanne | designer | 1º |  |
| lady million | Lady Million — Rabanne | designer | 1º |  |
| j'adore | J'adore — Dior | designer | 1º |  |
| miss dior | Miss Dior — Dior | designer | 1º |  |
| coco mademoiselle | Coco Mademoiselle — Chanel | designer | 1º |  |
| chanel n5 | Nº 5 — Chanel | designer | 1º |  |
| libre ysl | Libre — Yves Saint Laurent | designer | 1º |  |
| black opium | Black Opium — Yves Saint Laurent | designer | 1º |  |
| mon paris | Mon Paris — Yves Saint Laurent | designer | 1º |  |
| si armani | Sì — Giorgio Armani | designer | 1º |  |
| my way | My Way — Giorgio Armani | designer | 1º |  |
| gucci bloom | Bloom — Gucci | designer | 1º |  |
| alien mugler | Alien — Mugler | designer | 1º |  |
| angel mugler | Angel — Mugler | designer | 1º |  |
| flowerbomb | Flowerbomb — Viktor&Rolf | designer | 1º |  |
| light blue | Light Blue — Dolce&Gabbana | designer | 1º |  |
| burberry her | Her — Burberry | designer | 1º |  |
| daisy marc jacobs | Daisy — Marc Jacobs | designer | 1º |  |
| euphoria | Euphoria — Calvin Klein | designer | 1º |  |
| flower by kenzo | Flower by Kenzo — Kenzo | designer | 1º |  |
| l'interdit | L'Interdit — Givenchy | designer | 1º |  |
| scandal | Scandal — Jean Paul Gaultier | designer | 1º |  |
| born in roma donna | Donna Born in Roma — Valentino | designer | 1º |  |
| paradoxe | Paradoxe — Prada | designer | 1º |  |
| cloud ariana grande | Cloud — Ariana Grande | designer | 1º |  |
| fantasy britney | Fantasy — Britney Spears | designer | não |  |
| aventus | Aventus — Creed | nicho | 1º |  |
| layton | Layton — Parfums de Marly | nicho | 1º |  |
| delina | Delina — Parfums de Marly | nicho | 1º |  |
| baccarat rouge 540 | Baccarat Rouge 540 — Maison Francis Kurkdjian | nicho | 1º |  |
| naxos | 1861 Naxos — Xerjoff | nicho | 1º |  |
| hacivat | Hacivat — Nishane | nicho | 1º |  |
| interlude man | Interlude Man — Amouage | nicho | 1º |  |
| tobacco vanille | Tobacco Vanille — Tom Ford | nicho | 1º |  |
| oud wood | Oud Wood — Tom Ford | nicho | 1º |  |
| santal 33 | Santal 33 — Le Labo | nicho | 1º |  |
| gypsy water | Gypsy Water — Byredo | nicho | 1º |  |
| angels share | Angels' Share — Kilian Paris | nicho | 1º |  |
| oud for greatness | Oud for Greatness — Initio Parfums Prives | nicho | 1º |  |
| red tobacco | Red Tobacco — Mancera | nicho | 1º |  |
| intense cafe | Intense Cafe — Montale | nicho | 1º |  |
| wood sage sea salt | Wood Sage & Sea Salt — Jo Malone London | nicho | 1º |  |
| khamrah | Khamrah — Lattafa | arabe | 1º |  |
| khamrah qahwa | Khamrah Qahwa — Lattafa | arabe | 1º |  |
| asad lattafa | Asad — Lattafa | arabe | 1º |  |
| yara | Yara — Lattafa | arabe | 1º |  |
| club de nuit intense man | Club de Nuit Intense Man — Armaf | arabe | 1º |  |
| 9pm afnan | 9 PM — Afnan | arabe | 1º |  |
| amber oud gold | Amber Oud Gold Edition — Al Haramain | arabe | 1º |  |
| hawas | Hawas — Rasasi | arabe | não |  |
| liquid brun | Liquid Brun — French Avenue | arabe | 1º |  |
| oud for glory | Bade'e Al Oud Oud for Glory — Lattafa | arabe | não |  |
| kaiak | Kaiak — Natura | nacional | não |  |
| essencial natura | Essencial — Natura | nacional | não |  |
| luna natura | Luna — Natura | nacional | não |  |
| humor natura | Humor — Natura | nacional | não |  |
| malbec | Malbec — O Boticário | nacional | não |  |
| egeo dolce | Egeo Dolce — O Boticário | nacional | não |  |
| lily boticario | Lily — O Boticário | nacional | não |  |
| quasar | Quasar — O Boticário | nacional | não |  |
| zaad | Zaad — O Boticário | nacional | não |  |
| far away avon | Far Away — Avon | nacional | não |  |
| club 6 eudora | Club 6 — Eudora | nacional | não |  |
| cumaru instinto | Deo Colônia Cumaru Instinto — L'Occitane au Brésil | nacional | 1º |  |
| granado pink | Pink — Granado | nacional | não |  |
| hypnotic poison | Hypnotic Poison — Dior | designer | 1º |  |
| shalimar | Shalimar — Guerlain | designer | 1º |  |

### Itens — Amostra complementar — 200 itens equilibrados

| Busca | Esperado | Segmento | Local |  |
|---|---|---|---:|
| egeo bomb black | Egeo Bomb Black — O Boticário | nacional | não |  |
| effervescent | Effervescent — LAB 8 | nacional | não |  |
| voux turquoise | Voux Turquoise — marca não identificada | nacional | não |  |
| malbec gold | Malbec Gold — O Boticário | nacional | não |  |
| malbec ultra bleu | Malbec Ultra Bleu — O Boticário | nacional | não |  |
| coffee man | Coffee Man — O Boticário | nacional | não |  |
| coffee woman | Coffee Woman — O Boticário | nacional | não |  |
| floratta red | Floratta Red — O Boticário | nacional | não |  |
| glamour boticario | Glamour — O Boticário | nacional | não |  |
| arbo boticario | Arbo — O Boticário | nacional | não |  |
| natura homem | Homem — Natura | nacional | não |  |
| kaiak aventura | Kaiak Aventura — Natura | nacional | não |  |
| ekos castanha | Ekos Castanha — Natura | nacional | não |  |
| una natura | Una — Natura | nacional | não |  |
| biografia natura | Biografia — Natura | nacional | não |  |
| essencial oud | Essencial Oud — Natura | nacional | não |  |
| imensi eudora | Imensi — Eudora | nacional | não |  |
| egeo vanilla vibe | Egeo Vanilla Vibe — O Boticário | nacional | não |  |
| granado bebe | Bebê — Granado | nacional | não |  |
| phebo lima da persia | Lima da Pérsia — Phebo | nacional | não |  |
| nativa spa | Nativa SPA — O Boticário | nacional | não |  |
| zaad mondo | Zaad Mondo — O Boticário | nacional | não |  |
| lily absolu | Lily Absolu — O Boticário | nacional | não |  |
| quasar evolution | Quasar Evolution — O Boticário | nacional | não |  |
| luna absoluta | Luna Absoluta — Natura | nacional | não |  |
| vulcan feu | Vulcan Feu — French Avenue | arabe | não |  |
| vulcan baie | Vulcan Baie — French Avenue | arabe | não |  |
| vulcan sable | Vulcan Sable — French Avenue | arabe | não |  |
| vulcan black friday | Vulcan Black Friday — French Avenue | arabe | não |  |
| rayhaan terra | Terra — Rayhaan | arabe | não |  |
| queen of arabia | Queen of Arabia — Lattafa | arabe | não |  |
| king of arabia | King of Arabia — Lattafa | arabe | não |  |
| badee al oud sublime | Badee Al Oud Sublime — Lattafa | arabe | 1º |  |
| fakhar black | Fakhar Black — Lattafa | arabe | 1º |  |
| ana abiyedh | Ana Abiyedh — Lattafa | arabe | 1º |  |
| eclaire lattafa | Eclaire — Lattafa | arabe | 1º |  |
| his confession | His Confession — Lattafa | arabe | 1º |  |
| odyssey mandarin sky | Odyssey Mandarin Sky — Armaf | arabe | 1º |  |
| club de nuit woman | Club de Nuit Woman — Armaf | arabe | 1º |  |
| club de nuit milestone | Club de Nuit Milestone — Armaf | arabe | 1º |  |
| supremacy silver | Supremacy Silver — Afnan | arabe | 1º |  |
| turathi blue | Turathi Blue — Afnan | arabe | 1º |  |
| hawas for her | Hawas for Her — Rasasi | arabe | 1º |  |
| shuhrah | Shuhrah — Rasasi | arabe | 1º |  |
| amber oud ruby | Amber Oud Ruby Edition — Al Haramain | arabe | 1º |  |
| l'aventure al haramain | L'Aventure — Al Haramain | arabe | não |  |
| kalimat arabian oud | Kalimat — Arabian Oud | arabe | não |  |
| shaghaf oud | Shaghaf Oud — Swiss Arabian | arabe | 1º |  |
| philos pura | Philos Pura — Maison Alhambra | arabe | não |  |
| yara moi | Yara Moi — Lattafa | arabe | 1º |  |
| bleu de chanel edt | Bleu de Chanel — Chanel (eau-de-toilette) | designer | não |  |
| bleu de chanel edp | Bleu de Chanel — Chanel (eau-de-parfum) | designer | não |  |
| bleu de chanel parfum | Bleu de Chanel — Chanel (parfum) | designer | não |  |
| allure homme sport | Allure Homme Sport — Chanel | designer | 1º |  |
| chance eau tendre | Chance Eau Tendre — Chanel | designer | 1º |  |
| dior homme intense | Dior Homme Intense — Dior | designer | 1º |  |
| fahrenheit | Fahrenheit — Dior | designer | 1º |  |
| boss the scent | Boss The Scent — Hugo Boss | designer | 1º |  |
| spicebomb | Spicebomb — Viktor&Rolf | designer | 1º |  |
| born in roma uomo | Uomo Born in Roma — Valentino | designer | 1º |  |
| stronger with you | Stronger With You — Emporio Armani | designer | 1º |  |
| prada l'homme | L'Homme — Prada | designer | 1º |  |
| dylan blue | Dylan Blue — Versace | designer | 1º |  |
| terre d'hermes | Terre d'Hermès — Hermès | designer | 1º |  |
| twilly hermes | Twilly d'Hermès — Hermès | designer | 1º |  |
| idole lancome | Idôle — Lancôme | designer | 1º |  |
| burberry goddess | Goddess — Burberry | designer | 1º |  |
| bright crystal | Bright Crystal — Versace | designer | 1º |  |
| chloe eau de parfum | Chloé — Chloé | designer | 1º |  |
| good girl supreme | Good Girl Supreme — Carolina Herrera | designer | 1º |  |
| alien goddess | Alien Goddess — Mugler | designer | 1º |  |
| zara red temptation | Red Temptation — Zara | designer | não |  |
| zara vibrant leather | Vibrant Leather — Zara | designer | não |  |
| zara tobacco collection | Tobacco Collection — Zara | designer | não |  |
| zara gardenia | Gardenia — Zara | designer | não |  |
| amouage outlands | Outlands — Amouage | nicho | não |  |
| interlude woman | Interlude Woman — Amouage | nicho | não |  |
| reflection man | Reflection Man — Amouage | nicho | 1º |  |
| erba pura | Erba Pura — Xerjoff | nicho | 1º |  |
| alexandria ii | Alexandria II — Xerjoff | nicho | 1º |  |
| ani nishane | Ani — Nishane | nicho | 1º |  |
| silver mountain water | Silver Mountain Water — Creed | nicho | 1º |  |
| green irish tweed | Green Irish Tweed — Creed | nicho | 1º |  |
| herod | Herod — Parfums de Marly | nicho | 1º |  |
| pegasus | Pegasus — Parfums de Marly | nicho | 1º |  |
| valaya | Valaya — Parfums de Marly | nicho | 1º |  |
| oud satin mood | Oud Satin Mood — Maison Francis Kurkdjian | nicho | 1º |  |
| grand soir | Grand Soir — Maison Francis Kurkdjian | nicho | 1º |  |
| side effect initio | Side Effect — Initio | nicho | não |  |
| kirke | Kirke — Tiziana Terenzi | nicho | 1º |  |
| love don't be shy | Love, Don't Be Shy — Kilian | nicho | não |  |
| good girl gone bad | Good Girl Gone Bad — Kilian | nicho | não |  |
| mojave ghost | Mojave Ghost — Byredo | nicho | 1º |  |
| another 13 | Another 13 — Le Labo | nicho | 1º |  |
| lost cherry | Lost Cherry — Tom Ford | nicho | 1º |  |
| cedrat boise | Cedrat Boisé — Mancera | nicho | 1º |  |
| black aoud | Black Aoud — Montale | nicho | 1º |  |
| gris charnel | Gris Charnel — BDK Parfums | nicho | não |  |
| mercurial cashmere | Mercurial Cashmere — Electimuss | nicho | não |  |
| hibiscus mahajad | Hibiscus Mahajád — Maison Crivelli | nicho | não |  |
| y elixir | Y Elixir — Yves Saint Laurent | recente | não |  |
| myslf | MYSLF — Yves Saint Laurent | recente | 2º |  |
| libre flowers & flames | Libre Flowers & Flames — Yves Saint Laurent | recente | 1º |  |
| the most wanted parfum | The Most Wanted Parfum — Azzaro | recente | 1º |  |
| phantom parfum | Phantom Parfum — Rabanne | recente | 2º |  |
| invictus victory elixir | Invictus Victory Elixir — Rabanne | recente | 1º |  |
| 1 million royal | 1 Million Royal — Rabanne | recente | 1º |  |
| fame rabanne | Fame — Rabanne | recente | 1º |  |
| good girl blush | Good Girl Blush — Carolina Herrera | recente | 1º |  |
| la vie est belle l'elixir | La Vie Est Belle L'Elixir — Lancôme | recente | não |  |
| miss dior parfum | Miss Dior Parfum — Dior | recente | 1º |  |
| j'adore l'or | J'adore L'Or — Dior | recente | não |  |
| eros energy | Eros Energy — Versace | recente | 1º |  |
| le beau paradise garden | Le Beau Paradise Garden — Jean Paul Gaultier | recente | 1º |  |
| gaultier divine | Gaultier Divine — Jean Paul Gaultier | recente | 1º |  |
| boss bottled elixir | Boss Bottled Elixir — Hugo Boss | recente | 1º |  |
| acqua di gio parfum | Acqua di Giò Parfum — Giorgio Armani | recente | 1º |  |
| khamrah dukhan | Khamrah Dukhan — Lattafa | recente | 1º |  |
| asad bourbon | Asad Bourbon — Lattafa | recente | não |  |
| hawas ice | Hawas Ice — Rasasi | recente | 1º |  |
| 9am dive | 9am Dive — Afnan | recente | não |  |
| erba gold | Erba Gold — Xerjoff | recente | 1º |  |
| althair | Althair — Parfums de Marly | recente | 1º |  |
| born in roma coral fantasy | Born in Roma Coral Fantasy — Valentino | recente | 1º |  |
| paradoxe intense | Paradoxe Intense — Prada | recente | 1º |  |
| memoir of a trespasser | Memoir of a Trespasser — Imaginary Authors | artesanal | não |  |
| a city on fire | A City on Fire — Imaginary Authors | artesanal | não |  |
| zoologist bat | Bat — Zoologist | artesanal | não |  |
| tyrannosaurus rex zoologist | Tyrannosaurus Rex — Zoologist | artesanal | não |  |
| hummingbird zoologist | Hummingbird — Zoologist | artesanal | não |  |
| i don't know what | I Don't Know What — D.S. & Durga | artesanal | não |  |
| debaser | Debaser — D.S. & Durga | artesanal | 1º |  |
| commodity book | Book — Commodity | artesanal | não |  |
| commodity moss | Moss — Commodity | artesanal | não |  |
| unknown pleasures kerosene | Unknown Pleasures — Kerosene | artesanal | não |  |
| followed kerosene | Followed — Kerosene | artesanal | não |  |
| akro night | Night — Akro | artesanal | não |  |
| dirty grass heretic | Dirty Grass — Heretic | artesanal | não |  |
| missing person phlur | Missing Person — Phlur | artesanal | 1º |  |
| gallivant istanbul | Istanbul — Gallivant | artesanal | não |  |
| ellis brooklyn myth | Myth — Ellis Brooklyn | artesanal | 1º |  |
| henry rose torn | Torn — Henry Rose | artesanal | não |  |
| black afgano | Black Afgano — Nasomatto | artesanal | 1º |  |
| megamare | Megamare — Orto Parisi | artesanal | 1º |  |
| mango skin | Mango Skin — Vilhelm Parfumerie | artesanal | 1º |  |
| not a perfume | Not a Perfume — Juliette Has a Gun | artesanal | 1º |  |
| bois de balincourt | No.04 Bois de Balincourt — Maison Louis Marie | artesanal | não |  |
| wonderland peony | Wonderland Peony — Floral Street | artesanal | não |  |
| cheirosa 62 | Cheirosa 62 — Sol de Janeiro | artesanal | 1º |  |
| montecristo masque | Montecristo — Masque Milano | artesanal | não |  |
| acqua di parma colonia | Colonia — Acqua di Parma | popular | 1º |  |
| english pear freesia | English Pear & Freesia — Jo Malone London | popular | 1º |  |
| chanel chance | Chance — Chanel | popular | 1º |  |
| coco noir | Coco Noir — Chanel | popular | não |  |
| dior homme | Dior Homme — Dior | popular | existe, não exibido |  |
| eternity calvin klein | Eternity — Calvin Klein | popular | 1º |  |
| cool water | Cool Water — Davidoff | popular | 1º |  |
| acqua di gioia | Acqua di Gioia — Giorgio Armani | popular | 1º |  |
| burberry touch for men | Touch for Men — Burberry | popular | não |  |
| versace pour homme | Versace Pour Homme — Versace | popular | 1º |  |
| man in black | Man in Black — Bvlgari | popular | 1º |  |
| omnia crystalline | Omnia Crystalline — Bvlgari | popular | 1º |  |
| pleasures estee lauder | Pleasures — Estée Lauder | popular | 1º |  |
| tresor | Trésor — Lancôme | popular | 1º |  |
| opium ysl | Opium — Yves Saint Laurent | popular | não |  |
| poison dior | Poison — Dior | popular | 1º |  |
| kenzo homme | Kenzo Homme — Kenzo | popular | 1º |  |
| l'eau d'issey | L'Eau d'Issey — Issey Miyake | popular | 1º |  |
| the only one | The Only One — Dolce&Gabbana | popular | 1º |  |
| valentina | Valentina — Valentino | popular | 1º |  |
| nina ricci nina | Nina — Nina Ricci | popular | 1º |  |
| chloe nomade | Nomade — Chloé | popular | 1º |  |
| boss bottled night | Boss Bottled Night — Hugo Boss | popular | 1º |  |
| tommy hilfiger tommy | Tommy — Tommy Hilfiger | popular | não |  |
| scandal pour homme | Scandal Pour Homme — Jean Paul Gaultier | popular | 1º |  |
| encre noire | Encre Noire — Lalique | pouco-conhecido | não |  |
| rochas moustache | Moustache — Rochas | pouco-conhecido | não |  |
| guerlain vetiver | Vetiver — Guerlain | pouco-conhecido | 1º |  |
| pour un homme de caron | Pour un Homme de Caron — Caron | pouco-conhecido | não |  |
| bvlgari black | Black — Bvlgari | pouco-conhecido | não |  |
| comme des garcons 2 | 2 — Comme des Garçons | pouco-conhecido | não |  |
| chergui | Chergui — Serge Lutens | pouco-conhecido | não |  |
| timbuktu | Timbuktu — L'Artisan Parfumeur | pouco-conhecido | não |  |
| philosykos | Philosykos — Diptyque | pouco-conhecido | 1º |  |
| you or someone like you | You or Someone Like You — Etat Libre d'Orange | pouco-conhecido | não |  |
| portrait of a lady | Portrait of a Lady — Frederic Malle | pouco-conhecido | 1º |  |
| halfeti | Halfeti — Penhaligon's | pouco-conhecido | 1º |  |
| orange sanguine | Orange Sanguine — Atelier Cologne | pouco-conhecido | 1º |  |
| teint de neige | Teint de Neige — Lorenzo Villoresi | pouco-conhecido | não |  |
| ambra aurea | Ambra Aurea — Profumum Roma | pouco-conhecido | não |  |
| psychedelique jovoy | Psychédélique — Jovoy | pouco-conhecido | não |  |
| ormonde woman | Ormonde Woman — Ormonde Jayne | pouco-conhecido | 1º |  |
| anubis papillon | Anubis — Papillon Artisan Perfumes | pouco-conhecido | não |  |
| norne slumberhouse | Norne — Slumberhouse | pouco-conhecido | não |  |
| ajmal amber wood | Amber Wood — Ajmal | pouco-conhecido | 1º |  |
| nabeel touch me | Touch Me — Nabeel | pouco-conhecido | não |  |
| dirham ard al zaafaran | Dirham — Ard Al Zaafaran | pouco-conhecido | não |  |
| kriska natura | Kriska — Natura | pouco-conhecido | não |  |
| quasar brave | Quasar Brave — O Boticário | pouco-conhecido | não |  |
| molecule 01 | Molecule 01 — Escentric Molecules | pouco-conhecido | não |  |
