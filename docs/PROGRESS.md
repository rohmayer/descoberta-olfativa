# Progresso e continuidade

Arquivo para retomar o trabalho em outra sessão sem reconstruir o contexto. Atualize-o ao final de cada etapa.

Última atualização: **2026-12-09**. Branch: `claude/sharp-wozniak-o300tb`. PR: rohmayer/descoberta-olfativa#1 (para `main`, ainda não mesclado).

## Estado atual (v1.4.2, Fase 4 consolidada + deduplicação + curadoria externa)

| Item | Situação |
|---|---|
| Versão publicada | ✔ Rodapé com versão do app e do catálogo; catálogo com hash de conteúdo; service worker com rede primeiro para o catálogo |
| Busca | ✔ Relevância igual para todas as fontes; testes negativos (Egeo Bomb Black, Amouage Outlands, Queen of Arabia, Vulcan…) |
| 10ML Fragrance Index | ✔ Ao vivo (busca e candidatos), com crédito; nada importado para o GitHub. Alto volume: pedir a contact@10ml.com (modelo em `docs/PROVIDERS.md`) |
| Outros provedores | ⏸ Fraganty, ScentRev, Noteboxd, Fragplace, Fragella: dependem de chave do proprietário e de proxy. Perfume Picks, ScentVerdict, Parfica: só MCP |
| Marcas brasileiras, ZARA, Chanel, Lattafa, French Avenue | ⏸ Dependem de autorização: `docs/BRAND-AUTHORIZATIONS.md` (tabela e modelos). Nenhuma mensagem enviada |
| Interface | ✔ Presença da fragrância, sem confiança, sem faixa de público, sem "Externo", cartões objetivos, aviso de afinidade, painel lateral fixo |
| Catálogo | ✔ 2.078 perfumes, 187 casas. v1.4.1: 5 duplicados entre fontes unificados (Phantom Parfum, Irresistible, Uomo Born in Roma, La Nuit Trésor, Aqua Allegoria Forte Nerolia Vetiver). v1.4.2: Valentino Extradose e Purple Melancholia (Scento) unificados com as versões Donna após conferir as fichas oficiais; Deo Parfum e Deo Colônia como concentrações |
| Deduplicação | ✔ Regra única de identidade (`js/services/identity.js`) no build e na busca ao vivo. Tony Iommi Deified (Xerjoff) unificado. Nomes ambíguos da Valentino resolvidos com condição (notas e concentração) |
| Curadoria externa (lote 01, 27 registros) | ⏸ Revisado: 0 incorporados, 27 pendentes (sem licença, revisão de direitos pendente, política das marcas não permite; Nuancielo de fonte secundária). Dados em `private/` (fora do Git); situação em `docs/CATALOG-COVERAGE.md`. Para liberar: autorização da marca → `license` + `review_status: aprovado` → `npm run curation:review -- <lote> --aplicar` |
| Imagens | ⚠ 14 (nenhuma fonte nova com licença verificável) |
| Popularidade | ⚠ 180 fragrâncias em curadoria editorial pendente de revisão; sem dados autorizados novos. Desempate aplicado na lista geral e em cada aba |
| Auditoria | ⚠ Meta de 95% não atingida. Amostra original (100): base local 82%, combinado com Scento e 10ML 86%. Amostra complementar (200, 8 segmentos): local 57%, combinado 72,5%; nacionais 0/25 em todas as fontes (dependem de autorização). `docs/COVERAGE-AUDIT.md` |
| Testes | ✔ 134 unitários e de integração; e2e 173/173 (Playwright, emulação; não houve teste em aparelho físico) |
| Publicação | PR atualizado; **não mesclado**. O Pages publica a branch do PR |

### Próximos passos (v1.4)

1. **Roger:** decidir os pedidos de autorização (`docs/BRAND-AUTHORIZATIONS.md`), começando pelas 19 casas do lote de curadoria 01 (27 registros já pesquisados, prontos para entrar assim que autorizados) e, se quiser, o pedido à 10ML para alto volume ou cópia no repositório.
2. **Roger:** se quiser ativar um provedor com chave, criar a conta, guardar a chave num proxy próprio (nunca no site) e seguir `docs/PROVIDERS.md`.
3. **Roger:** revisar `data/source/popularity-br.json` e mudar `reviewStatus` para `revisado`.
4. Repetir a medição ao vivo de tempos em tempos: `npm run audit:live` e `npm run build:catalog`.
5. Imagens: fotos próprias sob licença aberta ou autorização das marcas.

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
