# Progresso e continuidade

Arquivo para retomar o trabalho em outra sessão sem reconstruir o contexto. Atualize-o ao final de cada etapa.

Última atualização: **2026-12-08**. Branch: `claude/sharp-wozniak-o300tb`. PR: rohmayer/descoberta-olfativa#1 (para `main`, ainda não mesclado).

## Estado atual (v1.2.0, Fase 3)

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
npm run build:catalog   # reconstrói data/ e regenera docs/CATALOG-COVERAGE.md
```

```bash
npm test                # unitários e integração (offline)
```

```bash
npm run test:live       # Scento API ao vivo (precisa de rede para www.scento.com)
```

```bash
NODE_PATH=$(npm root -g) npm run test:e2e
```

## Próximos passos (em ordem)

1. **Roger:** revisar `data/source/popularity-br.json` (níveis por fragrância) e mudar `reviewStatus` para `revisado` quando concluir.
2. **Roger:** criar o grupo de ofertas e colocar o link https em `js/config.js` → `offersGroupUrl`. A seção aparece sozinha.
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
- Fase 3: domínios adicionais liberados no ambiente `descoberta-olfativa` (Wikipédia, Commons, ZARA e sites das marcas brasileiras).
