# Documentação do Car History

Ponto de partida para quem vai mexer no projeto, pessoa ou agente de IA. Comece
por [00-regras-para-ia.md](00-regras-para-ia.md) e
[09-contexto-do-produto.md](09-contexto-do-produto.md); os outros são consulta.

| Documento | Responde |
|---|---|
| [00-regras-para-ia.md](00-regras-para-ia.md) | O que é obrigatório em toda alteração |
| [01-arquitetura.md](01-arquitetura.md) | Como o app se divide e por onde passam os dados |
| [02-tecnologias.md](02-tecnologias.md) | O que é usado, por quê, e como rodar e publicar |
| [03-1-identidade-visual.md](03-1-identidade-visual.md) | Cores, letra, placa e marcos de quilometragem |
| [03-2-padrao-frontend.md](03-2-padrao-frontend.md) | Como escrever tela, formulário, estado e texto |
| [04-componentes.md](04-componentes.md) | O que já existe para reaproveitar |
| [05-padroes-de-nomes.md](05-padroes-de-nomes.md) | Nomes de arquivos, tipos, rotas e classes |
| [06-banco-de-dados.md](06-banco-de-dados.md) | O que é guardado, onde, e quem pode ler |
| [07-fluxos-aplicacao.md](07-fluxos-aplicacao.md) | O passo a passo de cada tarefa do usuário |
| [08-responsividade-mobile.md](08-responsividade-mobile.md) | Regras para funcionar a 360px, com teclado e câmera |
| [09-contexto-do-produto.md](09-contexto-do-produto.md) | Para quem é, o que promete e o que não faz |
| [10-manutencao-e-granularidade.md](10-manutencao-e-granularidade.md) | Quando criar arquivo, comentar, testar |
| [11-servico-de-ia.md](11-servico-de-ia.md) | Provedores, prompt, validação da leitura |

## Pastas de apoio

- `kg/`: índice e grafo gerados a partir destes arquivos, para achar um trecho
  sem abrir tudo. Como consultar: [kg/schema.md](kg/schema.md).
- `historico/`: documentos aposentados. Não existe ainda; crie quando houver o
  primeiro. Nada ali vale como regra (ver
  [00-regras-para-ia.md](00-regras-para-ia.md)).

## Como manter

Cada assunto mora em um documento só, e os outros apontam para ele. Títulos são
numerados, e o número é o endereço do trecho no índice: não repita números. Depois
de editar, rode `npm run docs:kg` e inclua os JSON no mesmo commit.
