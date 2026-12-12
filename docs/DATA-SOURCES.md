# Controle de fontes de dados

Registro das fontes avaliadas para o catálogo da Descoberta Olfativa, com licença, permissões e situação de cada integração.
A disponibilidade pública de um site **não** é tratada como autorização para reproduzir textos, fotos ou a estrutura do seu catálogo, e o `robots.txt` **não** é tratado como licença. Desde a v1.4.3, **fatos** sobre um produto (nome, concentração, notas e família declaradas, perfumista, público) são catalogados em estrutura própria quando nenhuma restrição é encontrada nos termos, no robots.txt ou no acesso; ver `docs/CURATION-POLICY.md`.
Quando os termos não puderam ser lidos, a fonte fica como **Não verificada** e nenhuma integração dependente dela é habilitada.

Última revisão: **2026-12-09** (v1.4.3, política de curadoria por campo: `docs/CURATION-POLICY.md`).

## Classificações

| Classificação | Significado |
|---|---|
| Licença aberta verificada | Licença pública lida e compatível com armazenamento, adaptação e redistribuição, respeitadas as condições. |
| Consulta autorizada | Termos lidos permitem consultar sob demanda, mas não incorporar ou redistribuir o conteúdo. |
| Curadoria permitida | Permite registrar manualmente fatos (nome, concentração, notas) com citação da fonte. |
| Curadoria factual permitida (v1.4.3) | Nenhuma restrição a fatos encontrada (termos lidos ou ausentes, robots.txt permite, sem bloqueio): fatos catalogados em estrutura própria; textos e fotos não. Restrições registradas em `sourcePolicy.restrictions`. |
| Autorização pendente | É necessária permissão do titular. Há um modelo de solicitação em `docs/AUTHORIZATION-REQUEST-TEMPLATE.md`. |
| Uso restrito | Os termos lidos proíbem a reutilização pretendida sem consentimento. |
| Não verificada | Os termos não foram lidos (inacessíveis ou ainda não consultados). |

## Resumo

| Fonte | Classificação | Integração |
|---|---|---|
| Scento Perfume Database (dataset) | Licença aberta verificada | **Ativa**: base local |
| Scento Perfume API | Consulta autorizada | **Ativa**: busca complementar ao vivo, validada em 2026-12-08 |
| 10ML Fragrance Index | Consulta autorizada (uso comercial e cache permitidos, crédito obrigatório) | **Ativa (v1.4)**: busca e candidatos ao vivo; nada importado para o GitHub |
| Fragrance Hunter — Fragrance Notes Dataset | Licença aberta verificada (CC BY 4.0) | **Ativa**: +596 perfumes e 25 casas, como "dados parciais" |
| Wikidata | Licença aberta verificada (CC0) | **Ativa**: completa ano e perfumistas vazios; 121 perfumes só de identificação (v1.4.3) |
| Open Beauty Facts | Licença aberta verificada (base ODbL; fotos CC BY-SA 3.0) | **Ativa**: 18 imagens de frascos; dados de produto não usados (só INCI, sem notas; 3 produtos Natura, 0 O Boticário e 0 Eudora em 2026-12-09) |
| Fragrantica | Não verificada | **Desativada**: dados e links |
| Noteboxd, Fraganty, ScentRev, Fragplace, Fragella | Exigem chave do proprietário | **Desativadas**: ver `docs/PROVIDERS.md` (procedimento e proteção da chave) |
| Perfume Picks, ScentVerdict, Parfica | Só MCP (assistentes de IA) | **Não utilizáveis pelo app** |
| Chanel (chanel.com/br) | Uso restrito, autorização pendente | Nenhuma (site não usado) |
| Wikipédia em inglês (artigos de perfumes) | Licença aberta verificada (CC BY-SA 4.0) | **Ativa**: 6 perfumes Chanel como "parcial", com atribuição por registro |
| Wikimedia Commons (imagens) | Licença por arquivo | **Ativa**: 1 imagem em domínio público (ver `docs/IMAGES.md`) |
| L'Occitane au Brésil (site oficial) | Curadoria permitida | **Ativa**: 5 perfumes verificados, leitura manual com citação |
| Lojas oficiais de casas brasileiras (v1.4.3): Thera, Azza, Adel, LAB 8, Sapientiae, Amyi | Curadoria factual permitida (restrições: imagens, textos) | **Ativa**: fatos das páginas de produto pelo coletor `tools/collect-store-facts.mjs` (ver ficha abaixo) |
| In The Box, Rayhaan (lojas oficiais) | Curadoria factual permitida | **Ativa, só identificação**: notas só em texto corrido ou ausentes |
| Maison Viegas, French Avenue | Uso restrito (termos proíbem reprodução/uso sem autorização) | Só nome, marca e concentração; notas e família com direitos pendentes |
| Paris Corner (loja oficial) | Curadoria factual permitida | **Ativa**: 255 perfumes |
| Mahogany | Não verificada (termos só carregam por script) | Nenhuma |
| Água de Cheiro (aguadecheiro.com.br, v1.4.4) | Curadoria factual permitida (restrições: imagens, textos) | **Ativa**: 45 perfumes (34 com notas) das páginas de produto pelo coletor (domínio raiz liberado na v1.4.4) |
| Planilha de perfumes nacionais do proprietário (v1.4.4): Natura, O Boticário, Jequiti, Avon, Eudora | Dado do proprietário compilado das páginas oficiais; não é autorização automática | **Ativa**: revisão por campo, `verification.status: parcial`; páginas oficiais **não conferidas** (HTTP 403 ou domínio não liberado). Preço, descrições, estimativas e "Inspirado em" não usados |
| ZARA (zara.com) | Não verificada | Nenhuma: verificação anti-robô |
| Natura, O Boticário, Eudora, Granado, Phebo, Avatim, Nuancielo, ZARA | Acesso recusado (HTTP 403); termos não lidos — tratados como restritos (imagens, textos, coleta automatizada) | Nenhuma coleta; registros do lote 01 e, para Natura, O Boticário e Eudora, da planilha do proprietário (v1.4.4) |
| Jequiti, Avon (v1.4.4) | Não verificada (domínios não liberados; nenhuma coleta) | Só os registros da planilha do proprietário. Avon é casa norte-americana (categoria "outra"), recomendável normalmente |
| Popularidade no Brasil (`popularity-br.json`) | Curadoria editorial própria, pendente de revisão | **Ativa**: só desempate entre afinidades próximas |
| Registro manual do usuário | Dado do próprio usuário | **Ativo**: identificado como "Informado por você" |

## Coleta de fatos em lojas oficiais (v1.4.3)

| Campo | Registro |
|---|---|
| Ferramenta (v1.4.4: + Água de Cheiro; rótulos de etapa na mesma linha, "Família Olfativa: … Topo: … Corpo: … Fundo: …", são separados) | `tools/collect-store-facts.mjs` (lógica em `tools/lib/store-facts.mjs`; testes em `tests/store-facts.test.mjs` com páginas fictícias) |
| Plataformas | Nuvemshop (páginas de produto do sitemap) e Shopify (`/products.json`, interface pública da loja) |
| Quando roda | Só para casas com `sourcePolicy.classification` sem restrição de coleta automatizada ou de uso (`coleta-automatizada`, `uso-nao-aprovado` impedem a coleta) |
| Cuidados | robots.txt respeitado; uma página a cada 1,5 s; para no primeiro HTTP 403 ou 429, sem contornar; cache em `private/coleta/cache` (fora do Git) |
| O que é lido | Nome do produto, concentração, notas por etapa, família, perfumista e público **declarados** na página; inspiração declarada pela própria marca no título ou endereço; código de barras quando publicado |
| O que não é usado | Textos de venda, descrições autorais, avaliações, preços e fotos; produtos que não são perfume (kits, body splash, cabelo, miniaturas, sabonete…) |
| Registro | `verification.method: "extracao-automatica-pagina-oficial"`, link da página, data, e `fieldReview` por campo; família e subfamília são classificação editorial da Descoberta Olfativa a partir da família declarada |
| Resultado em 2026-12-09 | Thera 197, Azza 139, Adel 103, LAB 8 50, Sapientiae 29, Amyi 20, In The Box 168 (só identificação), Maison Viegas 16 (só identificação, uso restrito), Paris Corner 255, Rayhaan 46 (só identificação) |

## Fichas

### Scento Perfume Database (dataset aberto)

| Campo | Registro |
|---|---|
| URL | https://github.com/Scento-com/perfume-dataset · https://www.scento.com/perfume-database |
| Verificação | 2026-12-08: `datapackage.json` lido (versão **2026.10.29**). Último commit em 01/11/2026 ("snapshot and citation date 2026-10-29"). |
| Licença | Creative Commons Attribution 4.0 International (CC BY 4.0): https://creativecommons.org/licenses/by/4.0/ |
| Consulta | Permitida |
| Armazenamento | Permitido |
| Adaptação | Permitida, com indicação das alterações |
| Redistribuição | Permitida, com atribuição, licença e indicação das alterações |
| Uso em recomendação | Permitido |
| Restrições de automação | Nenhuma para o download do repositório público |
| Atribuição exigida | "Scento — https://www.scento.com/perfume-database", com link para a licença |
| Status | Ativa. Arquivos usados: `perfumes.jsonl` (base), `perfumes.csv` (conferência: 1.479 linhas, mesmos ids, 0 divergências, 0 adições), `houses.csv` (160 casas: categoria e país), `materials.csv` (420 matérias-primas). |
| Alterações realizadas | Tradução de notas e matérias-primas para pt-BR; mapeamento de famílias para a taxonomia própria; normalização de concentrações; remoção de 1 duplicata interna (Afnan Supremacy Collector's Edition); derivação algorítmica de vetores, acordes, intensidade, clima e ocasião; público inferido só do nome comercial. As descrições em inglês não são usadas. |
| Limitações | Não inclui Chanel, perfumaria brasileira nem várias casas árabes e de nicho (ver `docs/CATALOG-COVERAGE.md`). Sem gênero declarado e com ano e perfumista em poucos registros. |
| Escopo da licença | A licença CC BY 4.0 vale para esses dados. O código, o design e os textos da Descoberta Olfativa são autorais e não estão sob essa licença. |

### Scento Perfume API (ao vivo)

| Campo | Registro |
|---|---|
| URL | https://www.scento.com/api/perfume/v1 · OpenAPI: https://www.scento.com/api/perfume/v1/openapi.json (versão 1.0.0) |
| Verificação | 2026-12-08: termos (seção 22, "Scento Perfume API") e OpenAPI lidos; testes ao vivo executados. |
| Licença | "Scento terms of service": https://www.scento.com/terms-of-service#perfume-api. **Não** é a CC BY 4.0 do dataset. |
| Consulta | Permitida: "You may use it to look things up … and to build tools that read from it." |
| Armazenamento | Apenas cache temporário. A API envia `Cache-Control: public, max-age=3600`, e o app usa cache de 1 h. |
| Adaptação | Normalização para exibição e cálculo, sem incorporação à base. |
| Redistribuição | Não permitida em massa: "You may not … copy it wholesale to rebuild a competing catalogue". As respostas **não** entram na base local. |
| Uso em recomendação | Permitido como consulta sob demanda. |
| Restrições de automação | "You may not overload it with automated requests, work around its limits". O app usa no máximo 2 requisições simultâneas, consulta só quando a busca local tem menos de 4 resultados e suspende por 2 min após 2 falhas. |
| Atribuição exigida | Manter a linha `cite` ("Scento Perfume API, scento.com") e o link `scento_page` de cada resposta. Não apresentar respostas como endossadas pelas casas. |
| Status | **Ativa e validada ao vivo** em 2026-12-08. Os testes usaram rede real, sem mocks (ver abaixo). |
| Limitações | Serviço "as is", que pode mudar ou sair do ar. A busca é aproximada, então termos ausentes trazem resultados parecidos de outras casas. Alguns perfumes vêm sem pirâmide, só com uma lista de notas. Não há cabeçalhos de limite de requisições. |

Testes ao vivo executados (`npm run test:live`, 8/8 aprovados):
- endpoint oficial com JSON e CORS `Access-Control-Allow-Origin: *`;
- busca por nome e por marca;
- notas resolvidas na taxonomia;
- ausência de resultados;
- timeout;
- endpoint indisponível (404) com circuit breaker;
- deduplicação no catálogo híbrido;
- atribuição.

Também foi executado o diagnóstico no navegador (Chromium) a partir de outra origem, e todas as etapas passaram. Após a publicação, abra `https://rohmayer.github.io/descoberta-olfativa/tests/live/diagnostico.html` e clique em **Executar diagnóstico**.

Cobertura extra da API em relação ao dataset: o OpenAPI informa "1,600+" perfumes. Em consulta pontual, Xerjoff (Naxos, Alexandria II) está na API mas não no dataset. Esses perfumes aparecem na busca ao vivo e **não** são copiados para a base local.

### 10ML Fragrance Index (v1.4)

| Campo | Registro |
|---|---|
| URL | https://10ml.com/perfume-api · API: https://mcp.10ml.com/api/v1 · Termos: https://mcp.10ml.com/terms |
| Verificação | 2026-12-09: termos lidos (versão de 07/11/2026); API testada ao vivo (busca, detalhe, filtros, CORS). |
| Termos | Gratuita, sem chave; uso comercial permitido; cache permitido; crédito visível "Data: 10ML Fragrance Index" com link obrigatório; ritmo educado; avisar contact@10ml.com antes de volume alto. Conteúdo editorial, sem imagens. Redistribuição integral num repositório público não é tratada nos termos. |
| Classificação | **Consulta autorizada** |
| Cobertura | 6.018 perfumes, 249 casas, 285 notas (designer, nicho, árabe, indie, celebridade). Sem Chanel, ZARA e marcas brasileiras. |
| Desempenho (v1.4.6) | **Desativado na v1.5.0** (nenhuma consulta de desempenho). Histórico: só `projection` (1 "skin scent" a 5 "fills a room") dos perfis editoriais completos (`format=detailed`), consultada ao vivo só para os cards exibidos sem projeção conhecida e só para o mesmo perfume na mesma concentração; a escala `longevity` não define horas e não é usada; 404 ("não está no índice") é ausência legítima, não falha. Crédito no card. Nada gravado no repositório. |
| Status | **Ativa** como fonte ao vivo (busca e candidatos; desempenho desativado na v1.5.0), com crédito em cada perfume. Nenhum registro importado para o GitHub. Para alto volume ou cópia no repositório: modelo de pedido em `docs/PROVIDERS.md`. |

### Fragrance Hunter — Fragrance Notes Dataset

| Campo | Registro |
|---|---|
| Página oficial | https://fragrancehunter.ai/studies/fragrance-notes-dataset |
| Arquivo | https://fragrancehunter.ai/studies/data/fragrance-notes-dataset.json (espelho publicado pelo autor: `github.com/jfp-lets-go/fragrance-notes-dataset`) |
| Licença | **CC BY 4.0** ("licensed CC BY 4.0 and free to reuse with credit"), declarada na página e no próprio arquivo (`licenseName`) |
| Proveniência | Cada lista de notas aponta a página de onde foi tirada (site oficial da marca ou varejista). A página declara que as 14 famílias de acordes **não** vêm do Fragrantica. Nenhum campo do Fragrantica é usado |
| Cobertura | Versão 01/12/2026: 1.315 linhas, 1.064 fragrâncias, 100 marcas. Notas em topo/coração/fundo quando a fonte separa; sem ano, perfumista ou imagens |
| Integração | `tools/lib/fragrance-hunter.mjs` limpa títulos de varejo (tamanho, "spray", "Cologne for Men"…), extrai a concentração, normaliza a marca e descarta não perfumes (sabonete líquido, desodorante) e títulos truncados. Entram só perfumes ausentes do catálogo: 596 adicionados, 417 já existentes, 48 duplicados internos, 3 excluídos. Na v1.4, a comparação passou a ignorar a marca no início ou no fim do nome dos dois lados ("Homme Intense" = "Dior Homme Intense"), o que removeu 10 duplicados de registros da Scento |
| Exibição | "Fonte dos dados: Fragrance Hunter (CC BY 4.0), notas publicadas no site oficial da marca / pela varejista X — dados parciais", com links. Crédito também em "Sobre" |
| Atualização | `npm run update:sources` ou `node tools/fetch-fragrance-hunter.mjs` (recusa o arquivo se a licença mudar) |

### Wikidata

| Campo | Registro |
|---|---|
| Licença | **CC0** (dados estruturados) |
| Consulta | Uma única consulta SPARQL em `query.wikidata.org` (`tools/fetch-wikidata.mjs`): itens que são perfume (P31/P279* Q131746) com marca, data e criador |
| Cobertura | 414 perfumes, 224 com marca. Não traz notas |
| Integração | Só preenche `year` e `perfumers` vazios, quando marca e nome batem com um único item; grava `fieldSources` (`wikidata:Q…`). Resultado: 57 correspondências, 18 anos, 7 perfumistas, 2 ambíguas ignoradas |

### Open Beauty Facts

| Campo | Registro |
|---|---|
| Licença | Base: ODbL; conteúdos individuais: DbCL; **fotos de produtos: CC BY-SA 3.0**. Os termos avisam que marcas e desenhos de embalagem podem ter direitos de terceiros |
| Cobertura | 464 produtos de perfume consultados. Os dados trazem ingredientes INCI, **não notas olfativas**: não foram usados como notas |
| Integração | Imagens: comparação exata de marca, nome e concentração e conferência visual do rótulo. 13 aceitas, 13 recusadas (rótulo ilegível ou foto ruim). Ver `docs/IMAGES.md` |

### Relatos públicos de desempenho (v1.4.6 — inativa desde a v1.5.0)

| Item | Detalhe |
|---|---|
| Conteúdo | Números e níveis de fixação, projeção e duração da projeção relatados em páginas públicas: lojas e revendedores com avaliações de clientes, blogs e revistas, fóruns (Basenotes e outros), avaliações de consumidores (Reclame Aqui, Influenster, Notino, Walmart e outros). 1.036 referências de 312 sites para 226 perfumes |
| Uso | Fatos numéricos consolidados (mediana, faixa recorrente); nenhum texto das avaliações é reproduzido. Endereços guardados em `data/source/performance/relatos.json` |
| Verificação | `relatos-de-busca`: números lidos nos resultados de busca, sem abrir cada página individualmente; nenhuma página foi declarada como conferida |
| Exclusões | Fragrantica e Parfumo (e páginas que consolidam dados deles), sites com estimativas modeladas, marketing da marca, anúncios, outras concentrações/versões/flankers, original de contratipos |
| Status | **Inativa** desde a v1.5.0: dados preservados no arquivo interno, sem uso na interface nem no catálogo; nenhuma pesquisa nova |

### Fragrantica

| Campo | Registro |
|---|---|
| URL | https://www.fragrantica.com/Terms-of-Service.phtml |
| Verificação | 2026-12-08: o site respondeu **HTTP 403** ao acesso automatizado e os termos não puderam ser lidos. |
| Licença | Desconhecida (termos não lidos) |
| Consulta, armazenamento, adaptação, redistribuição e uso em recomendação | Não verificados, portanto não utilizados |
| Restrições de automação | O site bloqueia acesso automatizado. Nada de scraping, crawling ou bases derivadas. |
| Atribuição | Não aplicável |
| Status | **Desativada**, incluindo os links opcionais (`linksEnabled: false`). Nenhum conteúdo do Fragrantica é usado, direta ou indiretamente. |
| Para reativar os links | Ler os termos manualmente num navegador, registrar aqui a cláusula que permite links e mudar `providers.fragrantica.linksEnabled` em `js/config.js`. |

### Noteboxd

| Campo | Registro |
|---|---|
| Situação | Exige autenticação (chave), tem limites de requisição e condições próprias de armazenamento e redistribuição. |
| Status | **Desativada**. Nenhuma chave é exposta e nenhum plano pago foi contratado. A ativação futura exige um proxy próprio que guarde a chave. |

### Chanel

| Campo | Registro |
|---|---|
| URL | https://www.chanel.com/br/ · Termos: https://www.chanel.com/br/aviso-legal/ |
| Verificação | 2026-12-08: site acessível; termos lidos. |
| Cláusula relevante | Item 3 dos Termos e Condições de Uso: "Nenhum tipo de conteúdo presente nos sites e páginas pode ser copiado, reproduzido, republicado, salvo, publicado, transmitido ou distribuído de qualquer forma que seja, exceto para fins de exibição, sem o prévio consentimento por escrito de CHANEL." |
| Classificação | **Uso restrito, autorização pendente** |
| Status | Nada coletado do site oficial. A Chanel também está ausente do dataset e da API da Scento. |
| Fonte secundária (Fase 3) | Wikipédia em inglês, CC BY-SA 4.0: Égoïste, Antaeus, Bleu de Chanel, Coco, Coco Mademoiselle e Nº 5 (artigos com notas). Só fatos olfativos (notas, ano, perfumista, família), com URL e atribuição em cada registro e status **parcial**. Allure, Chance e Gabrielle não têm artigo próprio (HTTP 404). Bleu de Chanel fica sem concentração porque o artigo não separa EDT/EDP/Parfum. |
| Caminho | Pedir autorização com o modelo de `docs/AUTHORIZATION-REQUEST-TEMPLATE.md` para confirmar os dados e ampliar a linha. |

### Wikipédia e Wikimedia Commons

| Campo | Registro |
|---|---|
| Licença | Textos: CC BY-SA 4.0. Imagens: licença por arquivo, conferida na página de cada arquivo no Commons. |
| Uso | Fatos olfativos de artigos, com atribuição; nenhum texto reproduzido. Imagens só quando a licença permite e a concentração pode ser confirmada. |
| Acesso | A API (`w/api.php`) respondeu HTTP 429 neste ambiente (IP compartilhado); páginas de artigo lidas individualmente, com pausas e identificação do robô. Nada coletado em lote. |

### L'Occitane au Brésil

| Campo | Registro |
|---|---|
| URL | https://br.loccitaneaubresil.com · Termos: https://br.loccitaneaubresil.com/pt-br/termoscondicoes.html |
| Verificação | 2026-12-08: termos lidos. Tratam de compras, entregas e trocas, sem cláusula sobre reprodução de conteúdo. |
| Classificação | **Curadoria permitida** (fatos com citação, sem reprodução de textos ou imagens) |
| Status | 5 perfumes com pirâmide publicada pela marca: Deo Colônia Brésil, Deo Colônia Capim-Limão, Deo Colônia Cumaru Instinto, Caju (EDP) e Luz de Amburana (EDP em óleo). Cinco páginas sem pirâmide ficaram de fora. |

### Azza Parfums

| Campo | Registro |
|---|---|
| URL | https://www.azzaparfums.com.br |
| Verificação | 2026-12-08: as páginas de produto declaram concentração, família e notas próprias de cada "inspiração olfativa". Nenhum termo de uso localizado (só políticas de privacidade, frete e trocas). |
| Classificação | **Autorização pendente** |
| Status | A coleta em lote das cerca de 60 páginas de perfume foi recusada pelo controle de segurança do ambiente, como extração de catálogo sem autorização, e não foi feita. Um registro de amostra (Laide Selle, notas da própria Azza) fica fora da produção até a autorização. |
| Caminho | Enviar o modelo de autorização (decisão do proprietário). |

### ZARA

| Campo | Registro |
|---|---|
| URL | https://www.zara.com |
| Verificação | 2026-12-08: resposta de ~2 KB com verificação anti-robô; nenhum conteúdo nem termo legível. |
| Classificação | Não verificada. Categoria de recomendação: designer (moda acessível). |
| Status | Prioritária, sem registros. Precisa de fonte oficial legível ou autorização. |

### Marcas brasileiras

| Marca | Site oficial | Verificação (2026-12-08) | Classificação |
|---|---|---|---|
| Natura | https://www.natura.com.br | HTTP 403 ao acesso automatizado; termos não lidos | Não verificada |
| O Boticário | https://www.boticario.com.br | HTTP 403 ao acesso automatizado; termos não lidos | Não verificada |
| Granado | https://www.granado.com.br | HTTP 403 ao acesso automatizado; termos não lidos | Não verificada |
| LAB 8 | https://www.lab8.com.br | HTTP 200 com corpo vazio (conteúdo por script) | Não verificada |
| Azza Parfums | https://www.azzaparfums.com.br | acessível; sem termos de uso | Autorização pendente |
| Nuancielo | https://www.nuancielo.com.br | HTTP 403 | Não verificada |
| Amyi | amyi.com.br → amyi.co | redireciona para domínio não liberado; confirmar se é o oficial | Não verificada |
| In The Box | www.intheboxperfumes.com.br → intheboxperfumes.com.br | redireciona para o domínio sem "www", não liberado | Não verificada |
| Adel | https://useadel.com.br (informado pelo proprietário) | 2026-12-09: aviso legal (perfumes "inspirados", "não são cópias") e política de privacidade; sem termos de reutilização | Autorização pendente |
| Maison Viegas | www.maisonviegas.com.br → maisonviegas.com.br | termos e produtos no domínio sem "www", não liberado | Não verificada |
| Thera | https://www.theracosmeticos.com.br/perfumaria (informado pelo proprietário) | 2026-12-09: termos de uso lidos, sem cláusula sobre reutilização ou propriedade intelectual | Autorização pendente |
| French Avenue | uk.shopfrenchavenue.com (informado pelo proprietário) | 2026-12-09: HTTP 403 ao acesso automatizado | Autorização pendente (Vulcan Feu e Baie disponíveis pela 10ML) |
| Lattafa | lattafa.com · lattafastore.com.br | 2026-12-09: HTTP 403 e HTTP 451 | Autorização pendente (base local + 10ML) |
| Sapientiae Niche | https://www.sapientiaeniche.com.br | página protegida por senha (loja fechada) | Não verificada |
| Eudora, Phebo, Avatim | sites oficiais | HTTP 403 | Não verificada |
| Mahogany | site oficial | HTTP 200; termos só carregam por script | Não verificada |
| Água de Cheiro | https://aguadecheiro.com.br (domínio raiz; o "www" só redireciona) | 2026-12-09: loja Nuvemshop, sem termos de uso publicados; política de trocas sem cláusula sobre reprodução; robots.txt permite produtos | Curadoria factual permitida (v1.4.4) |
| Jequiti | https://www.jequiti.com.br | domínio não liberado; nada acessado | Não verificada (dados só da planilha do proprietário) |
| L'Occitane au Brésil | https://br.loccitaneaubresil.com | termos lidos (ver ficha) | Curadoria permitida |

O bloqueio 403 não foi contornado. Caminhos possíveis, por marca:

1. **Curadoria manual permitida.** Se os termos da marca, lidos num navegador, permitirem citar fatos (nome, concentração, notas), registre cada perfume em `data/source/brands/br/<marca>.json` com `sources[].url`, `checkedAt` e `type: "site-oficial"`.
2. **Autorização.** Envie o modelo de `docs/AUTHORIZATION-REQUEST-TEMPLATE.md`. O envio é decisão do proprietário: nenhuma mensagem foi enviada.
3. **Revendedor autorizado ou loja especializada**, se os termos permitirem. Nesse caso o status máximo é `parcial`.

## Fontes investigadas na Fase 4 e não integradas

| Fonte | Situação | Motivo |
|---|---|---|
| Parfum Bible | Descartada | "Public API access is closed" |
| FragDB, ParfumDB, conjuntos do Kaggle com dados do Fragrantica, TidyTuesday (Parfumo), fragscrape | Descartadas | Extração não autorizada de Fragrantica ou Parfumo |
| MainMaxton/scent-shelf-data | Descartada | Mistura linhas copiadas do Parfumo |
| Fragella API | Descartada por ora | Plano gratuito de 20 requisições por mês; proveniência dos dados não documentada |
| 10ML Fragrance Index | **Integrada (v1.4)** | Ver ficha acima |
| Fragrance Hunter (nova versão) | Sem novidade | Última versão conferida em 2026-12-09: 2026-12-01, já integrada |
| Fragplace (RapidAPI) | **Dependente de credencial** | Exige conta RapidAPI e chave do proprietário (1.000 requisições/mês grátis) |
| Fraganty | **Dependente de credencial** | Chave gratuita pedida por e-mail pelo proprietário; 20 requisições/mês |
| ScentRev | **Dependente de credencial** | Chave gratuita ou OAuth; 300/dia |
| Noteboxd | **Dependente de credencial** | Conta e chave; 50/dia; exige proxy no servidor |
| Perfume Picks, ScentVerdict | Não utilizáveis pelo app | Só oferecem MCP (para assistentes de IA), sem API HTTP para o site |
| Parfica (MCP) | Não verificada | Só MCP; proveniência dos dados não comprovada |
| Lista "awesome-perfume-apis" (Scento, CC0) | Consultada | Usada como roteiro de investigação |
| Azza Parfums | Autorização pendente | A coleta em lote do catálogo foi recusada pelo controle de segurança; 1 registro de amostra retido |
| Perfumolic (perfumolic.com) | Indicação de parceria (lote de curadoria 01) | Possível feed/API de perfumaria nacional (a página da Nuancielo divulga 139 perfumes, número não auditado). Sem licença de reutilização confirmada; nada foi coletado. Pedir feed/API e autorização de processamento, exibição, cache e redistribuição, e imagens à parte |

## Curadoria externa (lotes)

**Lote 02 — planilha nacional do proprietário (v1.4.4)**: 598 linhas (Natura 192, O Boticário 146, Jequiti 111,
Avon 81, Eudora 68). Convertida por `tools/csv-to-lot.mjs` para um lote privado (`private/`, fora do Git) e
revisada por campo: 557 novos completos, 12 parciais (8 com a concentração em conflito com o título do
produto; Essencial Oud com públicos contraditórios; Kaiak Extremo, Humor a Dois e Humor Liberta com a mesma
pirâmide de outro perfume, notas pendentes), 4 já existentes (não reaplicados: Club 6, Egeo Bomb Black, Kaiak,
Kaiak Urbe), 21 linhas do mesmo perfume (outro volume, miniatura, edição limitada, embalagem de presente,
outro nome) e 4 rejeitadas (1 kit com vários perfumes, 3 perfumes capilares). Resumo público em `data/source/curation-status.json`. Checagem ao vivo na
Scento/10ML: ver `docs/PROGRESS.md`.

Lotes de registros pesquisados um a um, com a fonte de cada um, entregues ao proprietário para revisão de direitos. Procedimento e formato em `docs/DATA.md` ("Lote de curadoria externa"); situação de cada registro em `docs/CATALOG-COVERAGE.md`.

**Lote 01 (2026-12-09)**: 27 registros de 19 casas (17 nacionais e nicho brasileiro, 3 árabes, ZARA). **Incorporados: 0. Pendentes: 27.** Todos chegaram com `license: null` e `review_status: pending_reuse_review`, e nenhuma das 19 casas tem política que permita reutilização (15 "Não verificada", Azza "Autorização pendente", French Avenue, Paris Corner e Rayhaan sem ficha); Nuancielo vem ainda de fonte secundária. O arquivo bruto e a conversão ficam fora do repositório. Nenhum duplicado na base local, nas fichas por marca nem na Scento/10ML ao vivo. Se autorizado, o lote cobriria 1 busca da amostra original e 6 da complementar da auditoria (hoje nacionais 0/25).

Para as fontes pendentes, o proprietário pode usar o modelo de `docs/AUTHORIZATION-REQUEST-TEMPLATE.md` no canal de contato indicado na página de cada API. Nenhuma mensagem foi enviada e nenhum contrato foi aceito. Chaves nunca vão para o site nem para o GitHub: uma API com chave só pode entrar por um proxy no servidor ou por importação offline.

## Rede do ambiente de desenvolvimento

Neste ambiente (Claude Code na nuvem), o proprietário autorizou um ambiente dedicado, `descoberta-olfativa`, com estes domínios liberados: `www.scento.com`, `www.fragrantica.com`, `www.chanel.com`, `www.natura.com.br`, `www.boticario.com.br` e `www.granado.com.br`. Na Fase 3 entraram `www.zara.com`, `en.wikipedia.org`, `pt.wikipedia.org`, `commons.wikimedia.org`, `upload.wikimedia.org` e os sites das marcas brasileiras (`www.lab8.com.br`, `www.azzaparfums.com.br`, `www.nuancielo.com.br`, `www.amyi.com.br`, `www.intheboxperfumes.com.br`, `www.adelperfumes.com.br`, `www.maisonviegas.com.br`, `www.theraperfumes.com.br`, `www.sapientiaeniche.com.br`, `www.eudora.com.br`, `www.phebo.com.br`, `www.mahogany.com.br`, `br.loccitaneaubresil.com`, `www.avatim.com.br`, `www.aguadecheiro.com.br`).

Na Fase 4 entraram `query.wikidata.org`, `www.wikidata.org`, `world.openbeautyfacts.org`, `static.openbeautyfacts.org`, `images.openbeautyfacts.org`, `parfumbible.com` e `fragrancehunter.ai`. Na v1.4 entraram `mcp.10ml.com` e `10ml.com` (10ML Fragrance Index), `rohmayer.github.io` (conferência da versão publicada) e os domínios informados pelo proprietário (`www.useadel.com.br`, `www.theracosmeticos.com.br`, `uk.shopfrenchavenue.com`, `lattafa.com`, `www.lattafastore.com.br`), usados só para ler termos e avisos legais, e `chat.whatsapp.com` (conferência do link do grupo de ofertas).

Na v1.4.4 entrou `aguadecheiro.com.br` (domínio raiz da Água de Cheiro, onde ficam os produtos), a pedido do proprietário.

Domínios que ainda faltam, **só depois de o proprietário confirmar que são oficiais**: `amyi.co`, `intheboxperfumes.com.br`, `maisonviegas.com.br` e os domínios reais de Adel Perfumes e Thera Perfumes.
Para incluir outros domínios (por exemplo, os sites oficiais das demais marcas), use o menu do ambiente na barra de título da sessão: **Edit → Network access → Allowed domains**. As instruções estão em https://code.claude.com/docs/en/cloud-environments#network-access.
Liberar um domínio na rede só permite o acesso técnico. **Não é autorização de reutilização**: os termos de cada fonte continuam valendo.
