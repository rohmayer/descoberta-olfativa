# Progresso e continuidade

Arquivo para retomar o trabalho em outra sessão sem reconstruir o contexto. Atualize-o ao final de cada etapa.

Última atualização: **2026-12-12 (v1.5.3)**. Branch: `claude/sharp-wozniak-o300tb`. PR: rohmayer/descoberta-olfativa#1 (para `main`, ainda não mesclado).

## Estado atual (v1.5.0, identidade visual Mayer V04; fixação e projeção removidas)

| Item | Situação |
|---|---|
| Identidade visual | ✔ Manual Mayer Perfumes V04 em toda a aplicação: paleta Terracota Intenso, Manrope + Newsreader Italic locais (OFL), grafismos do manual, Stories 1080 × 1920, ícones e imagem OG regenerados. Tokens em `style.css`; documentação em `docs/IDENTITY.md` |
| Fixação e projeção | ✔ Removidas da interface, do catálogo publicado, do serviço e da 10ML; coleta e importação desativadas (`--reativar`). Dados preservados em `data/source/performance/relatos.json` e nas fichas de marca. Nenhuma pesquisa nova |
| Presença preferida | ✔ Inalterada |
| Revisão de duplicidades (v1.5.4) | ✔ 11 duplicidades confirmadas além da LAB 8 (Paris Corner, Azza, Rayhaan Elixir, Le Labo, Mancera, Tommy, Amouage, Versace e Armaf); Rayhaan Terra já era único. Mapeamento de IDs em `data/source/unified-ids.json`; catálogo 3.832 |
| Duplicidades LAB 8 (v1.5.3) | ✔ Effervescent e Effervescent Summer unificados com os registros "- LAB 8 Niche" (mesma página e EAN); catálogo 3.844 |
| Rodapé fixo (v1.5.1) | ✔ Celular e tablet: grupo de ofertas + Instagram presos à base da tela no resultado; desktop inalterado (painel lateral) |
| Regressão | ✔ 3.846 perfumes antes e depois; 12 buscas e 60 perfis idênticos (DNA, arquétipos, afinidade, ordem, popularidade, recomendações por categoria) |
| Testes | ✔ 164 unitários/integração; e2e completo em navegador emulado |

Próximo passo: validação do proprietário no site publicado pela branch do PR; o merge depende dele.

## Histórico: v1.4.6 (base de relatos de desempenho)

| Item | Situação |
|---|---|
| Base de relatos | ✔ `data/source/performance/relatos.json`: 226 perfumes (fixação 221, projeção 184, duração 64); 276 pesquisados (37 sem dados suficientes, 13 descartados). Registro de pesquisa privado em `private/desempenho/` (fora do Git) |
| Catálogo | ✔ Fixação 324 · projeção 287 · duração da projeção 64 perfumes (de 3.846). Populares no Brasil (218): fixação 71%, projeção 61% |
| Recomendações exibidas | ⚠ Em 291 perfis simulados (3.686 cards, 1.642 perfumes distintos), 23,7% dos cards têm fixação e 19,3% projeção (eram 16% e 12,6% no primeiro lote): as recomendações se espalham por um rabo longo de perfumes pouco discutidos |
| Interface | ✔ "Fixação estimada", "Projeção estimada", "Duração da projeção"; aviso único na seção; sem indicador numérico |
| Testes | ✔ 166 unitários/integração; e2e 204/204 (navegador emulado) |

### Próximos passos (v1.4.6)

1. Continuar a pesquisa pelos perfumes mais exibidos sem dados (lista gerada simulando perfis; ver o método na seção "Base de relatos" de `docs/DATA.md`). Pendentes já identificados: Creed Bois du Portugal, Montale Arabians Tonka, Nishane/Initio restantes, Armaf e Afnan menos discutidos, nacionais Thera, Água de Cheiro e Jequiti (relatos escassos).
2. Conferir página a página os relatos mais influentes e marcar `V:conferida`.
3. Corrigir no catálogo concentrações ambíguas encontradas na pesquisa (Luna Rossa Carbon, L'Homme Prada, Club de Nuit Iconic, CH, Gucci Guilty, Essencial Oud) para poder incorporar seus relatos.

## Histórico: v1.4.5 (desempenho estimado nos cards)

| Item | Situação |
|---|---|
| Fixação, projeção e duração da projeção | ✔ Nos cards, padrão de Acordes/Notas/Clima/Ocasiões, marcadas como estimativa, com aviso e fonte. Somente informativo (afinidade, popularidade e seleção inalteradas; teste compara o ranking com e sem o campo) |
| Fonte: marca | ✔ Adel, 103/103 perfumes (fixação em horas + projeção), das páginas oficiais em cache (`tools/collect-performance.mjs`) |
| Fonte: 10ML ao vivo | ✔ Escalas 1–5 (sem horas), mesmo perfume e mesma concentração; sem concentração → sem dado. Na conferência ao vivo, 3 dos 12 cards de dois perfis de teste tinham dado (1 Adel, 2 da 10ML) |
| Duração da projeção | ⚠ Nenhuma fonte usada informa: "Sem dados suficientes" em todos os cards |
| Testes | ✔ 161 unitários/integração; e2e 195/195 (navegador emulado) |

### Próximos passos registrados na v1.4.5

1. Ampliar fontes de desempenho só com dados declarados pela marca ou fontes autorizadas (nenhuma das demais lojas coletadas publica fixação/projeção em formato estruturado).
2. Se surgir fonte com duração da projeção, preencher `projectionHours` (o card já está pronto para isso).

## Histórico: v1.4.4 (planilha nacional do proprietário + cards sem fotos)

| Item | Situação |
|---|---|
| Planilha nacional (598 linhas) | ✔ 557 novos completos, 12 parciais, 4 já existentes (não reaplicados), 21 do mesmo perfume, 4 rejeitadas; 0 pendentes. Bruto em `private/importacao/`, lote e relatórios em `private/curadoria/lote-02-nacionais/` (fora do Git). Páginas oficiais **não conferidas** |
| Por marca (perfumes no catálogo) | Natura 169, O Boticário 145, Jequiti 111, Avon 80, Eudora 68 |
| Água de Cheiro | ✔ 45 perfumes (34 com notas) do domínio raiz, liberado nesta versão |
| Fotos | ✔ Desligadas na interface (`features.bottleImages = false`); cards tipográficos; nenhum arquivo de frasco baixado; registro e licenças mantidos |
| Elegibilidade | ✔ busca 414 · só família 121 · parcial 137 (afinidade ≤ 79%) · completo 3.174. Analisáveis (entram no DNA): 3.432; recomendáveis: 3.311 |
| Popularidade | ⚠ 217 fragrâncias (218 registros) em curadoria editorial pendente de revisão (+33 nacionais) |
| Catálogo | ✔ 3.232 → **3.846 perfumes**, 264 → **267 casas**, casas brasileiras 737 → **1.271** perfumes |
| Busca nacional | ✔ 568/570 perfumes da planilha (novos e parciais) aparecem em 1º lugar buscando "marca + nome"; 570/570 entre os 3 primeiros. Kaiak e Kaiak Urbe (já existentes) aparecem como "Kaiak Masculino" e "Kaiak Urbe Masculino" |
| Auditoria | ⚠ Original (100): local 83 → 88, combinado 87 → 92. Complementar (200): local 121 → 136, combinado 150 → 165. Amostras não alteradas |
| Checagem ao vivo | ✔ Amostra de 20 registros (4 por marca) na Scento e na 10ML: 40/40 consultas respondidas, nenhuma duplicata (a rodada com os 574 registros foi interrompida: lenta e pesada para os limites das fontes; a busca do app já unifica resultados externos com `identity.js`) |
| Auditoria de qualidade (amostra) | ✔ Anomalias corrigidas: embalagem de presente ("com Lata") e perfumes capilares viravam perfumes; Essencial Oud separado por público com as mesmas notas; pirâmides copiadas (Kaiak Extremo × Kaiak Urbe, Humor a Dois × Humor Liberta) → notas pendentes; um registro verificado do lote 01 (Club 6) chegou a ser sobrescrito numa reaplicação e foi restaurado, com teste. Não é uma auditoria completa dos 598 |

### Próximos passos (registrados na v1.4.4)

1. **Roger:** revisar a popularidade editorial e conferir no navegador os 12 parciais (concentração, público ou notas pendentes) e os pares de pirâmide repetida.
2. Autorização ou acesso às páginas de Natura, O Boticário, Eudora, Jequiti e Avon para passar os registros de `parcial` a `verificado`.
3. Religar fotos só se o proprietário pedir (`features.bottleImages: true`).

## Histórico: v1.4.3 (curadoria por campo + catálogo nacional)

| Item | Situação |
|---|---|
| Política de curadoria | ✔ `docs/CURATION-POLICY.md`: fatos catalogados sem licença quando não há restrição; textos, descrições e fotos nunca copiados; revisão **por campo** (`fieldReview`) com 9 situações; restrições registradas por casa (`sourcePolicy.restrictions`) |
| Lote de curadoria 01 (27) | ✔ Reavaliado campo a campo: **25 incorporados, 2 parciais, 0 pendentes**. Parciais: Maison Viegas Private Island e French Avenue Vulcan Black Friday (notas e família com `direitos-pendentes`: termos proíbem reprodução sem autorização). Lote bruto continua em `private/` |
| Catálogo nacional | ✔ 5 → 737 perfumes de casas brasileiras (16 casas): Thera 197, Azza 139, Adel 103, LAB 8 50, Sapientiae 29, Amyi 20, In The Box 168 e Maison Viegas 16 (só identificação). Coletor: `tools/collect-store-facts.mjs` (robots.txt, 1,5 s entre páginas, para em 403/429, cache em `private/`) |
| Casas internacionais novas | ✔ Paris Corner 255, Rayhaan 46 (só identificação), French Avenue (uso restrito) |
| Wikidata | ✔ 121 registros **só de identificação** (CC0): aparecem na busca, nunca nas recomendações |
| Ainda pendentes | ⏸ Natura, O Boticário, Eudora, Granado, Phebo, Avatim, Nuancielo, ZARA (HTTP 403: nada coletado); Mahogany (termos só carregam por script, não lidos); Água de Cheiro (produtos no domínio sem "www", não liberado). Modelos de pedido em `docs/BRAND-AUTHORIZATIONS.md`; nenhuma mensagem enviada |
| Busca | ✔ Núcleo do nome sem artigo, público e concentração final ("the one for men" → The One for Men primeiro); público pesa mais que concentração |
| Recomendação | ✔ Afinidade intacta; perfume sem notas (só família) recebe fator 0,9 e nenhuma afinidade chega a 100 |
| Catálogo | ✔ 2.078 → **3.232 perfumes**, 187 → **264 casas** |
| Imagens | ✔ 14 → **19** (5 novas do Open Beauty Facts, CC BY-SA 3.0, correspondência exata de concentração); 19/19 exibidas na busca, conferido em navegador |
| Popularidade | ⚠ 180 → 184 fragrâncias em curadoria editorial (Kaiak, Kaiak Urbe, Egeo Bomb Black, Club 6), pendente de revisão |
| Auditoria | ⚠ Meta de 95% não atingida. Original (100): local 82% → 83%, combinado 86% → 87%. Complementar (200): local 57% → 60,5%, combinado 72,5% → 75%. Nacionais da amostra são sobretudo Natura e O Boticário (bloqueadas): 3/25 |
| Testes | ✔ 143 unitários e de integração; e2e 173/173 (Playwright, emulação; não houve teste em aparelho físico) |
| Publicação | PR atualizado; **não mesclado** |

### Próximos passos (registrados na v1.4.3)

1. **Roger:** pedidos de autorização para Natura, O Boticário, Eudora, Granado, Phebo, Avatim, Nuancielo, ZARA, Maison Viegas e French Avenue (`docs/BRAND-AUTHORIZATIONS.md`).
2. Liberar o domínio `aguadecheiro.com.br` (sem "www") no ambiente e ler os termos da Mahogany num navegador antes de coletar.
3. Rodar de novo a coleta de tempos em tempos: `NODE_USE_ENV_PROXY=1 node tools/collect-store-facts.mjs --todas --aplicar` e `npm run build:catalog`.
4. **Roger:** revisar `data/source/popularity-br.json` (`reviewStatus`).
5. Imagens: a Openverse limitou a frequência das consultas; repetir com intervalo maior e consultar a Wikimedia Commons diretamente. Fotos próprias sob licença aberta continuam o caminho mais seguro.

## Histórico: v1.4.2 (curadoria externa, lote 01)

Catálogo 2.078 perfumes, 187 casas. Lote 01 revisado sob a política antiga (licença obrigatória): 0 incorporados, 27 pendentes. Imagens 14. Auditoria: original local 82%, combinado 86%; complementar local 57%, combinado 72,5%. 134 testes; e2e 173/173.

## Histórico: v1.2.0, Fase 3


| Etapa da Fase 3 | Situação |
|---|---|
| 1. Expansão do catálogo | ⚠ 1.478 → 1.489 perfumes. Chanel (6, Wikipédia CC BY-SA, parcial), L'Occitane au Brésil (5, site oficial). ZARA prioritária, sem dados (anti-robô). Azza: autorização pendente (a coleta em lote foi recusada pelo controle de segurança do ambiente). Buscas obrigatórias encontradas: 8 de 19 (eram 6). Situação de cada site em `docs/DATA-SOURCES.md` |
| 2. Imagens de frascos | ✔ Modelo, validação, componente e placeholder prontos. ⚠ 1 imagem autorizada (Nº 5 EDP, domínio público). Ampliação depende de autorização das marcas |
| 3. Persistência | ✔ Só testes incompletos são salvos; respostas apagadas ao gerar o resultado; histórico, recarga, `#resultado` e dados antigos não restauram nada; cache de catálogo preservado; dois usuários seguidos testados |
| 4. Popularidade | ✔ Faixa mínimo 80% / margem 7, configurável; afinidade intacta; 180 fragrâncias em curadoria editorial **pendente de revisão do Roger** |
| 5. Categorias | ✔ Origem, posicionamento e categoria separados; Amouage = Nicho; casas revisadas e casos ambíguos documentados em `house-classification.json` |
| 6. Grupo de ofertas | ✔ Seção pronta e testada; **oculta até o link ser configurado** em `js/config.js` (`offersGroupUrl`) |
| 7. Testes | ✔ 97 unitários e de integração; 104 verificações e2e (3 jornadas, persistência, imagens, imagens indisponíveis, CTA com e sem link) |
| 8. Publicação | PR atualizado; **não mesclado** |

## Comandos

```bash
npm run build:catalog   # reconstrói data/ e regenera docs/CATALOG-COVERAGE.md e docs/COVERAGE-AUDIT.md
```

```bash
npm run update:sources  # baixa Scento, Fragrance Hunter e Wikidata e reconstrói
```

```bash
npm run import:check -- arquivo.csv   # valida uma planilha autorizada (--aplicar para importar)
```

```bash
npm test                # unitários e integração (offline)
```

```bash
npm run test:live       # Scento API ao vivo (precisa de rede para www.scento.com)
```

```bash
npm run audit:live      # mede Scento e 10ML ao vivo para a auditoria (cerca de 1 hora, ritmo lento)
```

```bash
NODE_PATH=$(npm root -g) npm run test:e2e
```

## Próximos passos (em ordem)

1. **Roger:** revisar `data/source/popularity-br.json` (níveis por fragrância) e mudar `reviewStatus` para `revisado` quando concluir.
2. ✔ Grupo de ofertas configurado em `js/config.js` (`offersGroupUrl`).
3. **Autorizações** (modelo em `docs/AUTHORIZATION-REQUEST-TEMPLATE.md`, envio é decisão do proprietário): Azza Parfums (dados prontos para entrar), Chanel (dados e imagens), Natura, O Boticário, Granado; incluir o pedido de imagens de frascos.
4. **Domínios a confirmar** antes de liberar na rede: Amyi (`amyi.co`?), In The Box (`intheboxperfumes.com.br`), Maison Viegas (`maisonviegas.com.br`), Adel Perfumes e Thera Perfumes (domínios presumidos não existem).
5. **Mahogany e Água de Cheiro:** sites acessíveis, mas sem termos localizados; ler num navegador e decidir a classificação.
6. **ZARA:** buscar fonte oficial legível (ex.: comunicado de imprensa) ou autorização.
7. **Imagens:** cada nova imagem precisa de licença/autorização e da concentração confirmada no rótulo (`docs/IMAGES.md`).
8. **Casas internacionais ausentes:** Xerjoff, BDK Parfums, Louis Vuitton, Essential Parfums, Fragrance World, Maison Alhambra, Paris Corner, Al Wataniah, Ahmed Al Maghribi, Zimaya e Gulf Orchid.
9. **Fragrantica:** continua desativada (dados, links e imagens).
10. **Após publicar:** abrir `/tests/live/diagnostico.html` no GitHub Pages e registrar o resultado.

## Decisões registradas

- Respostas da Scento API **não** entram na base local (os termos vedam a cópia integral para reconstruir catálogo).
- Registros sem fonte verificável não entram em produção, mesmo que isso reduza a cobertura nacional a zero.
- A atualização automática do catálogo fica só sob demanda (`workflow_dispatch`); não há rotina agendada.
- Público só é exibido quando declarado no nome comercial (Scento) ou pela marca.
- Ambiente de desenvolvimento: `descoberta-olfativa` (personal), com os domínios scento, fragrantica, chanel, natura, boticario e granado liberados pelo proprietário em 08/12/2026.
- Fase 3: popularidade é desempate, nunca critério de compatibilidade; a afinidade exibida é sempre score × 100.
- Fase 3: resultado só em memória; o armazenamento local guarda apenas testes incompletos.
- Fase 3: imagens só hospedadas no próprio site, com licença por imagem e concentração confirmada; Fragrantica proibida.
- Fase 3: coleta em lote de catálogos de marca sem termos/autorização não é feita (recusada pelo controle de segurança no caso da Azza).
- Fase 4: bases abertas só adicionam perfumes ausentes; nunca substituem a Scento ou a curadoria. Wikidata só completa campos vazios.
- Fase 4: APIs com chave (Fragplace, Fraganty, ScentRev, Noteboxd) só com chave do proprietário, fora do site, e depois de ler os termos.
- Fase 4: domínios liberados: Wikidata, Open Beauty Facts, Parfum Bible e Fragrance Hunter.
- v1.4: a 10ML entra só ao vivo, com crédito; nada copiado para o GitHub sem autorização de redistribuição.
- v1.4: MCP não é integração do app; serviços só-MCP não entram.
- v1.4: amostras de auditoria são fixas e nunca editadas; a regra de correspondência está em `tools/audit-match.mjs`.
- Fase 3: domínios adicionais liberados no ambiente `descoberta-olfativa` (Wikipédia, Commons, ZARA e sites das marcas brasileiras).
