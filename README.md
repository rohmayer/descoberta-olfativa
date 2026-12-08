# Descoberta Olfativa · Roger Mayer

> Existe uma identidade por trás dos perfumes que você ama.

Plataforma de inteligência olfativa: a pessoa avalia os perfumes que ama, gosta ou não gosta, responde (opcionalmente) a algumas preferências e recebe seu **perfil olfativo**, seu **DNA olfativo** e **recomendações fundamentadas**, com imagem pronta para os Stories do Instagram.

- Gratuita, sem cadastro, em português brasileiro, mobile-first.
- HTML5, CSS3 e JavaScript Vanilla (ES modules nativos, sem etapa de build no frontend).
- Pronta para o GitHub Pages (caminhos relativos, `.nojekyll`, `index.html` na raiz).
- Todo o cálculo é feito **no navegador** do usuário; nenhum dado pessoal é coletado.

Publicação: `https://rohmayer.github.io/descoberta-olfativa/` (GitHub Pages, branch `main`, pasta `/`).

## Funcionalidades

| Área | O que faz |
|---|---|
| Página inicial | Assinatura, título, headline, CTA “Descobrir meu perfil olfativo”. |
| Etapa 1 — perfumes | Busca com autocomplete, debounce, tolerância a erros de digitação, sem acentos, por nome parcial ou marca, paginação. Avaliação Amo / Gosto / Não gosto e relação (uso atualmente, já usei, experimentei, conheço bem). Sem limite de seleções e sem duplicados. Cadastro manual de perfumes não encontrados (identificados como “informado por você”). |
| Etapa 2 — preferências | Intensidade, características preferidas/evitadas, ocasiões, clima e público — todas opcionais. O projeto não trabalha com preços. |
| Resultado | Perfil predominante e secundário, descrição personalizada, radar, afinidade por família, acordes, notas, características secundárias e evitadas, intensidade, climas, ocasiões e indicador de confiança. |
| Recomendações | Até 6 iniciais + “ver mais”, filtros por categoria (árabe, designer, nicho, nacional), índice de afinidade, justificativa, notas, clima, ocasião e fonte. |
| Compartilhamento | Imagem 1080 × 1920 gerada localmente, compartilhamento nativo, salvar imagem (com alternativa para o navegador do Instagram), copiar link, refazer análise. |
| Conversão | Seção final com “Seguir Roger Mayer” e estrutura pronta para links futuros (vazios até existirem). |
| Offline | Service worker mantém o app e o catálogo disponíveis após o primeiro acesso. |

## Fontes de dados

| Fonte | Situação | Uso |
|---|---|---|
| **Scento Perfume Database** (snapshot 29/10/2026) | **Integrada** — licença CC BY 4.0, redistribuição permitida com atribuição | Catálogo local: 1.478 perfumes, 160 casas, 420 matérias-primas |
| **Scento Perfume API** | **Integrada** — gratuita, sem chave, CORS aberto, cache de 1 h solicitado pelos termos | Busca complementar quando a base local traz poucos resultados |
| Curadoria editorial (nacional) | Integrada, **pendente de revisão** | 8 perfumes brasileiros só com família e características gerais |
| Noteboxd | Desativada | Exige chave Bearer → precisa de proxy no servidor e revisão dos termos |
| Fragrantica | Desativada (dados) | Sem API oficial autorizada; apenas link externo de pesquisa |

Detalhes, avaliação de cada fornecedor e limitações: [`docs/PROVIDERS.md`](docs/PROVIDERS.md).

Atribuição: dados olfativos de **Scento — https://www.scento.com/perfume-database** (CC BY 4.0). Notas traduzidas e dimensões olfativas classificadas pela Descoberta Olfativa.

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

### Atualizar ou ampliar o catálogo

```bash
npm run update:scento
```

Baixa o snapshot aberto mais recente da Scento (interrompe se a licença mudar), reconstrói o catálogo e gera `data/catalog/build-report.json` com adições, remoções, duplicados e avisos. O workflow **Atualizar catálogo** faz o mesmo todo mês e abre um Pull Request para revisão.

Para adicionar perfumes de outra fonte autorizada, coloque um JSON ou CSV em `data/source/imports/` no formato de [`docs/DATA.md`](docs/DATA.md) e rode `npm run build:catalog`.

## Publicação no GitHub Pages

O Pages já está configurado para a branch `main`, pasta raiz. Ao mesclar o Pull Request na `main`, o site é publicado automaticamente. Não há etapa de build: os arquivos gerados do catálogo (`data/`) ficam versionados.

Depois de publicar, coloque o endereço no link da bio do Instagram. Se usar um domínio próprio, atualize `siteUrl`/`siteLabel` em `js/config.js` e as tags `og:` do `index.html`.

## Documentação

- [Arquitetura](docs/ARCHITECTURE.md)
- [Metodologia do algoritmo](docs/METHODOLOGY.md)
- [Formato dos dados e importação](docs/DATA.md)
- [Fornecedores de dados: avaliação, permissões e limitações](docs/PROVIDERS.md)
- [Registro de alterações](CHANGELOG.md)

## Licenças

Código: todos os direitos reservados a Roger Mayer, salvo indicação em contrário. Dados da Scento Perfume Database: CC BY 4.0 (ver `data/source/scento/LICENSE`). Marcas e nomes de perfumes pertencem aos respectivos titulares e são citados apenas para identificação; não há associação, parceria ou endosso de marcas ou plataformas.
