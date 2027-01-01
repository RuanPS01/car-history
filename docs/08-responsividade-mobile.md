# 8. Responsividade e celular

O uso principal é em pé, no balcão da oficina, com uma mão e sinal ruim. O
computador é a segunda tela.

## 8.1 Regras

1. Nada de rolagem horizontal na página a 360px. Só `chip-row` e `page-strip`
   rolam de lado, e por dentro.
2. Alvo de toque de pelo menos 44px.
3. Campo com letra de 16px, senão o iPhone amplia a tela.
4. Texto que vem do usuário ou da IA quebra em qualquer ponto
   (`overflow-wrap: anywhere`) ou corta com reticências em uma linha.
5. Filho de grid ou flex que recebe texto leva `min-width: 0`.

## 8.2 Um corte só

| Largura | Navegação | Conteúdo |
|---|---|---|
| até 799px | barra embaixo, com Adicionar em destaque no meio | coluna única |
| 800px ou mais | coluna à esquerda, com a placa em cima | até 720px, centralizado |

O outro ponto (620px) só põe o item do registro em uma linha.

## 8.3 Padrões reutilizáveis

- **`grid-2`**: campos em duas colunas que viram uma quando não cabem 150px. Dentro
  de `record-form`, alinha pelo pé, para rótulo de duas linhas não desalinhar.
  `span-2` ocupa a linha toda.
- **`item-row`**: no celular, a descrição em cima e tipo, quantidade, valor e
  remover embaixo.
- **`page-grid`**: miniaturas de pelo menos 96px, quantas couberem.
- **`facts`**: rótulo e valor lado a lado, com linha fina.

## 8.4 Teclado

- Android: `interactive-widget=resizes-content` no `index.html` encolhe a página.
- iPhone: o teclado cobre a página. `useKeyboardInset` mede e a barra de navegação
  desce para trás dele, em vez de flutuar sobre o campo.
- `inputMode` certo em cada campo: numérico para valor, km, ano e renavam.

## 8.5 Câmera e arquivos

- `capture="environment"` abre a câmera traseira direto. No computador vira
  escolha de arquivo.
- O segundo botão, sem `capture`, abre galeria e PDF. São dois campos porque um só
  não oferece os dois caminhos no Android.
- A foto é girada pela orientação gravada nela e reduzida antes de aparecer.
- Os campos de arquivo usam `hidden`. O CSS global dá `display: block` aos campos,
  por isso existe a regra `[hidden]` no topo do arquivo; não a remova.

## 8.6 Bordas da tela

`viewport-fit=cover` com `env(safe-area-inset-*)` na barra de navegação e no topo.
Altura sempre em `dvh`.

## 8.7 Como conferir

Abra a 360 x 740 e percorra: entrada, histórico com e sem registros, revisão com
vários itens, exportação com filtro. No console, o resultado tem de ser 0:

```js
document.documentElement.scrollWidth - document.documentElement.clientWidth
```
