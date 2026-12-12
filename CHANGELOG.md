# Registro de alterações

## 1.5.4 — 2026-12-12 (revisão geral de duplicidades)

- Conferidos os três pares apontados na análise externa:
  - **Rayhaan Terra**: já era um único registro (`intl-rayhaan-terra-eau-de-parfum`, com "Rayhaan Terra" como nome alternativo); nada mudou.
  - **Paris Corner Voux Turquoise × Voux Turquoise Emir**: mesmo perfume. Os dois registros apontavam para a mesma página oficial, que tem um único produto ("VOUX TURQUOISE EMIR"). Ficou o registro revisado (`intl-paris-corner-voux-turquoise`, com família); a nota "Lime" foi corrigida para "Lemon", como publicado na página.
  - **Azza Seduction Elixir (Eau de Parfum × Elixir)**: mesmo perfume. É a mesma página, com a mesma pirâmide e duas variações de volume (17 mL e 50 mL). "Elixir" faz parte do nome e a página declara Eau de Parfum. Ficou `br-azza-parfums-seduction-elixir-eau-de-parfum`.
- Revisão geral com os mecanismos de auditoria existentes (mesma página, EAN, marca ou linha no nome, grafia, apelidos como perfumes, volume, concentração mal classificada, fornecedores diferentes). Confirmadas mais 9 duplicidades:
  - Rayhaan Elixir: a concentração tinha sido classificada errado a partir do nome;
  - Le Labo Thé Noir 29 / Noir 29;
  - Mancera Gold Intensitive Aoud / Intensitive Aoud Gold;
  - Tommy Hilfiger Now / Tommy Now;
  - Amouage Interlude / Interlude Man (mesma página oficial);
  - Versace Eros / Eros Eau de Toilette;
  - Armaf Sauville, Shades, Le Parfait e Le Parfait Azure, com as respectivas versões pour Homme, Men e Femme.
  As pirâmides são idênticas ou quase. As unificações entre fontes ficam em `CANONICAL_NAMES` (`js/services/identity.js`), com a evidência de cada uma. Nomes curtos só valem com a pirâmide conferida. Flankers, reformulações, versões masculina e feminina e concentrações diferentes continuam separados.
- **Mapeamento de IDs** em `data/source/unified-ids.json`: ID removido → ID mantido, marca, nomes e motivo. Inclui as duas unificações da LAB 8 (v1.5.3).
- Catálogo: 3.844 → **3.832** perfumes (12 IDs removidos, nenhum perfume novo).
- Regressão, comparando antes e depois:
  - 18 buscas idênticas;
  - 57 de 60 perfis idênticos e 24 de 24 perfis LAB 8 idênticos;
  - nos 3 perfis restantes, saiu um ID removido e entrou o próximo perfume da lista;
  - nenhuma afinidade de perfume mantido mudou.
- Testes novos: cada ID antigo está ausente, cada ID mantido existe e a busca pelo nome antigo o encontra. Os perfumes distintos que se parecem continuam separados.

## 1.5.3 — 2026-12-12 (duplicidades da LAB 8 unificadas)

- **Effervescent** e **Effervescent - LAB 8 Niche** eram o mesmo perfume, assim como **Effervescent Summer** e **Effervescent Summer - LAB 8 Niche**. Em cada par, os dois registros vinham da mesma página oficial, que tem um único produto ("Perfume Masculino Effervescent [Summer] 100ml - LAB 8 Niche", uma variação) e um único EAN (7898791520288 e 7898791520301). "LAB 8 Niche" é o nome da linha na loja, não outro perfume.
- Cada par virou um registro só, mantendo o mais completo e o identificador do registro mantido (`br-lab8-effervescent-deo-parfum` e `br-lab8-effervescent-summer`):
  - concentração Deo Parfum, verificada manualmente;
  - notas já mapeadas;
  - o nome "… - LAB 8 Niche" passou a nome alternativo, e a busca por ele continua encontrando o perfume;
  - o público declarado pela marca (masculino), que só existia no registro duplicado, foi incorporado com a revisão por campo.
- Registros removidos: `br-lab8-effervescent-lab-8-niche` e `br-lab8-effervescent-summer-lab-8-niche`. Catálogo: 3.846 → **3.844** perfumes.
- Comparação antes/depois:
  - DNA, radar, arquétipos e narrativa idênticos em 84 perfis;
  - nenhuma afinidade mudou;
  - onde o duplicado aparecia nas recomendações, entrou o próximo perfume da lista. Antes, quem avaliava "Effervescent" podia receber "Effervescent - LAB 8 Niche" como recomendação.
- Teste novo trava a unificação (ids, nomes alternativos, público e busca pelo nome antigo).

## 1.5.2 — 2026-12-12 (ordem no celular)

- No resultado, no celular e no tablet, a seção "Compartilhe seu perfil" passa a vir **antes** dos cards do grupo de ofertas e do Instagram (que continuam depois das recomendações). Nada mais mudou: textos, links, rodapé fixo e o painel lateral do desktop são os mesmos.

## 1.5.1 — 2026-12-12 (rodapé fixo de conversão no celular)

- **Rodapé fixo** no resultado, em celulares e tablets (abaixo de 1100 px): acompanha a rolagem como o painel lateral do desktop, com dois botões lado a lado, o grupo de ofertas primeiro ("Grupo de ofertas · Entrar no grupo", em terracota) e o Instagram depois ("Instagram · Seguir Roger Mayer", contornado). Mesmos links do painel lateral, abertos em nova aba; nenhum dado enviado; sem pop-up. Fundo carvão com o filete em terracota vibrante (identidade V04). Em telas de até 380 px o microtexto do grupo encurta para "Ofertas", sem cortar o texto.
- No desktop nada muda: o rodapé fixo fica oculto e o painel lateral continua no lugar. Os cards compactos depois das recomendações continuam no celular.
- O rodapé fixo fica fora da seção animada do resultado (uma animação com `transform` prenderia o `position: fixed` à seção em vez da tela) e some quando o resultado sai da tela.
- Testes e2e: rodapé fixo visível no celular e oculto no desktop, ordem e links reais, preso à base da tela no topo, no meio e no fim da rolagem, sem cobrir o rodapé do site, área de toque ≥ 44 px e textos sem corte.

## 1.5.0 — 2026-12-12 (identidade visual Mayer V04; fixação e projeção removidas)

- **Identidade visual definitiva** (Manual de Identidade Visual Mayer Perfumes V04), aplicada em toda a aplicação e centralizada em variáveis CSS (`style.css`, `:root`; ver `docs/IDENTITY.md`):
  - paleta Terracota Intenso com os códigos do manual: preto carvão `#141414`, off-white `#F3EBDD`, terracota profundo `#A63212`, terracota vibrante `#E96324`, marrom espresso `#48251D`; combinações da p. 4 (fundo escuro carvão + off-white; fundo claro off-white + profundo; fundo terracota profundo + off-white; vibrante só em pontos de atenção, palavras, setas e pequenos traços). Verde, dourado, champanhe, açafrão, efeitos metálicos, sombras e ornamentos removidos;
  - tipografia: **Manrope** (800 títulos, 600 subtítulos, 400 texto, 500 microtexto em caixa alta) e **Newsreader Italic** (500/600) para ênfase, com o espaçamento e a entrelinha da p. 6. Cormorant Garamond removida. Fontes **hospedadas no próprio site** (WOFF2 variável, subconjunto latino, licença SIL Open Font License 1.1, em `assets/fonts/` com as licenças); o Google Fonts deixou de ser carregado e a política de segurança (CSP) ficou mais restrita;
  - grafismos da p. 8–9, no máximo 1 a 3 por bloco: setas finas, numeração editorial (01., 02., 03.), marca-texto, linhas e círculos, contraste tipográfico, enquadramentos, linhas divisórias, microtextos, marcadores vazados e sublinhados curtos. Cantos retos;
  - componentes: página inicial, cabeçalho, etapas, botões, busca e resultados, selecionados, questionário e opções, cadastro manual, carregamento, avisos e erros, resultado (perfil, radar, barras, acordes, notas, traços secundários), cards de recomendação (afinidade, etiquetas de categoria/família/concentração, abas), painel lateral fixo (WhatsApp e Instagram, mesmos textos, links, ordem e comportamento), metodologia, créditos, rodapé, ícones, imagem de compartilhamento (Open Graph) e a **imagem dos Stories** (1080 × 1920, margens de segurança, assinatura Roger Mayer · @rogermayer_);
  - nome "Descoberta Olfativa", Roger Mayer e @rogermayer_ mantidos; nenhum logotipo, símbolo ou monograma criado.
- **Fixação e projeção removidas**: nenhuma linha, faixa de horas, nível, aviso, mensagem "Sem dados suficientes", ícone ou espaço vazio nos cards. O catálogo publicado não carrega mais o campo `performance` (nem a revisão por campo correspondente); a 10ML não é consultada para desempenho; `tools/collect-performance.mjs` e `tools/performance-import.mjs` recusam rodar sem `--reativar`. Dados já coletados **preservados** nos arquivos internos (`data/source/performance/relatos.json`, 226 perfumes, e as fichas de marca), sem uso. Nenhuma pesquisa nova.
- **Presença preferida** mantida sem alteração (pergunta, opções, campo no resultado e frases).
- Inalterados: catálogo (3.846 perfumes; conteúdo idêntico fora do campo removido), busca, deduplicação, algoritmo, afinidade, DNA olfativo, popularidade, recomendações por categoria, questionário, textos, persistência, links e publicação. Comparação antes/depois com 12 buscas e 60 perfis: idêntica.
- Testes: 164 unitários e de integração (os testes da exibição, do catálogo com desempenho e da 10ML de desempenho foram substituídos por testes de remoção; os dos módulos internos preservados continuam); e2e com verificações de ausência de fixação/projeção, Manrope no resultado da busca e carregamento das fontes locais.

## 1.4.6 — 2026-12-11 (base de relatos de desempenho)

- **Base complementar de desempenho** `data/source/performance/relatos.json`, ligada ao catálogo pelo `id` de cada perfume: marca, perfume, concentração, relatos numéricos de fixação (horas), projeção (nível) e duração da projeção (horas), fontes consultadas (endereço e tipo), data da pesquisa, situação da verificação (`relatos-de-busca`) e resumo consolidado (faixa, nível, número de relatos por campo e consistência interna). Só números e níveis: **nenhum texto das avaliações** é guardado.
- **Pesquisa externa**: 276 perfumes pesquisados (árabe, designer, nicho, nacional e tradicional), priorizando os mais populares e os que mais aparecem nas recomendações: **226 incorporados**, 37 marcados "Sem dados suficientes" depois da busca (sobretudo nacionais) e 13 descartados (concentração do catálogo diferente da dos relatos ou público ambíguo). 1.036 referências de 312 sites (lojas e revendedores com avaliações, blogs e revistas, Basenotes e outros fóruns, avaliações de consumidores). **Sem Fragrantica e Parfumo** (excluídos da busca, recusados pelo importador e por teste), sem números "modelados" de sites de estimativa automática, sem descrições de marketing da própria marca, sem versões, concentrações ou flankers diferentes, e sem atribuir a um contratipo o desempenho do original.
- **Consolidação** (`tools/lib/performance-consolidation.mjs`): mínimo de 2 relatos por campo; fixação = mediana dos pontos médios dos relatos → faixa de apresentação (um relato isolado muito alto ou muito baixo não desloca a faixa); projeção = mediana ordinal; duração da projeção = medianas do início e do fim. A consistência é registrada na base, mas **não** é exibida.
- **Apresentação padronizada**: "Fixação estimada" em "Até 4 horas", "4 a 6 horas", "6 a 8 horas", "8 a 10 horas", "10 a 12 horas" ou "12 horas ou mais"; "Projeção estimada" Discreta, Moderada, Forte ou Muito forte; "Duração da projeção" só com relatos suficientes. A Adel ("até 6h") passa a usar as mesmas faixas. A escala de fixação 1–5 da 10ML deixa de aparecer (não define horas); a 10ML só completa a **projeção** ausente, com o crédito.
- **Aviso único** na seção de recomendações, no lugar do aviso repetido em cada card: "As estimativas de fixação e projeção são baseadas em informações disponíveis e relatos de utilização, podendo variar conforme a pele, o clima e a aplicação." Origem do dado no detalhe "Fonte dos dados". Nenhum indicador numérico de confiança.
- Ordem por campo: marca → relatos → 10ML (projeção). Catálogo: fixação em **324** perfumes (era 103), projeção em **287**, duração da projeção em **64** (era 0). Entre os 218 perfumes com popularidade no Brasil: fixação 71%, projeção 61%. Nos cards exibidos em 291 perfis simulados: fixação 23,7% e projeção 19,3%.
- `npm run build:catalog` confere cada item da base (id existente, mesma marca, nome e concentração) e para com erro se não conferir; só o campo `performance` mudou no catálogo. Nova ferramenta `tools/performance-import.mjs` (registro de pesquisa privado → base).
- **Somente informativo**: afinidade, ranking de popularidade, DNA olfativo e número de recomendações por categoria inalterados (teste compara o ranking com e sem o campo).
- Testes: 166 unitários e de integração; e2e 204/204 em navegador emulado.

## 1.4.5 — 2026-12-11 (desempenho estimado nos cards)

- **Fixação, projeção e duração da projeção** nos cards das recomendações, no mesmo padrão de Acordes, Notas, Clima e Ocasiões, marcadas como "estimativa", com o aviso "Desempenho estimado: varia conforme a pele, o clima e a aplicação." e a fonte do dado.
- Fontes, em ordem: (1) **a própria marca**, na página oficial do produto: Adel declara "Termômetro de fixação" (nível e "até N h") e "Projeção" — **103 perfumes**, lidos das páginas oficiais já guardadas pelo coletor (`tools/collect-performance.mjs`, nenhum pedido novo à loja), com revisão por campo `fato-verificado`; (2) **10ML Fragrance Index**, consulta ao vivo para os cards exibidos: escalas editoriais de 1 a 5 de fixação ("short" a "very long") e projeção ("skin scent" a "fills a room"), só quando a 10ML tem o **mesmo perfume na mesma concentração** (mesma casa, mesmo nome sem o rótulo de concentração); nada copiado para o repositório; crédito "Data: 10ML Fragrance Index" com link no card.
- Projeção em quatro níveis: discreta, moderada, forte, muito forte (Adel: Suave → discreta, Alta → forte, Muito alta → muito forte; 10ML: 1–2 → discreta, 3 → moderada, 4 → forte, 5 → muito forte, com a nota original "N de 5").
- Fixação em horas só quando a fonte declara horas (Adel: "Até 8 h · alta"). A 10ML não informa horas: o card mostra "Longa (4 de 5) · horas não informadas pela fonte", sem converter a escala em horas.
- **Duração da projeção**: nenhuma fonte usada declara esse dado; o campo mostra "Sem dados suficientes".
- Sem dado da fonte, perfume sem concentração conhecida ou concentração diferente da versão da 10ML → "Sem dados suficientes". Nada é deduzido da concentração, da família ou das notas.
- **Somente informativo**: o desempenho não entra no vetor olfativo, na afinidade, no ranking de popularidade nem na seleção das recomendações (teste compara o ranking com e sem o campo: idêntico). O catálogo só ganhou o campo `performance` nos 103 registros Adel; vetores e índice inalterados.
- Testes: 161 unitários e de integração; e2e 195/195 em navegador emulado (inclui um cenário com a 10ML simulada e o caso da 10ML fora do ar).

## 1.4.4 — 2026-12-09 (catálogo nacional da planilha do proprietário, cards sem fotos)

- **Planilha de perfumes nacionais do proprietário** (598 linhas: Natura 192, O Boticário 146, Jequiti 111, Avon 81, Eudora 68), mantida fora do repositório (`private/`). Nova ferramenta `tools/csv-to-lot.mjs` (planilha → lote privado) e revisão por campo com `npm run curation:review`. Resultado das 598 linhas: **557 novos completos, 12 parciais, 4 já existentes** (Club 6, Egeo Bomb Black, Kaiak, Kaiak Urbe: não reaplicados, nada sobrescrito; diferenças num relatório privado de oportunidades), **21 do mesmo perfume** (outro volume, miniatura, edição limitada, "2 unidades", embalagem de presente, outro nome) e **4 rejeitadas** (1 kit com vários perfumes, 3 perfumes capilares).
  - Preço descartado; volume só identifica; descrições nunca publicadas (em 85 linhas sem notas, só matérias-primas citadas explicitamente foram aproveitadas, sem pirâmide inventada); estação, intensidade, ocasião e "Inspirado em" não usados.
  - Concentração comercial preservada (Deo Parfum ≠ EDP; "Perfume" e "Colônia" sem concentração). Conflito entre a coluna e o título do produto deixa a concentração pendente (Biografia Masculino, Luna Nuit, Aura Alba Dourada, Homem Cor.agio Elixir, Floratta Red Passion, Imari Queen, Imari Rouge, Minnie Disney).
  - Biografia Feminino e Masculino separados (notas diferentes); Malbec Deo Colônia e Malbec EDP separados. Mesmo nome, mesmas notas e públicos diferentes = o mesmo perfume, com o público pendente (Essencial Oud). Pirâmide idêntica em perfumes de nomes diferentes = provável cópia entre linhas: notas pendentes (Kaiak Extremo, Humor a Dois, Humor Liberta).
  - Páginas oficiais **não conferidas** (Natura, O Boticário e Eudora recusam acesso automatizado; Jequiti e Avon não liberados): registros `parcial`, método `planilha-do-proprietario-fonte-oficial`.
  - Novas fichas: Jequiti (nacional) e Avon (casa norte-americana, categoria "outra", recomendável normalmente).
  - 31 sinônimos de matérias-primas em português (sem fundir materiais diferentes); acordes de fantasia e matérias brasileiras sem correspondência ficam como texto, sem peso.
- **Água de Cheiro**: domínio raiz `aguadecheiro.com.br` liberado; loja sem termos de uso e sem restrição a fatos encontrada. **45 perfumes (34 com notas)** pelo coletor; loções, kits e miniaturas fora; linha Momentos (30 ml) = o mesmo perfume. O coletor passa a separar rótulos de etapa escritos na mesma linha e nunca guarda trechos de texto como nota.
- **Fotos de frascos desligadas na interface** (`APP_CONFIG.features.bottleImages = false`): nenhuma foto, placeholder ou ícone na busca, na seleção e nas recomendações, e nenhum arquivo de `assets/bottles/` é baixado. Cards tipográficos (marca, nome em serifa, afinidade, categoria, família, concentração, acordes, notas, clima, ocasiões). Registro de imagens e licenças mantidos; gráfico radar e imagem para Stories inalterados.
- **Elegibilidade por evidência olfativa**: só de busca (sem dados) e só com família nunca são recomendados; 1–2 notas (ou só caráter) têm afinidade limitada a 79%; 3+ notas, cálculo normal. Substitui o fator 0,9 da v1.4.3. Perfume selecionado com poucos dados mostra uma nota discreta.
- **Popularidade no Brasil**: 184 → 217 fragrâncias específicas (218 registros: Malbec vale para Deo Colônia e EDP) (Malbec, Lily, Egeo Dolce, Floratta Blue, Quasar Classic, Essencial, Far Away Original e outras), curadoria editorial pendente de revisão; só desempata afinidades próximas.
- **Catálogo**: 3.232 → **3.846 perfumes**; 264 → **267 casas**; perfumes de casas brasileiras 737 → **1.271**.
- Testes: 151 unitários e de integração; e2e em navegador emulado (Playwright), não em aparelhos físicos.

## 1.4.3 — 2026-12-09 (curadoria por campo, catálogo nacional)

- **Nova política de curadoria** (`docs/CURATION-POLICY.md`): informação factual (nome, marca, concentração, notas e família declaradas, perfumista, ano, público) pode ser catalogada sem licença quando nenhuma restrição é encontrada; textos, descrições, fotos e a estrutura ou seleção de bases proprietárias nunca são copiados; nada é coletado contra termos ou bloqueios de acesso. Referências: Lei 9.610/1998, art. 7º XIII e §2º, art. 8º e art. 29 (sem parecer jurídico definitivo).
- **Revisão por campo** (`fieldReview`): cada campo publicado tem situação (fato verificado, fato pendente, classificação editorial, estimativa algorítmica, licença aberta verificada, autorização expressa verificada, direitos pendentes, uso restrito, uso não aprovado), fundamento e fonte. Restrições de foto ou texto não bloqueiam fatos; restrições de reprodução bloqueiam só os campos cobertos. Licenças nunca são inventadas.
- **Lote de curadoria 01 reavaliado**: 0 → **25 incorporados**, **2 parciais** (Maison Viegas Private Island e French Avenue Vulcan Black Friday: notas e família com direitos pendentes), 0 pendentes.
- **Catálogo nacional**: 5 → **737 perfumes** de casas brasileiras — Thera 197, Azza 139, Adel 103, LAB 8 50, Sapientiae 29, Amyi 20; In The Box 168 e Maison Viegas 16 só de identificação. Coletor `tools/collect-store-facts.mjs`: só lojas sem restrição de coleta automatizada ou de uso (com restrição de reprodução, só identificação), robots.txt respeitado, uma página a cada 1,5 s, parada em HTTP 403/429, cache fora do Git; lê só fatos declarados (notas, família, concentração, público, inspiração declarada pela marca); kits, body splash, cabelo e outros produtos ficam de fora.
- **Casas internacionais**: Paris Corner (255), Rayhaan (46, só identificação), French Avenue (uso restrito).
- **Wikidata (CC0)**: 121 perfumes só de identificação (nome, casa, ano, perfumista), encontráveis na busca e excluídos das recomendações; fabricantes e licenciados não viram "casa".
- **Catálogo**: 2.078 → **3.232 perfumes**; 187 → **264 casas**. ~124 sinônimos PT/EN de matérias já existentes (sem fundir materiais diferentes).
- **Imagens**: 14 → **19** (5 do Open Beauty Facts, CC BY-SA 3.0: Baccarat Rouge 540 EDP, Angel EDP, Aura EDP, J'adore EDP, Fahrenheit EDT), todas conferidas no navegador. Imagens e dados continuam independentes: nenhum perfume deixa de ser recomendado por falta de foto.
- **Popularidade no Brasil**: 180 → 184 fragrâncias (Kaiak, Kaiak Urbe, Egeo Bomb Black, Club 6), curadoria editorial pendente de revisão; só desempata, a afinidade não muda.
- **Busca**: o nome é comparado sem artigo inicial, público e concentração final ("the one for men" traz The One for Men primeiro); "for men/for women" pesa mais que a concentração na ordenação.
- **Recomendação**: perfume sem notas (só família, classificação editorial) recebe fator 0,9; nenhuma afinidade é exibida como 100%.
- Testes: 143 unitários e de integração; e2e 173/173 em navegador emulado (Playwright), não em aparelhos físicos.

## 1.4.2 — 2026-12-09 (curadoria externa, lote 01)

- **Lote de curadoria 01** (27 registros, 19 casas) revisado registro a registro: **0 incorporados, 27 pendentes**. Todos chegaram sem licença de reutilização (`license: null`) e com revisão de direitos pendente, e nenhuma das casas tem política que permita reutilização no projeto; Nuancielo vem ainda de fonte secundária. O arquivo bruto e a conversão ficam fora do repositório público (`private/`, no `.gitignore`); só marca, nome, situação e motivo foram publicados (`data/source/curation-status.json`, `docs/CATALOG-COVERAGE.md`).
- **Nova ferramenta `npm run curation:review`**: converte o lote para o formato do catálogo por marca, normaliza notas, família e concentração, verifica permissões (dupla trava: base de reutilização **e** revisão aprovada pelo proprietário), procura duplicidades na base local, nas fichas por marca e na Scento/10ML ao vivo, e só incorpora com `--aplicar` o que for permitido. Recusa gravar a saída em caminho publicado pelo Git.
- **Deo Parfum e Deo Colônia** passam a ser concentrações do catálogo, preservadas como a marca declara (nunca convertidas para EDP/EDC; perfumes diferentes na deduplicação). Os 3 Deo Colônia da L'Occitane au Brésil ganharam a concentração declarada pela marca.
- **Notas**: 30 sinônimos em português da mesma matéria-prima (ex.: Hortelã = menta, Groselha preta = cassis, Ládano = láudano); 13 notas distintas ou de fantasia ficaram sem correspondência, sem fusão de materiais diferentes.
- **Valentino**: "Born in Roma Extradose" e "Born in Roma Purple Melancholia" (Scento, sem Donna/Uomo) conferidos com as fichas oficiais e unificados com as versões **Donna** (pirâmide e concentração idênticas; a Uomo tem outras notas e, no Purple Melancholia, é Eau de Toilette). Como valentino.com vende a Uomo com o nome curto, a unificação só vale quando notas e concentração conferem. Catálogo: 2.080 → 2.078.
- **Travas**: o build recusa importações sem licença ou com revisão pendente; `import:check` recusa lotes de curadoria.
- Testes: 134 unitários e de integração; e2e completo em navegador emulado (Playwright), não em aparelhos físicos.

## 1.4.1 — 2026-12-09 (deduplicação entre fontes)

- **Tony Iommi Deified (Xerjoff)** aparece uma vez só: "Deified Tony Iommi Parfum" (Scento) e "Tony Iommi Deified" (10ML) são a mesma versão (mesma casa, Parfum, pirâmide idêntica, conferida em 2026-12-09) e viram um perfume canônico; os outros nomes ficam como apelidos de busca. "Tony Iommi Monkey Special" continua separado.
- **Regra única de identidade** (`js/services/identity.js`) usada no build do catálogo e na busca ao vivo (base local, Scento e 10ML): casa sem "By" e sem sufixos (Paris, London, Parfums Prives…), nome sem a marca e sem a concentração escrita no fim, nomes alternativos verificados com evidência registrada. Na amostra de buscas gravada, 74 pares que a regra antiga (marca e nome exatos) deixava duplicados passam a ser unificados; nenhum duplicado visível restante.
- **Flankers e concentrações diferentes nunca são unificados**: Sauvage, Sauvage Elixir, Sauvage Parfum e Sauvage EDP; Khamrah e Khamrah Qahwa; Fakhar e Fakhar Extrait; "Wanted" e "Wanted Eau de Parfum" continuam separados (testes incluídos).
- **Catálogo**: 2.085 → 2.080 perfumes, unificando 5 duplicados entre fontes, todos conferidos: Phantom Parfum (Fragrance Hunter × Scento), Irresistible (Givenchy, dois registros Scento), Uomo Born in Roma, La Nuit Trésor e Aqua Allegoria Forte Nerolia Vetiver (palavras em outra ordem, pirâmides conferidas). Nomes ambíguos da Scento ("Born in Roma Extradose", "Born in Roma Purple Melancholia", sem Donna/Uomo) ficaram separados, para revisão.
- Testes: 126 unitários e de integração; e2e completo em navegador emulado (Playwright), não em aparelhos físicos.

## 1.4.0 — 2026-12-09 (Fase 4 consolidada)

- **Busca**: a mesma regra de relevância vale para a base local, a Scento e a 10ML. Todas as palavras distintivas precisam corresponder; só a marca ou uma palavra genérica em comum não bastam ("egeo bomb black" não traz Black Opium; "amouage outlands" só traz Outlands; "queen of arabia" não traz Queen of Silk). Concentração e "for men/for women" só reordenam. Sem resultado relevante, a tela diz "não encontrado" e oferece o cadastro manual. Testes negativos incluídos.
- **10ML Fragrance Index** integrada ao vivo (gratuita, sem chave, uso comercial e cache permitidos): busca e candidatos de recomendação, com o crédito "Data: 10ML Fragrance Index" em cada perfume. Nada é copiado para o GitHub. Casas que a 10ML não cobre (HTTP 400) não suspendem a fonte.
- **Presença da fragrância** substitui "intensidade" em todo o app (Discreta, Equilibrada, Marcante, Muito marcante, Depende da ocasião), com frases naturais por resposta; testes salvos com os valores antigos são migrados.
- **Resultado mais limpo**: sem "Confiança da análise" (só uma orientação quando há poucos dados), sem a faixa sobre público desconhecido, sem a etiqueta "Externo". Perfumes sem público conhecido nunca são excluídos.
- **Cartões de recomendação objetivos**: imagem, nome, marca, afinidade; categoria, família e concentração (quando conhecidas); acordes, notas, clima e ocasiões, com estimativas identificadas; fonte num detalhe expansível. Aviso fixo sobre afinidade e decants.
- **Conversão**: painel lateral fixo (`position: sticky`) a partir de 1100 px com o grupo gratuito de ofertas no WhatsApp e o Instagram; nas telas menores, os mesmos cards uma vez, depois das recomendações. Sem pop-ups e sem enviar dados do visitante.
- **Versão publicada**: rodapé com versão do app e do catálogo; a versão do catálogo é um hash do conteúdo, e o service worker busca o catálogo na rede primeiro e troca o cache a cada publicação.
- **Catálogo**: 2.095 → 2.085 perfumes, removendo 10 duplicados do Fragrance Hunter que repetiam registros da Scento com a marca no nome ("Homme Intense" = "Dior Homme Intense"); nenhuma fragrância perdida. As 18 notas sem correspondência foram resolvidas: 5 sinônimos verificados e 13 matérias distintas (nenhuma fusão de materiais diferentes).
- **Auditoria de cobertura** ampliada: amostra original de 100 itens (inalterada) + amostra complementar fixa de 200 itens em 8 segmentos (25 cada), medidas na base local, na Scento, na 10ML e no combinado (`docs/COVERAGE-AUDIT.md`, `npm run audit:live`). Combinado: 86% da amostra original e 72,5% da complementar (meta de 95% não atingida; nacionais dependem de autorização). A busca agora consulta as fontes externas também quando a base local não tem o nome exato (ex.: "hawas" só com "Hawas Ice"), e palavras curtas não viram outras por erro de digitação.
- **Documentação**: autorizações por marca com modelos individualizados (`docs/BRAND-AUTHORIZATIONS.md`), procedimento e proteção de chaves dos provedores e diferença entre MCP e integração do app (`docs/PROVIDERS.md`), fontes, imagens e metodologia atualizadas.
- Testes: 119 unitários e de integração; e2e completo (173 verificações) aprovado, em navegador emulado (Playwright), não em aparelhos físicos.

## 1.3.0 — 2026-12-09 (Fase 4: expansão do catálogo)

- **Catálogo**: 1.489 → 2.095 perfumes e 162 → 187 casas. Nova base aberta **Fragrance Hunter** (CC BY 4.0): +606 perfumes como "dados parciais", com a página de origem de cada lista de notas. Nunca substitui a Scento nem a curadoria por marca.
- **Wikidata** (CC0): completa ano e perfumistas vazios, com origem registrada por campo.
- **Imagens**: 13 fotos de frascos do Open Beauty Facts (CC BY-SA 3.0), conferidas uma a uma (14 no total).
- **Busca**: apelidos de marca (ysl, ck, mfk, pdm, jpg, d&g…), nomes compactos (n5, 9pm) e nome sem a marca ("Code"). Desempate leve para perfumes com popularidade documentada.
- **Auditoria de cobertura** (`docs/COVERAGE-AUDIT.md`): amostra fixa de 100 perfumes populares no Brasil, independente das listas do proprietário. 80/100 encontrados (74 antes dos ajustes de busca); nenhum perfume do catálogo deixa de ser encontrado.
- **Atualização contínua**: `npm run update:sources` (Scento, Fragrance Hunter, Wikidata), `npm run import:check` para planilhas CSV/JSON autorizadas, workflow manual ampliado.
- Testes: 105 unitários e de integração; e2e completo aprovado.

## 1.2.0 — 2026-12-08 (Fase 3)

- **Persistência corrigida**: só testes incompletos ficam salvos (chave `progresso:v2`). Ao gerar o resultado, as respostas são apagadas; o resultado fica só na memória da página. Voltar ao início, reabrir, usar o histórico do navegador ou abrir `#resultado` começa do zero. Dados de versões antigas são descartados. Cache de catálogo preservado. "Editar minhas avaliações" continua funcionando.
- **Popularidade no Brasil** como desempate: dentro da faixa de afinidade (mínimo 80%, margem de 7 pontos), perfumes populares passam à frente. Afinidade exibida, perfil e exclusões inalterados. Estrutura independente (`data/source/popularity-br.json`, 180 fragrâncias, curadoria editorial pendente de revisão). Selo discreto nos cartões.
- **Categorias corrigidas**: origem, posicionamento e categoria separados; Amouage é Nicho (origem Omã). Correções documentadas em `data/source/house-classification.json`.
- **Grupo de ofertas**: seção "Agora você sabe o que procurar." após as recomendações, com link configurável em `js/config.js` (`offersGroupUrl`, só https). Fica oculta enquanto não houver link válido.
- **Imagens de frascos** nas sugestões de busca, na seleção e nas recomendações: só imagens autorizadas, para o perfume e a concentração exatos, hospedadas no site, com carregamento preguiçoso, sem corte e com placeholder neutro. Registro de origem e licença validado no build (`docs/IMAGES.md`).
- **Catálogo**: Chanel (6, Wikipédia CC BY-SA, parcial), L'Occitane au Brésil (5, site oficial), ZARA como prioritária. 1.478 → 1.489 perfumes. Situação de cada site oficial documentada.
- Testes: 97 unitários e de integração e 104 verificações e2e (incluindo dois usuários seguidos, imagens indisponíveis e CTA com e sem link).

## 1.1.0 — 2026-12-08 (Fase 2)

- **Preços removidos integralmente**: pergunta de faixa, campo na base, limitação exibida, testes e documentação. Preferências antigas salvas têm o campo descartado.
- Scento Perfume Database confirmada na versão mais recente (2026.10.29). O build lê a versão do `datapackage.json`, confere `perfumes.csv` com `perfumes.jsonl` e registra as alterações feitas sobre a base CC BY 4.0.
- Catálogo próprio por marca (`data/source/brands/`) com validação automática: fonte com URL e data, status de verificação, bloqueio de dados gerados por IA, de termos INCI e de pirâmides copiadas para contratipos. 18 marcas brasileiras estruturadas.
- **Os 8 registros nacionais preliminares saíram da produção** por falta de fonte verificável. O catálogo local passa de 1.486 para 1.478 perfumes.
- Scento Perfume API **validada ao vivo** (`npm run test:live`, 8/8) e diagnóstico no navegador (`tests/live/diagnostico.html`).
- Links opcionais do Fragrantica desativados até a verificação dos termos.
- Seção "Metodologia, fontes e privacidade" ampliada: atribuição, licença, versão, alterações e escopo da licença.
- Novos documentos: `docs/DATA-SOURCES.md`, `docs/CATALOG-COVERAGE.md` (gerado), `docs/PROGRESS.md`, `docs/AUTHORIZATION-REQUEST-TEMPLATE.md`.
- Workflow de atualização do catálogo passa a ser só sob demanda.
- Testes: 77 unitários e de integração (buscas obrigatórias, flankers, concentrações, público, dados incompletos, só base local, ausência de preços) e e2e atualizado.

## 1.0.0 — 2026-12-08

Primeira versão pública.

- Jornada completa: início, seleção e avaliação de perfumes, preferências opcionais, resultado e recomendações.
- Catálogo local com 1.486 fragrâncias: 1.478 da Scento Perfume Database (CC BY 4.0, snapshot 29/10/2026) e 8 registros editoriais de perfumaria nacional (pendentes de revisão).
- Busca complementar na Scento Perfume API, com cache, timeout, controle de concorrência e suspensão automática.
- Motor olfativo determinístico (vetores de 17 dimensões, cosseno, Jaccard, recorrência, penalização contextual, confiança).
- Taxonomia com 420 matérias-primas traduzidas para o português.
- Imagem 1080 × 1920 para Stories gerada localmente; compartilhamento nativo; cópia de link.
- Registro manual de perfumes não encontrados.
- Service worker para funcionamento parcial sem conexão.
- Testes unitários (41) e de ponta a ponta (Instagram/iPhone, Android, desktop).
- Workflows: testes em Pull Requests e atualização do catálogo.
