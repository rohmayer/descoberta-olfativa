# Arquitetura

## Visão geral

```
            ┌──────────────── navegador do usuário ────────────────┐
index.html → script.js → js/app.js (estado, rotas #inicio/#perfumes/#preferencias/#resultado)
                              │
            ┌─────────────────┼───────────────────────────┐
            ▼                 ▼                           ▼
       js/ui/*           js/services/catalog-service   js/engine/* (puro)
   telas, gráficos,     ├─ LocalProvider ─ data/ (estático, GitHub Pages)
   imagem Stories       ├─ ScentoProvider ─ API pública (CORS, sem chave)
                        ├─ ManualProvider ─ registros do usuário (localStorage)
                        ├─ NoteboxdProvider (desativado; exige proxy)
                        └─ FragranticaProvider (desativado: dados e links)
```

- **Sem backend e sem build no frontend**: ES modules nativos, servidos como arquivos estáticos.
- **Motor olfativo puro** (`js/engine/`): sem DOM nem rede; roda igual no navegador, nos testes e no build do catálogo (os vetores do índice são gerados pelo mesmo código).
- **Estado** em `localStorage` (`descoberta-olfativa:v1`): seleções, avaliações e preferências. Pode ser apagado pelo usuário. Se o armazenamento estiver bloqueado (modo privado, navegadores internos), o app funciona sem persistência.

## Camada de fornecedores

Todos os provedores estendem `DataProvider` (`js/providers/base-provider.js`):

| Método | Função |
|---|---|
| `init()` | prepara (carrega índice, valida configuração) |
| `search(query, {offset, limit, signal})` | resultados resumidos e paginados |
| `getById(id)` | registro completo no formato interno |
| `getCandidates(profile, {limit})` | pré-seleção para recomendação |
| `externalLink(record)` | link de consulta complementar |
| `permissions` | cache, cache persistente, redistribuição |

Para adicionar uma fonte: crie `js/providers/nova-fonte-provider.js`, normalize para o formato interno (docs/DATA.md), registre-a em `js/app.js` e configure em `js/config.js`. Se ela precisar de credencial, crie um proxy no servidor (ex.: Cloudflare Worker gratuito) e aponte o provedor para o proxy — **nunca** coloque chaves no frontend. Lembre-se de liberar o host em `connect-src` na Content-Security-Policy do `index.html`.

### Fluxo de pesquisa (`CatalogService.search`)

1. Busca local (índice invertido em memória, instantânea).
2. Se a base local retorna menos de 4 resultados e o termo tem 3+ caracteres, consulta as APIs habilitadas em paralelo (`Promise.allSettled`), com timeout de 7 s, cancelamento da consulta anterior (`AbortController`) e no máximo 2 requisições simultâneas por fornecedor.
3. Normaliza e valida as respostas (conteúdo externo é dado não confiável: tipos checados, tamanhos limitados, URLs restritas ao domínio da fonte).
4. Deduplica pela identidade do perfume (`js/services/identity.js`: casa normalizada, nome sem marca e sem concentração no fim, nomes alternativos verificados, concentrações compatíveis); a base local tem prioridade e os resultados externos aparecem com o nome canônico. Flankers e concentrações diferentes nunca são unificados.
5. Ao selecionar um resultado externo, o detalhe é buscado; se existir o mesmo perfume na base local, o registro local é usado.
6. Cache: só quando permitido (Scento: 1 h em memória/sessão). Após 2 falhas seguidas, o fornecedor é suspenso por 2 minutos (circuit breaker) e o usuário é informado.

O debounce (220 ms) fica na interface; respostas atrasadas de consultas antigas são descartadas.

## Escalabilidade do catálogo

O catálogo é gerado por `tools/build-catalog.mjs` em três camadas:

| Arquivo | Conteúdo | Carregamento |
|---|---|---|
| `data/perfumes.json` | manifesto: fontes, licenças, shards, estatísticas | sempre (~1 KB) |
| `data/catalog/index.json` | por perfume: id, nome, marca, nomes alternativos, categoria, público, família, shard, vetor quantizado (17 caracteres), popularidade, completude | sempre (~50 KB gzip para 1,5 mil) |
| `data/catalog/shard-NNN.json` | registros completos, 500 por arquivo | sob demanda |

Não há limite de registros no código. O tamanho do shard é configurável (`--shard-size`).

- A busca percorre o **vocabulário de tokens** (que cresce muito mais devagar que o número de perfumes), não os registros.
- As recomendações ordenam o índice inteiro por vetores quantizados e só baixam os shards dos ~250 candidatos.
- **Até ~50 mil perfumes** o modelo atual funciona bem em celulares (índice ≈ 1,5–2 MB gzip, carregado uma vez e mantido em cache pelo service worker).
- **Acima disso**, recomenda-se: (a) dividir o índice por prefixo do token / por marca, carregando partes sob demanda; ou (b) mover busca e pré-seleção para um backend (ex.: Cloudflare Workers + D1/SQLite FTS, Supabase/Postgres com `pg_trgm` e `pgvector`) implementando um novo `DataProvider`. O motor de recomendação e a interface não mudam.

## Segurança e privacidade

- Nenhuma chave ou credencial no repositório (há teste automatizado para isso).
- Content-Security-Policy restritiva (`script-src 'self'`, `connect-src` apenas para a própria origem e a Scento).
- Conteúdo dinâmico é inserido só como texto (`textContent` via `h()` em `js/utils/dom.js`); URLs passam por lista de protocolos permitidos. Não há `innerHTML` com dados.
- Entradas do usuário são limpas e limitadas (`sanitizeInput`).
- Requisições externas sem cookies (`credentials: 'omit'`) e sem referrer; somente o termo pesquisado ou o identificador do perfume é enviado.
- Links externos com `rel="noopener noreferrer"`.

## Compatibilidade

- Chrome/Android, Safari/iOS 15+, navegador interno do Instagram (WKWebView/Chromium WebView). No navegador do Instagram, o download direto de arquivos costuma ser bloqueado: a imagem é exibida para salvar com toque longo.
- `navigator.share` com arquivos quando disponível; senão, link ou imagem.
- `prefers-reduced-motion` respeitado; foco visível; navegação por teclado (setas na lista de resultados, Esc fecha janelas, foco preso no modal); `aria-live` para anúncios.

## Atualização contínua

- `npm run update:scento` / workflow manual **Atualizar catálogo**: baixa o snapshot aberto, verifica a licença, reconstrói, roda os testes e abre um Pull Request.
- `data/catalog/build-report.json`: perfumes adicionados/removidos desde o último build, duplicados removidos, notas sem correspondência, registros com completude baixa (desatualizados ou incompletos).
- Importações autorizadas em `data/source/imports/` (JSON/CSV); registros editoriais em `data/source/editorial/`; catálogo próprio por marca em `data/source/brands/<região>/` (validado por `tools/lib/brand-records.mjs`). `tools/coverage-report.mjs` gera `docs/CATALOG-COVERAGE.md`.
- Workflow **Testes** em todo Pull Request.
