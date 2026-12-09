# Controle de fontes de dados

Registro das fontes avaliadas para o catálogo da Descoberta Olfativa, com licença, permissões e situação de cada integração.
A disponibilidade pública de um site **não** é tratada como autorização para reproduzir seu catálogo, e o `robots.txt` **não** é tratado como licença.
Quando os termos não puderam ser lidos, a fonte fica como **Não verificada** e nenhuma integração dependente dela é habilitada.

Última revisão: **2026-12-09** (Fase 4: expansão do catálogo).

## Classificações

| Classificação | Significado |
|---|---|
| Licença aberta verificada | Licença pública lida e compatível com armazenamento, adaptação e redistribuição, respeitadas as condições. |
| Consulta autorizada | Termos lidos permitem consultar sob demanda, mas não incorporar ou redistribuir o conteúdo. |
| Curadoria permitida | Permite registrar manualmente fatos (nome, concentração, notas) com citação da fonte. |
| Autorização pendente | É necessária permissão do titular. Há um modelo de solicitação em `docs/AUTHORIZATION-REQUEST-TEMPLATE.md`. |
| Uso restrito | Os termos lidos proíbem a reutilização pretendida sem consentimento. |
| Não verificada | Os termos não foram lidos (inacessíveis ou ainda não consultados). |

## Resumo

| Fonte | Classificação | Integração |
|---|---|---|
| Scento Perfume Database (dataset) | Licença aberta verificada | **Ativa**: base local |
| Scento Perfume API | Consulta autorizada | **Ativa**: busca complementar ao vivo, validada em 2026-12-08 |
| Fragrance Hunter — Fragrance Notes Dataset | Licença aberta verificada (CC BY 4.0) | **Ativa**: +606 perfumes e 25 casas, como "dados parciais" |
| Wikidata | Licença aberta verificada (CC0) | **Ativa**: só completa ano e perfumistas vazios |
| Open Beauty Facts | Licença aberta verificada (base ODbL; fotos CC BY-SA 3.0) | **Ativa**: 13 imagens de frascos; dados de produto não usados (só INCI, sem notas) |
| Fragrantica | Não verificada | **Desativada**: dados e links |
| Noteboxd | Uso restrito (exige autenticação e tem limites) | **Desativada** |
| Chanel (chanel.com/br) | Uso restrito, autorização pendente | Nenhuma (site não usado) |
| Wikipédia em inglês (artigos de perfumes) | Licença aberta verificada (CC BY-SA 4.0) | **Ativa**: 6 perfumes Chanel como "parcial", com atribuição por registro |
| Wikimedia Commons (imagens) | Licença por arquivo | **Ativa**: 1 imagem em domínio público (ver `docs/IMAGES.md`) |
| L'Occitane au Brésil (site oficial) | Curadoria permitida | **Ativa**: 5 perfumes verificados, leitura manual com citação |
| Azza Parfums (site oficial) | Autorização pendente | Nenhuma em produção: 1 registro de amostra retido |
| ZARA (zara.com) | Não verificada | Nenhuma: verificação anti-robô |
| Demais sites das marcas brasileiras | Não verificada | Nenhuma (ver tabela abaixo) |
| Popularidade no Brasil (`popularity-br.json`) | Curadoria editorial própria, pendente de revisão | **Ativa**: só desempate entre afinidades próximas |
| Registro manual do usuário | Dado do próprio usuário | **Ativo**: identificado como "Informado por você" |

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

### Fragrance Hunter — Fragrance Notes Dataset

| Campo | Registro |
|---|---|
| Página oficial | https://fragrancehunter.ai/studies/fragrance-notes-dataset |
| Arquivo | https://fragrancehunter.ai/studies/data/fragrance-notes-dataset.json (espelho publicado pelo autor: `github.com/jfp-lets-go/fragrance-notes-dataset`) |
| Licença | **CC BY 4.0** ("licensed CC BY 4.0 and free to reuse with credit"), declarada na página e no próprio arquivo (`licenseName`) |
| Proveniência | Cada lista de notas aponta a página de onde foi tirada (site oficial da marca ou varejista). A página declara que as 14 famílias de acordes **não** vêm do Fragrantica. Nenhum campo do Fragrantica é usado |
| Cobertura | Versão 01/12/2026: 1.315 linhas, 1.064 fragrâncias, 100 marcas. Notas em topo/coração/fundo quando a fonte separa; sem ano, perfumista ou imagens |
| Integração | `tools/lib/fragrance-hunter.mjs` limpa títulos de varejo (tamanho, "spray", "Cologne for Men"…), extrai a concentração, normaliza a marca e descarta não perfumes (sabonete líquido, desodorante) e títulos truncados. Entram só perfumes ausentes do catálogo: 606 adicionados, 406 já existentes, 49 duplicados internos, 3 excluídos |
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
| Adel Perfumes | domínio presumido inexistente (DNS) | confirmar com o proprietário | Não verificada |
| Maison Viegas | www.maisonviegas.com.br → maisonviegas.com.br | termos e produtos no domínio sem "www", não liberado | Não verificada |
| Thera Perfumes | domínio presumido inexistente (DNS) | confirmar com o proprietário | Não verificada |
| Sapientiae Niche | https://www.sapientiaeniche.com.br | página protegida por senha (loja fechada) | Não verificada |
| Eudora, Phebo, Avatim | sites oficiais | HTTP 403 | Não verificada |
| Mahogany, Água de Cheiro | sites oficiais | HTTP 200, sem link para termos de uso | Não verificada |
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
| Fragplace (RapidAPI) | **Autorização pendente** | Exige chave do proprietário (1.000 requisições/mês grátis) e leitura dos termos de armazenamento |
| Fraganty | **Autorização pendente** | Chave gratuita pedida por e-mail pelo proprietário |
| ScentRev | **Autorização pendente** | Exige chave |
| Noteboxd | **Autorização pendente** | Exige chave e um proxy no servidor (a chave não pode ir para o site) |
| Perfume Picks, ScentVerdict, Parfica (MCP) | Não verificadas | Proveniência dos dados não comprovada |
| Lista "awesome-perfume-apis" (Scento, CC0) | Consultada | Usada como roteiro de investigação |
| Azza Parfums | Autorização pendente | A coleta em lote do catálogo foi recusada pelo controle de segurança; 1 registro de amostra retido |

Para as fontes pendentes, o proprietário pode usar o modelo de `docs/AUTHORIZATION-REQUEST-TEMPLATE.md` no canal de contato indicado na página de cada API. Nenhuma mensagem foi enviada e nenhum contrato foi aceito. Chaves nunca vão para o site nem para o GitHub: uma API com chave só pode entrar por um proxy no servidor ou por importação offline.

## Rede do ambiente de desenvolvimento

Neste ambiente (Claude Code na nuvem), o proprietário autorizou um ambiente dedicado, `descoberta-olfativa`, com estes domínios liberados: `www.scento.com`, `www.fragrantica.com`, `www.chanel.com`, `www.natura.com.br`, `www.boticario.com.br` e `www.granado.com.br`. Na Fase 3 entraram `www.zara.com`, `en.wikipedia.org`, `pt.wikipedia.org`, `commons.wikimedia.org`, `upload.wikimedia.org` e os sites das marcas brasileiras (`www.lab8.com.br`, `www.azzaparfums.com.br`, `www.nuancielo.com.br`, `www.amyi.com.br`, `www.intheboxperfumes.com.br`, `www.adelperfumes.com.br`, `www.maisonviegas.com.br`, `www.theraperfumes.com.br`, `www.sapientiaeniche.com.br`, `www.eudora.com.br`, `www.phebo.com.br`, `www.mahogany.com.br`, `br.loccitaneaubresil.com`, `www.avatim.com.br`, `www.aguadecheiro.com.br`).

Na Fase 4 entraram `query.wikidata.org`, `www.wikidata.org`, `world.openbeautyfacts.org`, `static.openbeautyfacts.org`, `images.openbeautyfacts.org`, `parfumbible.com` e `fragrancehunter.ai`.

Domínios que ainda faltam, **só depois de o proprietário confirmar que são oficiais**: `amyi.co`, `intheboxperfumes.com.br`, `maisonviegas.com.br` e os domínios reais de Adel Perfumes e Thera Perfumes.
Para incluir outros domínios (por exemplo, os sites oficiais das demais marcas), use o menu do ambiente na barra de título da sessão: **Edit → Network access → Allowed domains**. As instruções estão em https://code.claude.com/docs/en/cloud-environments#network-access.
Liberar um domínio na rede só permite o acesso técnico. **Não é autorização de reutilização**: os termos de cada fonte continuam valendo.
