# Índice e grafo da documentação

`index.json` e `graph.json` são gerados por [build-kg.mjs](build-kg.mjs) a partir
dos títulos dos Markdown. Não edite à mão: rode `npm run docs:kg`.

## index.json

- `domains`: nome do documento (`banco-de-dados`, `servico-de-ia`) para a lista de
  trechos dele.
- `keywords`: palavra do título ou nome de código citado no texto, sem acento e em
  minúsculas, para os trechos em que aparece.
- `restricted`: trechos com status `historico` ou `planejamento`. Só abra com
  pedido explícito do usuário.

## graph.json

- `nodes`: cada trecho, com `file`, `title`, `line_start`, `line_end`, `domain` e
  `status`. A chave é o número do título (`6.3`).
- `edges`: relações `contem` (seção e subseção), `cita` (link para outro trecho) e
  `codigo` (link para arquivo do projeto).

## Consultar

```bash
jq '.keywords | with_entries(select(.key | test("placa")))' docs/kg/index.json
```

```bash
jq '.nodes["6.3"]' docs/kg/graph.json
```

```bash
jq '.edges[] | select(.from == "6.3" or .to == "6.3")' docs/kg/graph.json
```

Depois, abra só as linhas indicadas no arquivo.

## Marcar um trecho como planejamento

Logo abaixo do título, em uma linha própria:

```
<!-- status: planejamento -->
```

As subseções herdam. Tudo em `docs/historico/` é `historico` sem precisar marcar.

## Conferência

`npm run check` roda o gerador com `--check`: falha se os JSON estiverem velhos,
se dois títulos tiverem o mesmo número ou se um link apontar para arquivo ou
título que não existe.
