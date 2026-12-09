# Fornecedores de dados — avaliação, permissões e limitações

Levantamento de dezembro de 2026, revisado em 09/12/2026 (Fase 4, v1.4). O controle formal de licenças e permissões está em `docs/DATA-SOURCES.md`, que prevalece sobre este documento.

## Resumo

| Fornecedor | Status | Motivo |
|---|---|---|
| Scento Perfume Database (dataset aberto) | **Ativo — base local** | CC BY 4.0: armazenamento, análise e redistribuição permitidos com atribuição |
| Fragrance Hunter (dataset aberto) | **Ativo — base local** | CC BY 4.0; +606 perfumes como "dados parciais" |
| Scento Perfume API | **Ativo: busca complementar, validada ao vivo** | Gratuita, sem chave, CORS `*`; termos lidos (seção 22) |
| 10ML Fragrance Index | **Ativo: busca e candidatos ao vivo (v1.4)** | Gratuita, sem chave, uso comercial e cache permitidos, crédito visível obrigatório |
| Catálogo próprio por marca | Ativo (Chanel via Wikipédia, L'Occitane au Brésil) | Só entram perfumes com fonte verificável |
| Noteboxd, Fraganty, ScentRev, Fragplace, Fragella | Desativados — **dependem de credencial do proprietário** | Exigem chave; ver "Provedores com chave" |
| Perfume Picks, ScentVerdict, Parfica | Não utilizáveis pelo app | Só oferecem MCP (para assistentes de IA), não uma API para o site |
| Fragrantica | **Desativado (dados e links)** | Termos inacessíveis (HTTP 403) e portanto não verificados |

## Scento Perfume Database (dataset)

- Repositório: https://github.com/Scento-com/perfume-dataset — página: https://www.scento.com/perfume-database
- **Licença: CC BY 4.0** (verificada no README e no arquivo LICENSE do repositório). Atribuição exigida: “Scento — https://www.scento.com/perfume-database”, exibida no rodapé, em “Metodologia, fontes e privacidade”, em cada recomendação e no manifesto do catálogo.
- Snapshot 29/10/2026: 1.479 perfumes (1.478 após deduplicação), 160 casas, 420 matérias-primas.
- Campos: família, família secundária, caráter, estações, horários, pirâmide (1.387 com pirâmide), concentração (1.228), popularidade, ano (80) e perfumista (69) **somente quando verificados**; sem gênero.
- Política da fonte: fatos retirados das páginas das próprias casas e de revendedores autorizados; descrições escritas pela Scento (não reproduzidas aqui).
- Cobertura por tipo de casa: designer 609 · nicho 386 · árabe 323 (Armaf, Afnan, Lattafa, Ajmal, Al Haramain, Rasasi, Swiss Arabian e outras 9) · tradicional 150 · artesanal 10.
- **Lacunas relevantes**: sem perfumaria brasileira; algumas casas muito conhecidas não estão na base (ex.: Chanel). Perfumes fora da base podem ser encontrados pela API (se existirem lá) ou informados manualmente.
- Versão em uso: **2026.10.29**, a mais recente em 08/12/2026. `perfumes.csv` foi conferido com o JSONL.
- Atualização: sob demanda, via workflow manual que abre Pull Request (nenhuma rotina agendada ativa).

## Scento Perfume API

- Docs: https://www.scento.com/developers/perfume-api · Código: https://github.com/Scento-com/perfume-api (MIT) · MCP: https://www.scento.com/mcp
- Base: `https://www.scento.com/api/perfume/v1` — `GET /perfumes?q=` (10 por página, paginação por `continuation`) e `GET /perfumes/{slug}`.
- Autenticação: nenhuma. Custo: gratuito. CORS: aberto (segundo o repositório oficial). Cotas: “no published request quota”.
- Termos (docs/limits-and-terms.md do repositório oficial): “Please cache answers, and keep your request rate reasonable”; respostas com cache de 1 h; proibido “copy it wholesale to rebuild a competing catalogue”, sobrecarregar ou contornar limites, ou apresentar respostas como endossadas por casas de perfumaria; manter a linha de citação “Scento Perfume API, scento.com” e o link `scento_page`.
- Termos completos (https://www.scento.com/terms-of-service#perfume-api, seção 22) **lidos em 08/12/2026**: uso para consultas e ferramentas permitido; proibido sobrecarregar, contornar limites, copiar integralmente para reconstruir catálogo concorrente ou apresentar respostas como endossadas pelas casas; serviço "as is".
- Uso na aplicação: só quando a base local retorna menos de 4 resultados; cache de 1 h (memória/sessão); 2 requisições simultâneas no máximo; suspensão automática após falhas; nenhuma consulta massiva; a recomendação usa a base local (mesma origem, já licenciada).
- **Validada ao vivo em 08/12/2026**: `npm run test:live` (8/8, rede real, sem mocks) e diagnóstico no navegador (`tests/live/diagnostico.html`), cobrindo CORS, busca, marca, notas, ausência de resultados, timeout, indisponibilidade, deduplicação e atribuição.

## Noteboxd Fragrance Developer API

- Docs: https://developers.noteboxd.com/ — **não acessível neste ambiente; nada verificado na fonte primária.**
- Segundo a lista pública *awesome-perfume-apis* (CC0, out/2026): REST (OpenAPI 3.2) com pirâmides, acordes, perfumistas, avaliações e estatísticas de uso; conta e **chave Bearer**; 50 chamadas/dia grátis; pago acima disso.
- Por que está desativado: uma chave Bearer não pode ficar no frontend público; termos de cache, armazenamento e redistribuição desconhecidos; a cota gratuita é baixa para uso público.
- Para ativar: revisar os termos, criar proxy no servidor que guarde a chave e devolva dados no formato interno, configurar `providers.noteboxd` em `js/config.js` e liberar o host do proxy na CSP.

## Fragrantica

- Termos: https://www.fragrantica.com/Terms-of-Service.phtml. **O site recusou o acesso (HTTP 403) em 08/12/2026, então os termos não foram verificados.**
- Não foi identificada API pública oficial. Conforme a diretriz do projeto: nenhum scraping, crawling, extração, endpoint interno ou base de terceiros derivada do Fragrantica (ex.: datasets “Fragrantica Perfumes” do Kaggle, FragDB) é utilizado.
- Uso atual: **nenhum**. Os links opcionais também estão desativados (`providers.fragrantica.linksEnabled: false`) até que o proprietário verifique os termos.

## 10ML Fragrance Index (v1.4)

- Página e termos: https://10ml.com/perfume-api · https://mcp.10ml.com/terms (lidos em 09/12/2026, versão de 07/11/2026) · OpenAPI: https://mcp.10ml.com/openapi.json
- Base: `https://mcp.10ml.com/api/v1` — `GET /perfumes?q=` (até 20 resultados), `GET /perfumes/{id}?format=detailed`, filtros por estilo/acorde.
- Custo: gratuito. Chave: nenhuma. CORS: aberto. Uso comercial: permitido. Cache: permitido.
- Condições: crédito visível **"Data: 10ML Fragrance Index"** com link para https://10ml.com/perfume-api (exibido em cada perfume vindo da 10ML, na busca e nas recomendações); ritmo de consulta educado; avisar contact@10ml.com **antes** de uso em alto volume; conteúdo editorial (sem imagens).
- Cobertura (09/12/2026): 6.018 perfumes, 249 casas, 285 notas; tipos de casa designer, nicho, árabe ("middle-eastern"), indie e celebridade. **Não cobre** Chanel, ZARA nem marcas brasileiras. Para casas que não cobre, responde HTTP 400 "not covered", tratado pelo app como "sem resultado" (não suspende a fonte).
- Uso no app: busca complementar (como a Scento) e candidatos de recomendação (até 2 consultas por resultado), cache de 6 h na sessão, relevância igual à da base local, troca automática por registro local quando o perfume já existe no catálogo.
- **Não importamos a base para o GitHub.** Os termos permitem uso e cache, mas não tratam de redistribuição integral num repositório público. Para isso, ou para volume alto, use o pedido abaixo.

**Canal oficial para alto volume ou redistribuição** — contact@10ml.com. Modelo (o envio é decisão do proprietário):

> Olá, equipe 10ML. Sou responsável pelo Descoberta Olfativa by Roger Mayer (https://rohmayer.github.io/descoberta-olfativa/), um teste olfativo gratuito que já usa a 10ML Fragrance Index com o crédito "Data: 10ML Fragrance Index". Gostaríamos de (1) confirmar se o volume atual (consultas sob demanda dos visitantes, com cache de 6 horas) está adequado e (2) saber se podemos guardar uma cópia dos dados factuais (nome, casa, concentração, família, acordes e notas) no repositório público do projeto no GitHub, com o mesmo crédito em cada registro, para reduzir chamadas à API. Ficamos à disposição para ajustar o uso às suas condições.

## Provedores com chave — como obter e como proteger

Os números abaixo são **declarados pelos próprios serviços** (ou pela tabela comparativa publicada em https://10ml.com/perfume-api) e não foram verificados por nós. Nenhuma conta foi criada, nenhuma chave foi pedida e nenhum termo foi aceito em nome do proprietário.

| Serviço | Endereço | Procedimento | Finalidade no projeto | Limites declarados | Condições a verificar |
|---|---|---|---|---|---|
| Fraganty | https://fraganty.ai/api-docs | Pedir chave gratuita por e-mail (indicado na documentação) | Busca complementar (109.425 perfumes declarados) | 20 requisições/mês no plano gratuito | Cache, armazenamento, atribuição, uso comercial |
| ScentRev | https://mcp.scentrev.com | Chave gratuita ou login OAuth | Busca complementar (126 mil+ declarados) | 300/dia, 1.500/semana | Idem; origem dos dados |
| Noteboxd | https://developers.noteboxd.com | Criar conta e gerar chave (ou OAuth) | Pirâmides, acordes, perfumistas | 50/dia grátis; pago acima | Idem |
| Fragplace (Fragrance API) | https://rapidapi.com/freeyourmusic-fragplace/api/fragrance-api | Conta no RapidAPI e assinatura do plano gratuito | Busca complementar | 1.000/mês grátis | Termos do RapidAPI e do fornecedor |
| Fragella | https://api.fragella.com | Conta e chave | Busca complementar (100 mil+ declarados) | 20/mês grátis | Proveniência dos dados não documentada |

Os limites gratuitos são baixos para um site público (cada visitante gera buscas). Por isso, mesmo com chave, esses serviços só fariam sentido como **reforço** para buscas que a base local, a Scento e a 10ML não resolvem.

### Arquitetura de proteção da chave (obrigatória antes de ativar qualquer um)

1. **A chave nunca vai para o site, para o JavaScript público, para o `config.js` nem para o GitHub.** O GitHub Pages só serve arquivos estáticos e não guarda segredos.
2. Um **proxy próprio** (função serverless em plano gratuito, numa conta do proprietário) guarda a chave como variável secreta. O app chama só o proxy.
3. O proxy aceita apenas as rotas de busca e detalhe, só da origem `https://rohmayer.github.io`, com limite por IP e cache, para não estourar a cota gratuita.
4. O proxy devolve os dados já no formato interno (ou o adaptador do app normaliza), com a fonte e o crédito exigidos.
5. No app: novo adaptador em `js/providers/`, configuração com a URL do proxy (sem chave), host do proxy no `connect-src` da CSP, e a mesma regra de relevância de todas as fontes.
6. Se a fonte permitir armazenamento e redistribuição, a alternativa é a importação offline (`npm run import:check`), com a chave só na máquina do proprietário ou num segredo do GitHub Actions, e o resultado revisado antes de entrar na base.

### MCP não é integração do app

Perfume Picks (https://perfumepicks.app/mcp), ScentVerdict (https://scentverdict.com/connect) e Parfica (https://github.com/parfica/mcp-server-parfica) oferecem **servidores MCP**: uma forma de assistentes de IA consultarem dados durante uma conversa. Isso **não** é uma API que o site possa chamar do navegador dos visitantes. Usar um assistente para copiar esses dados para o catálogo seria extração em lote sem autorização, o que o projeto não faz. Só podem entrar no app se o serviço publicar uma API HTTP com termos compatíveis ou autorizar o uso por escrito. A Parfica também não documenta a origem dos dados.

## Casas oficiais

As informações das próprias marcas entram pelo catálogo por marca (`data/source/brands/<região>/<marca>.json`, formato em `docs/DATA.md`), com fonte, data e status de verificação. A situação de cada marca está em `docs/DATA-SOURCES.md` e o progresso em `docs/CATALOG-COVERAGE.md`.
