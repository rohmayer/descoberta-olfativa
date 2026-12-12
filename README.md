# Descoberta Olfativa · Roger Mayer

> Existe uma identidade por trás dos perfumes que você ama.

Plataforma de inteligência olfativa: a pessoa avalia os perfumes que ama, gosta ou não gosta, responde (opcionalmente) a algumas preferências e recebe seu **perfil olfativo**, seu **DNA olfativo** e **recomendações fundamentadas**, com imagem pronta para os Stories do Instagram.

- Gratuita, sem cadastro, em português brasileiro, mobile-first.
- HTML5, CSS3 e JavaScript Vanilla (ES modules nativos, sem etapa de build no frontend).
- Pronta para o GitHub Pages (caminhos relativos, `.nojekyll`, `index.html` na raiz).
- Todo o cálculo é feito **no navegador** do usuário; nenhum dado pessoal é coletado.

Publicação: `https://rohmayer.github.io/descoberta-olfativa/` (GitHub Pages). Em 09/12/2026 o Pages está publicando a branch do Pull Request (`claude/sharp-wozniak-o300tb`); a configuração não foi alterada. Confira a versão no rodapé do site.

## Funcionalidades

| Área | O que faz |
|---|---|
| Página inicial | Assinatura, título, headline, CTA “Descobrir meu perfil olfativo”. |
| Etapa 1 — perfumes | Busca com autocomplete, debounce, tolerância a erros de digitação, sem acentos, por nome parcial ou marca, paginação. Avaliação Amo / Gosto / Não gosto e relação (uso atualmente, já usei, experimentei, conheço bem). Sem limite de seleções e sem duplicados. Cadastro manual de perfumes não encontrados (identificados como “informado por você”). |
| Etapa 2 — preferências | Presença da fragrância ("Como você prefere que seu perfume seja percebido?"), características preferidas/evitadas, ocasiões, clima e público — todas opcionais. O projeto não trabalha com preços. |
| Resultado | Perfil predominante e secundário, descrição personalizada, radar, afinidade por família, acordes, notas, características secundárias e evitadas, presença preferida (só se respondida), climas e ocasiões. Sem indicador de confiança desde a v1.4; com poucos dados aparece apenas uma orientação simples. |
| Recomendações | Até 6 iniciais + “ver mais”, filtros por categoria (árabe, designer, nicho, nacional), índice de afinidade e cartões objetivos: categoria, família e concentração (quando conhecidas), acordes, notas, clima e ocasiões; fonte num detalhe expansível. Aviso fixo sobre afinidade e decants. |
| Compartilhamento | Imagem 1080 × 1920 gerada localmente, compartilhamento nativo, salvar imagem (com alternativa para o navegador do Instagram), copiar link, refazer análise. |
| Conversão | Painel lateral fixo (`position: sticky`) no resultado, em telas a partir de 1100 px: card do grupo gratuito de ofertas no WhatsApp ("Entrar no grupo de ofertas") e card do Instagram ("Seguir Roger Mayer"). Em telas menores, os mesmos dois cards aparecem uma única vez, compactos, depois das recomendações e da seção de compartilhamento (v1.5.2). Também em telas menores (v1.5.1), um rodapé fixo acompanha a rolagem do resultado com os botões "Entrar no grupo" e "Seguir Roger Mayer". Sem pop-ups. O resultado nunca depende de entrar no grupo e nenhum dado do visitante é enviado. Links em `js/config.js` (`offersGroupUrl`, `instagramUrl`). |
| Identidade visual | Manual Mayer Perfumes V04 (v1.5.0): paleta Terracota Intenso, Manrope + Newsreader Italic hospedadas no próprio site (OFL), grafismos editoriais. Tokens em `style.css` (`:root`) e `docs/IDENTITY.md`. |
| Imagens | Fotos de frascos **desligadas** desde a v1.4.4 (`APP_CONFIG.features.bottleImages`): cards tipográficos, sem placeholder. O registro de imagens autorizadas continua no projeto ([`docs/IMAGES.md`](docs/IMAGES.md)). |
| Persistência | Só o teste em andamento fica salvo; ao gerar o resultado, as respostas são apagadas. |
| Offline e versão | Service worker mantém o app e o catálogo disponíveis após o primeiro acesso; o catálogo é sempre conferido na rede primeiro e cada publicação muda a versão do cache. O rodapé mostra a versão do app e do catálogo (ex.: `v1.5.2 · catálogo … · 3.846 perfumes`). |

## Fontes de dados

| Fonte | Situação | Uso |
|---|---|---|
| **Scento Perfume Database** (versão 2026.10.29, a mais recente em 08/12/2026) | **Integrada** — licença CC BY 4.0, redistribuição permitida com atribuição | Catálogo local: 1.478 perfumes da Scento (3.846 no total, 267 casas), 420 matérias-primas |
| **Scento Perfume API** | **Integrada e validada ao vivo** em 08/12/2026. Gratuita, sem chave, CORS aberto, termos lidos | Busca complementar quando a base local traz poucos resultados; respostas não são incorporadas à base |
| **10ML Fragrance Index** (v1.4) | **Integrada ao vivo**. Gratuita, sem chave, uso comercial e cache permitidos; crédito "Data: 10ML Fragrance Index" obrigatório | Busca complementar e candidatos de recomendação (6.018 perfumes, 249 casas); nada é copiado para o GitHub |
| Catálogo próprio por marca (v1.4.3) | **Ativo** — fatos de páginas oficiais, revisão por campo (`docs/CURATION-POLICY.md`) | 1.271 perfumes de casas brasileiras (Natura, O Boticário, Jequiti, Eudora, Thera, Azza, Adel, LAB 8, Água de Cheiro, Sapientiae, Amyi, In The Box, Maison Viegas, L'Occitane au Brésil…), Avon, Paris Corner, Rayhaan; lote 01 (25 incorporados, 2 parciais); planilha nacional do proprietário (v1.4.4: 557 completos, 12 parciais, páginas oficiais não conferidas). Textos e fotos das lojas não são usados |
| **Fragrance Hunter — Fragrance Notes Dataset** (versão 01/12/2026) | **Integrada** — CC BY 4.0, notas com a página de origem de cada lista | +596 perfumes e 25 casas, como "dados parciais" (não substitui a Scento) |
| **Wikidata** | **Integrada** — CC0 | Completa ano e perfumistas vazios (18 anos, 7 perfumistas) e acrescenta 121 perfumes só de identificação (busca, nunca recomendação) |
| **Open Beauty Facts** (imagens) | **Integrada** — fotos CC BY-SA 3.0, conferidas uma a uma | 18 imagens de frascos (19 no total) |
| Popularidade no Brasil | Curadoria editorial preliminar (217 fragrâncias), pendente de revisão | Só desempata afinidades próximas; não altera a afinidade |
| Noteboxd, Fraganty, ScentRev, Fragplace, Fragella | Desativadas — dependem de chave do proprietário | Procedimento e proteção da chave em [`docs/PROVIDERS.md`](docs/PROVIDERS.md) |
| Granado, Phebo, Avatim, Nuancielo, ZARA, Chanel, Lattafa, French Avenue, Maison Viegas (e verificação das páginas de Natura, O Boticário, Eudora, Jequiti, Avon) | Dependem de autorização (sites bloqueados ou termos restritivos) | Tabela e modelos de pedido em [`docs/BRAND-AUTHORIZATIONS.md`](docs/BRAND-AUTHORIZATIONS.md) |
| Fragrantica | Desativada (dados e links) | Termos não verificados (o site recusou acesso automatizado) |

Licenças e permissões por fonte: [`docs/DATA-SOURCES.md`](docs/DATA-SOURCES.md). Cobertura do catálogo: [`docs/CATALOG-COVERAGE.md`](docs/CATALOG-COVERAGE.md) (gerado automaticamente). Avaliação técnica dos fornecedores: [`docs/PROVIDERS.md`](docs/PROVIDERS.md).

Atribuição: dados olfativos de **Scento — https://www.scento.com/perfume-database** (CC BY 4.0, versão 2026.10.29) e **Fragrance Hunter — https://fragrancehunter.ai/studies/fragrance-notes-dataset** (CC BY 4.0, versão 01/12/2026); ano e perfumistas complementares do **Wikidata** (CC0); fotos de frascos do **Open Beauty Facts** (CC BY-SA 3.0); consultas ao vivo com crédito "Data: 10ML Fragrance Index" (https://10ml.com/perfume-api). Alterações: notas traduzidas, famílias mapeadas, concentrações normalizadas, duplicatas removidas, dimensões olfativas, intensidade, clima e ocasião estimados pela Descoberta Olfativa.

## Estrutura

```
index.html  style.css  script.js  sw.js  manifest.webmanifest  .nojekyll
js/
  app.js                 controlador (estado, navegação, telas)
  config.js              configuração pública (provedores, links, textos fixos)
  engine/                motor olfativo (puro, testável, determinístico)
    features.js          vetorização de perfumes (família, caráter, notas)
    similarity.js        cosseno, Jaccard, entropia, normalização, quantização
    olfactory-profile.js perfil, notas, evitadas, confiança
    recommendation.js    ranking, penalidades, diversidade, justificativas
    archetypes.js        perfis editoriais
    narrative.js         textos personalizados
  providers/             camada de fornecedores de dados
    base-provider.js  local-provider.js  scento-provider.js
    noteboxd-provider.js  fragrantica-provider.js  manual-provider.js
  services/
    catalog-service.js   orquestra busca, fallback, deduplicação, candidatos
    search-index.js      índice invertido com tolerância a erros
  ui/                    telas, gráficos SVG, imagem para Stories
  utils/                 texto, DOM seguro, HTTP com timeout, armazenamento
data/
  perfumes.json          manifesto do catálogo (fontes, licenças, shards)
  olfactory-taxonomy.json
  catalog/index.json     índice compacto de busca e candidatos
  catalog/shard-NNN.json registros completos (carregados sob demanda)
  source/                fontes brutas autorizadas + taxonomia editorial
tools/                   build do catálogo, atualização da fonte, geração de ícones
tests/                   testes unitários (node:test) e ponta a ponta (Playwright)
docs/                    arquitetura, metodologia, dados, fornecedores
```

## Desenvolvimento

Requisitos: Node 20+ (apenas para build do catálogo e testes) e qualquer servidor estático.

```bash
npm run serve
```

Abra `http://localhost:8080`. Os módulos ES exigem servidor HTTP (não abra o `index.html` direto do disco).

```bash
npm test
```

```bash
npm install --no-save playwright@1 && npx playwright install chromium && npm run test:e2e
```

Auditoria de cobertura com as fontes externas reais (Scento e 10ML, ritmo lento, cerca de 1 hora), depois regenere o relatório:

```bash
npm run audit:live
```

```bash
npm run build:catalog
```

Testes ao vivo da Scento API (rede real, cerca de 10 requisições):

```bash
npm run test:live
```

Depois de publicar, abra `tests/live/diagnostico.html` no site para testar a API a partir do navegador.

### Atualizar ou ampliar o catálogo

```bash
npm run update:sources
```

Baixa as versões mais recentes das fontes abertas (Scento, Fragrance Hunter e Wikidata; cada script interrompe se a licença mudar), reconstrói o catálogo e gera `data/catalog/build-report.json` com adições, remoções, duplicados e avisos. `npm run build:catalog` também regenera `docs/CATALOG-COVERAGE.md` e a auditoria de busca `docs/COVERAGE-AUDIT.md`. O workflow **Atualizar catálogo** faz o mesmo sob demanda (Actions → Run workflow) e abre um Pull Request para revisão. Nenhuma rotina agendada está ativa.

Para importar uma planilha autorizada (CSV ou JSON), valide primeiro e depois aplique:

```bash
npm run import:check -- caminho/arquivo.csv
```

```bash
npm run import:check -- caminho/arquivo.csv --aplicar
```

Lotes de curadoria externa (registros pesquisados um a um, ainda sem autorização de reutilização) **não** vão para o repositório: guarde o arquivo em `private/` (fora do Git) e revise-o com

```bash
npm run curation:review -- private/curadoria/<lote>/bruto.json --ao-vivo --resumo-publico
```

Uma planilha do proprietário (CSV) vira lote privado com `node tools/csv-to-lot.mjs private/importacao/<planilha>.csv private/curadoria/<lote>/bruto.json` (preço descartado, volume só identifica, descrições nunca publicadas; regras em [`docs/CURATION-POLICY.md`](docs/CURATION-POLICY.md)).

A ferramenta converte, normaliza e procura duplicidades; só incorpora (com `--aplicar`) registros com base de reutilização **e** revisão aprovada. Detalhes em [`docs/DATA.md`](docs/DATA.md).

Para catalogar perfumes de uma marca, edite `data/source/brands/<região>/<marca>.json` (formato e regras em [`docs/DATA.md`](docs/DATA.md)). Para adicionar perfumes de outra fonte autorizada, coloque um JSON ou CSV em `data/source/imports/` no formato de [`docs/DATA.md`](docs/DATA.md) e rode `npm run build:catalog`.

## Publicação no GitHub Pages

Em 09/12/2026 as implantações do GitHub Pages (`github-pages`) vêm da branch do Pull Request, `claude/sharp-wozniak-o300tb`: cada push nessa branch atualiza o site. A configuração do Pages não foi alterada (isso depende do proprietário, em Settings → Pages). Não há etapa de build: os arquivos gerados do catálogo (`data/`) ficam versionados. Depois de cada publicação, o rodapé mostra a versão do app e do catálogo, e o service worker troca o cache sozinho.

Depois de publicar, coloque o endereço no link da bio do Instagram. Se usar um domínio próprio, atualize `siteUrl`/`siteLabel` em `js/config.js` e as tags `og:` do `index.html`.

## Documentação

- [Arquitetura](docs/ARCHITECTURE.md)
- [Metodologia do algoritmo](docs/METHODOLOGY.md)
- [Formato dos dados e importação](docs/DATA.md)
- [Controle de fontes e licenças](docs/DATA-SOURCES.md)
- [Cobertura do catálogo](docs/CATALOG-COVERAGE.md)
- [Progresso e continuidade](docs/PROGRESS.md)
- [Modelo de solicitação de autorização](docs/AUTHORIZATION-REQUEST-TEMPLATE.md)
- [Autorizações por marca (situação e modelos)](docs/BRAND-AUTHORIZATIONS.md)
- [Auditoria de cobertura](docs/COVERAGE-AUDIT.md)
- [Imagens de frascos](docs/IMAGES.md)
- [Fornecedores de dados: avaliação técnica](docs/PROVIDERS.md)
- [Registro de alterações](CHANGELOG.md)

## Licenças

Código, design e textos: todos os direitos reservados a Roger Mayer, salvo indicação em contrário. A licença CC BY 4.0 **não** se aplica ao código. Dados da Scento Perfume Database e do Fragrance Hunter: CC BY 4.0 (ver `data/source/scento/LICENSE` e `docs/DATA-SOURCES.md`). Wikidata: CC0. Fotos do Open Beauty Facts: CC BY-SA 3.0, com crédito no cartão. Respostas da Scento API: termos de uso da Scento. Respostas da 10ML Fragrance Index: termos da 10ML, com crédito visível. Marcas e nomes de perfumes pertencem aos respectivos titulares e são citados apenas para identificação; não há associação, parceria ou endosso de marcas ou plataformas.
