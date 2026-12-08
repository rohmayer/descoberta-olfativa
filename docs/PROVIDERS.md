# Fornecedores de dados — avaliação, permissões e limitações

Levantamento feito em dezembro de 2026. Itens marcados “não verificado” não puderam ser confirmados na fonte primária neste ambiente (rede restrita) e **devem ser revisados pelo proprietário** antes de qualquer mudança de configuração.

## Resumo

| Fornecedor | Status | Motivo |
|---|---|---|
| Scento Perfume Database (dataset aberto) | **Ativo — base local** | CC BY 4.0: armazenamento, análise e redistribuição permitidos com atribuição |
| Scento Perfume API | **Ativo — busca complementar** | Gratuita, sem chave, CORS aberto; termos pedem cache e uso razoável |
| Curadoria editorial (nacional) | Ativo, pendente de revisão | Cobertura brasileira inexistente nas fontes abertas |
| Noteboxd | Desativado | Exige conta e chave Bearer; termos não verificados |
| Fragrantica | Desativado (dados) / links ativos | Sem API oficial autorizada identificada |

## Scento Perfume Database (dataset)

- Repositório: https://github.com/Scento-com/perfume-dataset — página: https://www.scento.com/perfume-database
- **Licença: CC BY 4.0** (verificada no README e no arquivo LICENSE do repositório). Atribuição exigida: “Scento — https://www.scento.com/perfume-database”, exibida no rodapé, em “Metodologia, fontes e privacidade”, em cada recomendação e no manifesto do catálogo.
- Snapshot 29/10/2026: 1.479 perfumes (1.478 após deduplicação), 160 casas, 420 matérias-primas.
- Campos: família, família secundária, caráter, estações, horários, pirâmide (1.387 com pirâmide), concentração (1.228), popularidade, ano (80) e perfumista (69) **somente quando verificados**; sem gênero e sem preço.
- Política da fonte: fatos retirados das páginas das próprias casas e de revendedores autorizados; descrições escritas pela Scento (não reproduzidas aqui).
- Cobertura por tipo de casa: designer 609 · nicho 386 · árabe 323 (Armaf, Afnan, Lattafa, Ajmal, Al Haramain, Rasasi, Swiss Arabian e outras 9) · tradicional 150 · artesanal 10.
- **Lacunas relevantes**: sem perfumaria brasileira; algumas casas muito conhecidas não estão na base (ex.: Chanel). Perfumes fora da base podem ser encontrados pela API (se existirem lá) ou informados manualmente.
- Atualização: mensal, via workflow que abre Pull Request.

## Scento Perfume API

- Docs: https://www.scento.com/developers/perfume-api · Código: https://github.com/Scento-com/perfume-api (MIT) · MCP: https://www.scento.com/mcp
- Base: `https://www.scento.com/api/perfume/v1` — `GET /perfumes?q=` (10 por página, paginação por `continuation`) e `GET /perfumes/{slug}`.
- Autenticação: nenhuma. Custo: gratuito. CORS: aberto (segundo o repositório oficial). Cotas: “no published request quota”.
- Termos (docs/limits-and-terms.md do repositório oficial): “Please cache answers, and keep your request rate reasonable”; respostas com cache de 1 h; proibido “copy it wholesale to rebuild a competing catalogue”, sobrecarregar ou contornar limites, ou apresentar respostas como endossadas por casas de perfumaria; manter a linha de citação “Scento Perfume API, scento.com” e o link `scento_page`.
- Página completa de termos (https://www.scento.com/terms-of-service#perfume-api): **não verificada** neste ambiente.
- Uso na aplicação: só quando a base local retorna menos de 4 resultados; cache de 1 h (memória/sessão); 2 requisições simultâneas no máximo; suspensão automática após falhas; nenhuma consulta massiva; a recomendação usa a base local (mesma origem, já licenciada).
- **Não testada ao vivo** neste ambiente (o domínio estava bloqueado pela rede do ambiente de desenvolvimento). O normalizador foi construído e testado com as respostas de exemplo publicadas na documentação oficial; se a API falhar, a aplicação segue funcionando apenas com a base local e informa o usuário. Recomenda-se uma verificação manual após a publicação (pesquisar um perfume que não esteja na base local).

## Noteboxd Fragrance Developer API

- Docs: https://developers.noteboxd.com/ — **não acessível neste ambiente; nada verificado na fonte primária.**
- Segundo a lista pública *awesome-perfume-apis* (CC0, out/2026): REST (OpenAPI 3.2) com pirâmides, acordes, perfumistas, avaliações e estatísticas de uso; conta e **chave Bearer**; 50 chamadas/dia grátis; pago acima disso.
- Por que está desativado: uma chave Bearer não pode ficar no frontend público; termos de cache, armazenamento e redistribuição desconhecidos; a cota gratuita é baixa para uso público.
- Para ativar: revisar os termos, criar proxy no servidor que guarde a chave e devolva dados no formato interno, configurar `providers.noteboxd` em `js/config.js` e liberar o host do proxy na CSP.

## Fragrantica

- Termos: https://www.fragrantica.com/terms-of-service.phtml — **não acessível neste ambiente; não verificados.**
- Não foi identificada API pública oficial. Conforme a diretriz do projeto: nenhum scraping, crawling, extração, endpoint interno ou base de terceiros derivada do Fragrantica (ex.: datasets “Fragrantica Perfumes” do Kaggle, FragDB) é utilizado.
- Uso atual: apenas um link “Consultar no Fragrantica” que abre a pesquisa pública do site, sem sugerir parceria. Pode ser desligado em `js/config.js` (`providers.fragrantica.linksEnabled: false`). Recomenda-se ao proprietário confirmar nos termos que links de pesquisa são aceitáveis.

## Outras opções levantadas (não integradas)

| Opção | Observação |
|---|---|
| Fraganty API | REST, CORS aberto, chave gratuita sob pedido por e-mail — candidata para avaliação futura |
| Parfum Bible API / MCP | REST sem chave; termos de reutilização a verificar |
| Fragella, Fragrance API (Fragplace), FragranceFinder, ScentRev | chave obrigatória; planos gratuitos muito limitados; pagos |
| FragDB, ParfumDB | derivados de Fragrantica/Parfumo — **não usar** sem prova de autorização |

## Casas oficiais

Informações das próprias marcas (pirâmides oficiais, público, preço sugerido) podem ser incorporadas via `data/source/imports/` quando a reutilização for permitida, com `provider`, `license` e `verified_at` preenchidos. Prioridade sugerida: casas brasileiras (O Boticário, Natura, Eudora, Granado, Phebo) e verificação dos registros editoriais atuais.
