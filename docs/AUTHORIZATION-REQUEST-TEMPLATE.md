# Modelo de solicitação de autorização de uso de dados

> Rascunho para o proprietário do projeto. **Nenhuma mensagem foi enviada.** Revise, personalize e envie apenas se e quando decidir.

---

**Assunto:** Solicitação de autorização: uso de informações olfativas de [MARCA] no projeto Descoberta Olfativa

Prezados,

Meu nome é [NOME], responsável pelo projeto **Descoberta Olfativa by Roger Mayer** ([URL DO SITE]). É uma ferramenta gratuita, sem cadastro e sem fins de venda, que ajuda as pessoas a identificar seu perfil olfativo e a descobrir fragrâncias compatíveis.

Gostaríamos de incluir perfumes de **[MARCA]** no catálogo da ferramenta e pedimos autorização para usar as seguintes **informações factuais** publicadas em [URL DO SITE OFICIAL / CATÁLOGO]:

- nome do perfume, linha e concentração (EDT, EDP, Parfum etc.);
- família olfativa e acordes principais;
- notas de saída, coração e fundo;
- ano de lançamento e perfumista, quando informados;
- público sugerido, clima e ocasiões, quando informados pela marca.

Compromissos do projeto:

- **não** reproduzimos textos publicitários, descrições autorais, imagens nem preços;
- cada perfume exibe a fonte (link para a página oficial) e a data da consulta;
- as informações servem só para calcular afinidades olfativas e explicar recomendações;
- não fazemos coleta automatizada sem permissão expressa; se preferirem, podemos receber os dados num arquivo enviado pela marca;
- removeremos ou corrigiremos qualquer informação a pedido da marca.

Pedimos, por gentileza, que nos informem:

1. se autorizam esse uso e em quais condições (atribuição, escopo, prazo);
2. se há um catálogo oficial, uma ficha técnica ou um arquivo que possamos usar;
3. se há alguma restrição a links para as páginas oficiais dos produtos.

Agradecemos a atenção e ficamos à disposição.

Atenciosamente,
[NOME]
[CONTATO]
[INSTAGRAM: @rogermayer_]

---

### Destinatários sugeridos (a confirmar pelo proprietário)

| Marca | Canal |
|---|---|
| Chanel (Brasil) | atendimento@chanel.com.br (indicado nos Termos e Condições de Uso de chanel.com/br) |
| Scento (para dúvidas sobre a API) | support@scento.com (indicado no OpenAPI) |
| Marcas brasileiras prioritárias | canal oficial de imprensa ou parcerias de cada marca (a levantar) |

### Registro após a resposta

Registre a autorização em `docs/DATA-SOURCES.md`, mudando a classificação para "Curadoria permitida" ou "Consulta autorizada" e citando o escopo. Depois catalogue os perfumes em `data/source/brands/<região>/<marca>.json` com `sources[].type: "autorizacao-da-marca"`.
