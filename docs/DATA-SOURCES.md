# Controle de fontes de dados

Registro das fontes avaliadas para o catálogo da Descoberta Olfativa, com licença, permissões e situação de cada integração.
A disponibilidade pública de um site **não** é tratada como autorização para reproduzir seu catálogo, e o `robots.txt` **não** é tratado como licença.
Quando os termos não puderam ser lidos, a fonte fica como **Não verificada** e nenhuma integração dependente dela é habilitada.

Última revisão: **2026-12-08**.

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
| Fragrantica | Não verificada | **Desativada**: dados e links |
| Noteboxd | Uso restrito (exige autenticação e tem limites) | **Desativada** |
| Chanel (chanel.com/br) | Uso restrito, autorização pendente | Nenhuma |
| Sites das marcas brasileiras | Não verificada | Nenhuma: catálogo por marca aguardando fontes |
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
| Status | Nenhum dado coletado. A Chanel também está ausente do dataset e da API da Scento. |
| Caminho | Pedir autorização com o modelo de `docs/AUTHORIZATION-REQUEST-TEMPLATE.md` ou encontrar uma base aberta licenciada que contenha a casa. |

### Marcas brasileiras

| Marca | Site oficial | Verificação (2026-12-08) | Classificação |
|---|---|---|---|
| Natura | https://www.natura.com.br | HTTP 403 ao acesso automatizado; termos não lidos | Não verificada |
| O Boticário | https://www.boticario.com.br | HTTP 403 ao acesso automatizado; termos não lidos | Não verificada |
| Granado | https://www.granado.com.br | HTTP 403 ao acesso automatizado; termos não lidos | Não verificada |
| LAB 8, Azza Parfums, Nuancielo, Amyi, In The Box, Adel Perfumes, Maison Viegas, Thera Perfumes, Sapientiae Niche | domínio a confirmar pelo proprietário | não consultado | Não verificada |
| Eudora, Phebo, Mahogany, L'Occitane au Brésil, Avatim, Água de Cheiro (complementares) | domínio a confirmar pelo proprietário | não consultado | Não verificada |

O bloqueio 403 não foi contornado. Caminhos possíveis, por marca:

1. **Curadoria manual permitida.** Se os termos da marca, lidos num navegador, permitirem citar fatos (nome, concentração, notas), registre cada perfume em `data/source/brands/br/<marca>.json` com `sources[].url`, `checkedAt` e `type: "site-oficial"`.
2. **Autorização.** Envie o modelo de `docs/AUTHORIZATION-REQUEST-TEMPLATE.md`. O envio é decisão do proprietário: nenhuma mensagem foi enviada.
3. **Revendedor autorizado ou loja especializada**, se os termos permitirem. Nesse caso o status máximo é `parcial`.

## Rede do ambiente de desenvolvimento

Neste ambiente (Claude Code na nuvem), o proprietário autorizou um ambiente dedicado, `descoberta-olfativa`, com estes domínios liberados: `www.scento.com`, `www.fragrantica.com`, `www.chanel.com`, `www.natura.com.br`, `www.boticario.com.br` e `www.granado.com.br`.
Para incluir outros domínios (por exemplo, os sites oficiais das demais marcas), use o menu do ambiente na barra de título da sessão: **Edit → Network access → Allowed domains**. As instruções estão em https://code.claude.com/docs/en/cloud-environments#network-access.
Liberar um domínio na rede só permite o acesso técnico. **Não é autorização de reutilização**: os termos de cada fonte continuam valendo.
