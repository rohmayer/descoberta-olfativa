# Registro de alterações

## 1.3.0 — 2026-12-09 (Fase 4: expansão do catálogo)

- **Catálogo**: 1.489 → 2.095 perfumes e 162 → 187 casas. Nova base aberta **Fragrance Hunter** (CC BY 4.0): +606 perfumes como "dados parciais", com a página de origem de cada lista de notas. Nunca substitui a Scento nem a curadoria por marca.
- **Wikidata** (CC0): completa ano e perfumistas vazios, com origem registrada por campo.
- **Imagens**: 13 fotos de frascos do Open Beauty Facts (CC BY-SA 3.0), conferidas uma a uma (14 no total).
- **Busca**: apelidos de marca (ysl, ck, mfk, pdm, jpg, d&g…), nomes compactos (n5, 9pm) e nome sem a marca ("Code"). Desempate leve para perfumes com popularidade documentada.
- **Auditoria de cobertura** (`docs/COVERAGE-AUDIT.md`): amostra fixa de 100 perfumes populares no Brasil, independente das listas do proprietário. 80/100 encontrados (74 antes dos ajustes de busca); nenhum perfume do catálogo deixa de ser encontrado.
- **Atualização contínua**: `npm run update:sources` (Scento, Fragrance Hunter, Wikidata), `npm run import:check` para planilhas CSV/JSON autorizadas, workflow manual ampliado.
- Testes: 105 unitários e de integração; e2e completo aprovado.

## 1.2.0 — 2026-12-08 (Fase 3)

- **Persistência corrigida**: só testes incompletos ficam salvos (chave `progresso:v2`). Ao gerar o resultado, as respostas são apagadas; o resultado fica só na memória da página. Voltar ao início, reabrir, usar o histórico do navegador ou abrir `#resultado` começa do zero. Dados de versões antigas são descartados. Cache de catálogo preservado. "Editar minhas avaliações" continua funcionando.
- **Popularidade no Brasil** como desempate: dentro da faixa de afinidade (mínimo 80%, margem de 7 pontos), perfumes populares passam à frente. Afinidade exibida, perfil e exclusões inalterados. Estrutura independente (`data/source/popularity-br.json`, 180 fragrâncias, curadoria editorial pendente de revisão). Selo discreto nos cartões.
- **Categorias corrigidas**: origem, posicionamento e categoria separados; Amouage é Nicho (origem Omã). Correções documentadas em `data/source/house-classification.json`.
- **Grupo de ofertas**: seção "Agora você sabe o que procurar." após as recomendações, com link configurável em `js/config.js` (`offersGroupUrl`, só https). Fica oculta enquanto não houver link válido.
- **Imagens de frascos** nas sugestões de busca, na seleção e nas recomendações: só imagens autorizadas, para o perfume e a concentração exatos, hospedadas no site, com carregamento preguiçoso, sem corte e com placeholder neutro. Registro de origem e licença validado no build (`docs/IMAGES.md`).
- **Catálogo**: Chanel (6, Wikipédia CC BY-SA, parcial), L'Occitane au Brésil (5, site oficial), ZARA como prioritária. 1.478 → 1.489 perfumes. Situação de cada site oficial documentada.
- Testes: 97 unitários e de integração e 104 verificações e2e (incluindo dois usuários seguidos, imagens indisponíveis e CTA com e sem link).

## 1.1.0 — 2026-12-08 (Fase 2)

- **Preços removidos integralmente**: pergunta de faixa, campo na base, limitação exibida, testes e documentação. Preferências antigas salvas têm o campo descartado.
- Scento Perfume Database confirmada na versão mais recente (2026.10.29). O build lê a versão do `datapackage.json`, confere `perfumes.csv` com `perfumes.jsonl` e registra as alterações feitas sobre a base CC BY 4.0.
- Catálogo próprio por marca (`data/source/brands/`) com validação automática: fonte com URL e data, status de verificação, bloqueio de dados gerados por IA, de termos INCI e de pirâmides copiadas para contratipos. 18 marcas brasileiras estruturadas.
- **Os 8 registros nacionais preliminares saíram da produção** por falta de fonte verificável. O catálogo local passa de 1.486 para 1.478 perfumes.
- Scento Perfume API **validada ao vivo** (`npm run test:live`, 8/8) e diagnóstico no navegador (`tests/live/diagnostico.html`).
- Links opcionais do Fragrantica desativados até a verificação dos termos.
- Seção "Metodologia, fontes e privacidade" ampliada: atribuição, licença, versão, alterações e escopo da licença.
- Novos documentos: `docs/DATA-SOURCES.md`, `docs/CATALOG-COVERAGE.md` (gerado), `docs/PROGRESS.md`, `docs/AUTHORIZATION-REQUEST-TEMPLATE.md`.
- Workflow de atualização do catálogo passa a ser só sob demanda.
- Testes: 77 unitários e de integração (buscas obrigatórias, flankers, concentrações, público, dados incompletos, só base local, ausência de preços) e e2e atualizado.

## 1.0.0 — 2026-12-08

Primeira versão pública.

- Jornada completa: início, seleção e avaliação de perfumes, preferências opcionais, resultado e recomendações.
- Catálogo local com 1.486 fragrâncias: 1.478 da Scento Perfume Database (CC BY 4.0, snapshot 29/10/2026) e 8 registros editoriais de perfumaria nacional (pendentes de revisão).
- Busca complementar na Scento Perfume API, com cache, timeout, controle de concorrência e suspensão automática.
- Motor olfativo determinístico (vetores de 17 dimensões, cosseno, Jaccard, recorrência, penalização contextual, confiança).
- Taxonomia com 420 matérias-primas traduzidas para o português.
- Imagem 1080 × 1920 para Stories gerada localmente; compartilhamento nativo; cópia de link.
- Registro manual de perfumes não encontrados.
- Service worker para funcionamento parcial sem conexão.
- Testes unitários (41) e de ponta a ponta (Instagram/iPhone, Android, desktop).
- Workflows: testes em Pull Requests e atualização do catálogo.
