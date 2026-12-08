# Progresso e continuidade

Arquivo para retomar o trabalho em outra sessão sem reconstruir o contexto. Atualize-o ao final de cada etapa.

Última atualização: **2026-12-08**. Branch: `claude/sharp-wozniak-o300tb`. PR: rohmayer/descoberta-olfativa#1 (para `main`, ainda não mesclado).

## Estado atual (v1.1.0, Fase 2)

| Etapa da Fase 2 | Situação |
|---|---|
| 1. Inspecionar e preservar | ✔ Design e funcionalidades da v1.0 preservados |
| 2. Remover preços | ✔ Pergunta, campo, limitação, testes e documentação removidos; um teste garante a ausência |
| 3. Base Scento | ✔ Versão 2026.10.29 (a mais recente em 08/12/2026); `perfumes.jsonl`, `perfumes.csv` (conferência), `houses.csv` e `materials.csv` usados; atribuição, licença, versão e alterações exibidas |
| 4. Consolidar e deduplicar | ✔ 1.479 → 1.478 (1 duplicata interna da Scento); `perfumes.csv` sem divergências |
| 5. Documentação de licenças | ✔ `docs/DATA-SOURCES.md`, `docs/AUTHORIZATION-REQUEST-TEMPLATE.md` |
| 6. Revisar os 8 nacionais | ✔ Movidos para os arquivos por marca como `pendente` e fora da produção; classificação estimada descartada |
| 7. Expandir marcas brasileiras | ⚠ Estrutura e validador prontos (18 arquivos). **Nenhum perfume verificado**: sites oficiais com 403 ou domínio não confirmado (ver abaixo) |
| 8. Chanel e casas internacionais | ⚠ Auditoria feita (`docs/CATALOG-COVERAGE.md`). Chanel com uso restrito pelos termos; 12 casas prioritárias ausentes |
| 9. Validar Scento API | ✔ Validada ao vivo: `npm run test:live` 8/8 e diagnóstico no navegador |
| 10. Testar algoritmo | ✔ Testes de negativos, dados incompletos, público e consistência |
| 11. Integração | ✔ 77 testes unitários e de integração, 3 jornadas e2e (Instagram/iPhone, Android, desktop) |
| 12. Publicação | PR atualizado; **não mesclado** (aguarda revisão do proprietário) |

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

1. **Marcas brasileiras.** Para cada marca em `data/source/brands/br/`:
   - confirmar o domínio oficial;
   - ler os termos num navegador;
   - registrar a classificação em `sourcePolicy`;
   - se permitido, catalogar os perfumes com `sources[].url`, `checkedAt`, `type` e `verification.status`;
   - rodar `npm run build:catalog && npm test`.

   Prioridade: Natura, O Boticário, Granado, LAB 8, depois as demais.
2. **Domínios a confirmar:** LAB 8, Azza Parfums, Nuancielo, Amyi, In The Box, Adel Perfumes, Maison Viegas, Thera Perfumes, Sapientiae Niche, Eudora, Phebo, Mahogany, L'Occitane au Brésil, Avatim e Água de Cheiro. Depois, liberá-los na rede do ambiente `descoberta-olfativa`.
3. **Natura, O Boticário e Granado** recusam acesso automatizado (HTTP 403). Use leitura manual num navegador e curadoria, ou peça autorização. Não contorne o bloqueio.
4. **Chanel.** Pedir autorização (modelo pronto). Até lá, os usuários podem cadastrar perfumes Chanel manualmente.
5. **Casas internacionais ausentes:** Xerjoff (disponível na API ao vivo), BDK Parfums, Louis Vuitton, Essential Parfums, Fragrance World, Maison Alhambra, Paris Corner, Al Wataniah, Ahmed Al Maghribi, Zimaya e Gulf Orchid. Procure bases abertas licenciadas ou autorização.
6. **Fragrantica.** Ler os termos num navegador. Só reativar os links se forem explicitamente permitidos.
7. **Após publicar:** abrir `/tests/live/diagnostico.html` no GitHub Pages e registrar o resultado em `docs/DATA-SOURCES.md`.

## Decisões registradas

- Respostas da Scento API **não** entram na base local (os termos vedam a cópia integral para reconstruir catálogo).
- Registros sem fonte verificável não entram em produção, mesmo que isso reduza a cobertura nacional a zero.
- A atualização automática do catálogo fica só sob demanda (`workflow_dispatch`); não há rotina agendada.
- Público só é exibido quando declarado no nome comercial (Scento) ou pela marca.
- Ambiente de desenvolvimento: `descoberta-olfativa` (personal), com os domínios scento, fragrantica, chanel, natura, boticario e granado liberados pelo proprietário em 08/12/2026.
