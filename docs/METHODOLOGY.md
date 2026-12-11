# Metodologia do algoritmo olfativo

Todo o cálculo é **determinístico**: as mesmas respostas com a mesma versão dos dados produzem sempre o mesmo resultado. Não há aleatoriedade, e a ordem em que os perfumes são adicionados não altera nada (as avaliações são ordenadas por identificador antes do cálculo; empates no ranking são desfeitos por popularidade e identificador).

O resultado descreve **preferências olfativas**. Não é diagnóstico psicológico nem inferência de personalidade, e o índice de afinidade mede **semelhança olfativa**, não probabilidade real de satisfação.

Código: `js/engine/`. Testes: `tests/engine.test.mjs`.

## 1. Espaço de características

Cada perfume é representado por um vetor em 17 dimensões:

fresco, cítrico, amadeirado, adocicado, gourmand, floral, especiado, ambarado, aromático, aquático, frutado, atalcado, couro, oud, incensado, verde, almiscarado.

As 16 primeiras correspondem às características que o usuário pode preferir ou evitar na Etapa 2; “almiscarado” cobre a família de almíscares.

### Blocos de evidência (`features.js`)

| Bloco | Origem | Peso |
|---|---|---|
| Família | família (1,0) + subfamília (0,5) da fonte, mapeadas para dimensões | 0,32 |
| Caráter/acordes | palavras de caráter da fonte (ex.: *warm*, *woody*) ou características editoriais/manuais | 0,33 |
| Notas | cada nota da pirâmide → dimensões da sua família de matéria-prima; saída 0,8 · coração 1,0 · fundo 1,1 | 0,35 |

Família e acordes somam 0,65 contra 0,35 das notas: **famílias e acordes predominam sobre notas isoladas**. Como cada nota é diluída na média do bloco, uma nota sozinha tem pouco peso.

Cada bloco é normalizado (L1) antes da ponderação, e o vetor final é normalizado (L2).

### Dados incompletos

- Só os blocos existentes entram; os pesos são **redistribuídos proporcionalmente** entre eles.
- Nada é inferido para preencher lacunas: um perfume sem dados olfativos tem vetor nulo e não participa.
- Como os vetores são normalizados, um perfume com 20 notas não “vale mais” do que um com 3 — **a quantidade de informação não favorece o perfume** na similaridade.
- A *evidência* (soma dos pesos dos blocos presentes) reduz levemente a influência de perfumes pouco documentados no perfil do usuário (fator 0,6 + 0,4 · evidência) e entra na confiança.

### Sinônimos

As notas são resolvidas para matérias-primas canônicas pelo nome, nomes alternativos da fonte e tradução em português (`data/olfactory-taxonomy.json`). Ingredientes distintos **não são fundidos** (ex.: âmbar, âmbar cinza e Ambroxan permanecem separados, cada um com seu mapeamento).

## 2. Perfil do usuário (`olfactory-profile.js`)

### Pesos das avaliações (ajustáveis em `DEFAULT_ENGINE_CONFIG`)

| Avaliação | Peso |
|---|---|
| Amo | +3 |
| Gosto | +1 |
| Não gosto | −2 |

Relação com o perfume: uso atualmente ×1,0 · já usei ×1,0 · conheço bem ×0,9 · experimentei ×0,8 · não informado ×0,9.

### Agregação positiva com recorrência

`P = Σ wᵢ · eᵢ · vᵢ / Σ wᵢ · eᵢ` (perfumes positivos; `e` = evidência).

Para cada dimensão calcula-se o **suporte**: a fração do peso positivo cujos perfumes apresentam a dimensão com intensidade relativa ≥ 30%. A dimensão é multiplicada por `0,55 + 0,45 · suporte`. Uma característica presente em vários perfumes amados ganha relevância; uma que aparece em um só perde.

### Penalização negativa com contexto

Para cada dimensão:

`penalidade = 0,6 · N · recorrência · volume · (1 − 0,8 · presença_positiva)`

- `N`: média ponderada da dimensão entre os perfumes rejeitados;
- `recorrência`: fração dos rejeitados em que a dimensão é relevante;
- `volume`: `min(1, nº de rejeitados / 3)` — uma única rejeição penaliza pouco;
- `presença_positiva`: força relativa da dimensão entre os aprovados — uma característica que também aparece forte nos perfumes amados é tratada como contexto, não como rejeição (contradições).

**Notas** só são marcadas como “possivelmente evitadas” quando aparecem em **dois ou mais** perfumes rejeitados e em **nenhum** aprovado. Uma nota isolada nunca é considerada responsável pela rejeição.

### Preferências explícitas

Características marcadas como preferidas somam 0,25 × a dimensão dominante; as evitadas somam 0,5 × à penalidade. O vetor final é `max(0, P + preferidas − penalidades)`, normalizado.

### Leituras derivadas

- **Acordes principais**: dimensões ≥ 55% da dominante (mínimo de três, se ≥ 30%).
- **Características secundárias**: entre 25% e 55%.
- **Afinidade por família**: cosseno entre o perfil e o protótipo de cada família.
- **Notas de maior afinidade**: relevância = Σ peso · posição × (0,4 + 0,6 · recorrência); notas presentes em 2+ perfumes positivos aparecem primeiro.
- **Presença da fragrância** (antes chamada "intensidade"): a informada pelo visitante (Discreta, Equilibrada, Marcante, Muito marcante ou Depende da ocasião). Se não for respondida, o resultado não exibe o campo nem a frase correspondente; o cálculo usa a média ponderada da presença estimada dos perfumes positivos.
- **Climas e ocasiões**: os informados; senão, os que aparecem em ≥ 50% do peso positivo (estações e horários de uso da fonte).
- **Contradições**: perfume rejeitado com cosseno ≥ 0,88 em relação a um aprovado.

### Perfis editoriais (`archetypes.js`)

Cada perfil (Elegância Contemporânea, Amadeirado Sofisticado, Gourmand Envolvente, Cítrico Refrescante, Oriental Intenso, Floral Atemporal, Aromático Versátil, Frescor Aquático, Especiado Vibrante, Âmbar Magnético, Minimalismo Olfativo, Exclusividade Resinosa, Frutado Luminoso, Verde Natural, Delicadeza Atalcada, Couro Marcante) tem um protótipo nas dimensões. O perfil predominante é o de maior cosseno; o secundário é o seguinte, se tiver cosseno ≥ 0,5 e diferença ≤ 0,2.

- **Contrastes Olfativos**: 3+ perfumes positivos com coerência média (cosseno entre pares) < 0,35.
- **Explorador Olfativo**: entropia normalizada do perfil ≥ 0,86 sem protótipo dominante.

O gênero não participa da escolha do nome.

### Confiança (uso interno)

Desde a v1.4 a confiança **não é exibida**. Ela só decide se o resultado mostra uma orientação simples quando há poucos dados (nível baixo: "Para um resultado mais preciso, avalie mais perfumes que você conhece, incluindo alguns de que não gosta.").

| Fator | Peso | Cálculo |
|---|---|---|
| Quantidade | 0,35 | 0,8 · min(1, positivos/5) + 0,2 · min(1, negativos/2) |
| Completude | 0,20 | média da completude dos registros avaliados |
| Consistência | 0,20 | coerência entre os positivos, reescalada |
| Diversidade | 0,15 | marcas e famílias distintas |
| Complementares | 0,10 | preferências respondidas (até 4) |

Multiplicada por 0,85 se houver contradições. Tetos: 1 positivo → 0,40; 2 positivos → 0,60. Níveis: alta ≥ 0,70 · moderada ≥ 0,45 · baixa. É apresentada como **estimativa metodológica, não como medida de precisão científica validada**.

## 3. Recomendações (`recommendation.js`)

### Pré-seleção de candidatos

O provedor local ordena **todo o índice** por cosseno entre o perfil e o vetor quantizado de cada perfume (menos 0,3 × semelhança ao vetor de rejeição), pega os 200 melhores + os 15 melhores de cada categoria e só então baixa os registros completos. Nenhuma consulta massiva é feita a APIs externas.

### Pontuação

`score = (0,62 · perfil + 0,18 · notas + 0,20 · contexto) / pesos disponíveis − penalidades`

- **perfil**: cosseno (vetor do usuário × vetor do perfume);
- **notas**: fração da pirâmide do candidato composta por notas relevantes para o usuário (média ponderada da relevância normalizada);
- **contexto**: média dos itens aplicáveis — intensidade (1 − |Δ|/3), clima, ocasião, público — **somente quando o usuário e o registro têm a informação**. Itens sem dado não são aplicados: um perfume sem público conhecido nunca é excluído nem penalizado, e não há aviso sobre isso no resultado.

Penalidades:

- semelhança > 0,82 com um perfume rejeitado: até −0,6;
- semelhança > 0,3 com o vetor de rejeição: até −0,25 × excesso;
- notas possivelmente evitadas: −0,015 cada;
- público explicitamente diferente do preferido: −0,15.

### Exclusões, diversidade e limiar

- Excluídos: perfumes avaliados e outras concentrações do mesmo perfume (mesma marca + nome). Flankers podem aparecer, sinalizados.
- Reordenação gulosa determinística: −0,02 por perfume da mesma marca já escolhido; −0,04 para quase-duplicatas (cosseno > 0,985).
- **Elegibilidade por evidência (v1.4.4)**: perfumes só de busca (sem dados) ou só com a família nunca são recomendados; perfumes com 1–2 notas (ou só caráter) têm afinidade limitada a 79%; com 3 notas ou mais, sem limite adicional. Detalhes em `docs/CURATION-POLICY.md`.
- Só são exibidos candidatos com score ≥ 0,55 e cosseno ≥ 0,6. Se nenhum atingir o limiar, a interface comunica a limitação em vez de mostrar recomendações artificiais.
- **Afinidade exibida** = score × 100, nunca 100% (teto 99%).

### Popularidade no Brasil (desempate entre afinidades próximas)

A popularidade **não entra no perfil, no DNA olfativo nem no cálculo da afinidade**. Ela só reordena candidatos já elegíveis (score ≥ 0,55 e cosseno ≥ 0,6, com todas as exclusões aplicadas):

1. Calcula-se a melhor afinidade entre os elegíveis do conjunto (a lista geral ou cada aba de categoria).
2. Forma-se a **faixa de priorização**: candidatos com afinidade ≥ max(80, melhor − 7).
3. Dentro da faixa, a ordem passa a ser por nível de popularidade (Muito popular › Popular › Reconhecida entre entusiastas › Menos conhecida › Não verificada) e, em empate, pela ordem original de afinidade. Fora da faixa, nada muda.
4. Se a faixa tiver menos de dois candidatos, ou se ninguém atingir 80%, a ordem por afinidade é mantida (o melhor disponível continua aparecendo).

Exemplo: desconhecido com 90% e popular com 87% → o popular vem primeiro. Popular com 82% diante de um desconhecido com 90% (fora da margem) → nada muda. A afinidade exibida continua sendo exatamente score × 100.

Parâmetros em `DEFAULT_RECOMMENDATION_CONFIG.popularity` (`enabled`, `minAffinity: 80`, `margin: 7`), conferidos contra resultados reais (as melhores afinidades costumam ficar entre 80 e 90).

**Fonte dos níveis** (`data/source/popularity-br.json`): estrutura própria, independente dos dados olfativos, por fragrância e não por marca. Não há métrica autorizada de vendas, avaliações ou buscas no Brasil; a classificação é **curadoria editorial preliminar** (`method: curadoria-editorial`, `reviewStatus: pendente-revisao-curador`), sem nenhum número inventado, e deve ser revisada por Roger Mayer. Perfumes não listados ficam como "Popularidade não verificada". O build recusa entradas que não existam no catálogo.

### Categoria de recomendação

Origem geográfica (`origin`), posicionamento de mercado e categoria de recomendação (`category`) são informações separadas. A categoria vem do tipo da casa na Scento, com correções documentadas em `data/source/house-classification.json` (posicionamento de nicho prevalece sobre geografia). Exemplo: Amouage tem origem em Omã, mas é **Nicho**, não Árabe. As abas usam só a categoria.

### Cartão de recomendação (v1.4)

Objetivo, sem parágrafos longos: imagem (ou placeholder), nome, marca e afinidade; etiquetas de categoria, família e concentração (só quando o dado existe — nada é inventado); e as características **acordes, notas, clima e ocasiões** (e, desde a v1.4.5, **fixação estimada, projeção estimada e duração da projeção**), com as estimativas identificadas. A origem dos dados fica num detalhe expansível ("Fonte dos dados"). Abaixo das recomendações, o aviso fixo: "O índice de afinidade mede semelhança olfativa com seu perfil e não é garantia de satisfação. Antes de comprar um frasco completo, experimente um decant/amostra fracionada para entender o comportamento na sua pele."

### Desempenho estimado (v1.4.6, somente informativo)

Cada card mostra **Fixação estimada**, **Projeção estimada** e **Duração da projeção**. Um aviso único, abaixo das recomendações: "As estimativas de fixação e projeção são baseadas em informações disponíveis e relatos de utilização, podendo variar conforme a pele, o clima e a aplicação." A origem de cada campo fica em "Fonte dos dados". Não há indicador numérico de confiança.

**Categorias de apresentação** (não são valores atribuídos arbitrariamente: cada uma resulta de dados da fonte):

- Fixação: "Até 4 horas", "4 a 6 horas", "6 a 8 horas", "8 a 10 horas", "10 a 12 horas", "12 horas ou mais".
- Projeção: Discreta, Moderada, Forte, Muito forte.
- Duração da projeção: horas, só quando há relatos suficientes.

| Fonte (ordem por campo) | O que fornece | Como entra |
|---|---|---|
| 1. Própria marca, página oficial (hoje: Adel, 103 perfumes) | nível de fixação "até N h" e rótulo de projeção | "até 6h" → "4 a 6 horas" (a escala da Adel é de 2 em 2 horas); Suave → Discreta, Moderada → Moderada, Alta → Forte, Muito alta/Extrema → Muito forte |
| 2. Base de relatos (`data/source/performance/relatos.json`, 174 perfumes) | relatos públicos independentes, um número ou faixa por relato | consolidação abaixo |
| 3. 10ML Fragrance Index, ao vivo | projeção de 1 a 5 (mesmo perfume, mesma concentração) | só quando falta a projeção: 1–2 Discreta, 3 Moderada, 4 Forte, 5 Muito forte; crédito "Data: 10ML Fragrance Index". A escala de fixação da 10ML não define horas e não é usada |

**Consolidação dos relatos** (`tools/lib/performance-consolidation.mjs`, determinística):

- cada relato é um número ou faixa de horas ("8–10 h", "12 h ou mais") ou um nível de projeção; relatos de fixação e de projeção/rastro são registrados separadamente (projeção não é confundida com fixação);
- **mínimo de 2 relatos** por campo; com menos, o campo fica "Sem dados suficientes";
- fixação: **mediana** dos pontos médios dos relatos → faixa que a contém (limite inferior incluído: 8 h → "8 a 10 horas"). A mediana não é puxada por um relato isolado (1 h ou 24 h entre vários de 8–10 h);
- projeção: mediana ordinal (com número par, o nível mais baixo dos dois centrais);
- duração da projeção: mediana dos inícios e mediana dos fins, em meias horas;
- consistência interna (alta, média, baixa: parcela de relatos compatíveis com a faixa) e número de relatos ficam na base, **não** na interface.

**Critérios da pesquisa**: português, inglês, espanhol e outros idiomas; lojas e revendedores com avaliações de clientes, blogs e revistas, fóruns (Basenotes e outros), avaliações de consumidores. Excluídos: Fragrantica e Parfumo (e páginas que dizem consolidar dados deles); sites que "projetam" ou "estimam" a fixação a partir das notas (não são relatos); descrições de marketing da própria marca; anúncios; relatos de outra concentração, versão, flanker ou lote anterior a reformulação citada; o perfume original quando o registro é um contratipo (e vice-versa). Registro sem concentração no catálogo só recebe relatos quando o perfume existe numa única concentração; com concentração diferente da dos relatos ou público ambíguo, o perfume é descartado. Nenhuma ferramenta de IA externa foi usada como fonte.

- Nada é deduzido da concentração, da família ou das notas.
- O campo `performance` não entra no vetor, na afinidade, no DNA, na popularidade nem na seleção (`js/services/performance.js`; teste `tests/performance.test.mjs`).

## 4. Estimativas do algoritmo

São sempre identificadas como estimativas:

- **Presença** (1–4, usada internamente): concentração (Cologne 1,3 · EDT 2,0 · EDP 2,6 · Parfum 3,1 · Extrait 3,2 · Elixir 3,4; desconhecida 2,4) ajustada pelo caráter (dimensões densas sobem, frescas descem).
- **Acordes predominantes** de cada perfume: dimensões ≥ 30% da dominante do seu vetor.
- **Clima**: verão → quente · inverno → frio · primavera/outono → ameno (estações da fonte).
- **Ocasiões**: dia → dia a dia, trabalho · noite (evening) → encontros, eventos · madrugada (night) → uso noturno, festas.

## 5. Catálogo com várias fontes

O build (`tools/build-catalog.mjs`) junta as fontes nesta ordem de prioridade: Scento Perfume Database, catálogo por marca, importações autorizadas, Fragrance Hunter. O primeiro registro de cada perfume prevalece; uma fonte posterior só **adiciona** perfumes ausentes e nunca troca um dado verificado por outro menos confiável.

- **Mesmo perfume** (`js/services/identity.js`, a mesma regra no build e na busca ao vivo entre base local, Scento e 10ML): mesma casa (sem "By" no início e sem sufixos como Paris, London, Parfums Prives: "By Kilian" = "Kilian Paris"), mesmo nome depois de tirar a marca do início ou do fim e a concentração escrita no fim ("Sauvage Eau de Parfum" → "Sauvage" + EDP), e concentrações compatíveis:
  - duas concentrações conhecidas precisam ser iguais;
  - uma concentração desconhecida só é unificada com uma concentração **declarada** pela fonte; se a concentração estiver escrita no nome ("Wanted Eau de Parfum"), o registro sem concentração ("Wanted") continua separado, porque o nome sem concentração costuma ser a versão original.
- **Nomes alternativos verificados** (`CANONICAL_NAMES` em `identity.js`): quando duas fontes escrevem o mesmo perfume com palavras em outra ordem ou de outro jeito, a unificação só entra depois de conferir casa, concentração e pirâmide, com a evidência registrada na própria entrada. O perfume aparece com um nome canônico e os outros nomes viram apelidos de busca. Exemplos: "Deified Tony Iommi Parfum" (Scento) = "Tony Iommi Deified" (10ML); "Born In Roma Uomo" = "Uomo Born in Roma"; "Tresor la Nuit" = "La Nuit Trésor".
- **Nomes ambíguos** (o mesmo nome usado para mais de uma versão) só são unificados com condição verificada (`conditionalAliases`): concentração e notas precisam conferir com a ficha oficial. Ex.: "Born in Roma Purple Melancholia" é a Donna (Eau de Parfum; ameixa, osmanthus, baunilha) **somente** com essa concentração e pirâmide, porque valentino.com vende a Uomo (Eau de Toilette; cardamomo, lavandim, coco) com o mesmo nome; "Born in Roma Extradose" é a Donna somente com cassis, rum e baunilha. Uma concentração declarada diferente da versão verificada nunca recebe o nome canônico.
- **Concentrações comerciais**: Deo Parfum e Deo Colônia são preservadas como a marca declara e nunca equivalem a Eau de Parfum ou Eau de Cologne (perfumes diferentes na deduplicação). Na estimativa de presença, não têm peso próprio (valor neutro), porque a marca não declara o teor.
- **Perfumes diferentes não são fundidos**: flankers ("Sport", "Intense", "Le Parfum"), concentrações diferentes e versões masculina e feminina com o mesmo nome continuam separados (nesse caso o nome ganha "for Men" ou "for Women", como no rótulo).
- **Enriquecimento por campo**: o Wikidata só completa campos vazios (ano, perfumistas), quando há um único item correspondente, e o campo guarda a origem (`fieldSources`).
- **Contratipos** nunca recebem a pirâmide do perfume original: cada registro usa só as notas publicadas para ele.
- O relatório do build (`data/catalog/build-report.json`) lista adições, duplicados, exclusões, novas casas e correspondências ambíguas.

## 6. Busca e relevância (v1.4)

A mesma regra vale para a base local, a Scento e a 10ML (`js/services/relevance.js`). A busca serve para **identificar** um perfume; recomendar perfumes parecidos é trabalho do algoritmo, nunca da busca.

1. A busca é dividida em palavras **distintivas** (nome e marca) e **leves** (concentração: edp, edt, parfum, extrait…). Palavras vazias ("de", "the"…) são ignoradas.
2. **Todas** as palavras distintivas precisam aparecer no resultado (exatas, como prefixo, ou com um erro de digitação pequeno). Uma palavra genérica em comum ("black", "queen") ou só a marca em comum **não** bastam: "egeo bomb black" não traz Black Opium; "amouage outlands" não traz outros Amouage; "queen of arabia" não traz Queen of Silk.
3. Quando a busca tem marca e nome, o nome precisa coincidir.
4. Ordem: nome exato › marca + nome exatos › concentração pedida › versão/flanker › apelidos verificados › correspondência parcial › erro de digitação.
5. Resultados externos que não passam pela regra são descartados (a contagem fica registrada em `remoteStatus`).
6. Sem resultado relevante, a interface diz que não encontrou e oferece o cadastro manual.

A cobertura real da busca é medida em `docs/COVERAGE-AUDIT.md` (amostras fixas, base local, cada fonte e combinado).
