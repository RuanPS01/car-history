# 10. Manutenção e granularidade

## 10.1 Quando criar um arquivo

- **Componente compartilhado:** no segundo uso real, não antes. Peça pequena vai
  para `shared.tsx`; com mais de 80 linhas, arquivo próprio.
- **Parte de uma tela só:** função no mesmo arquivo da tela.
- **Regra de negócio:** função pura em `utils/`, com teste. Conta dentro do JSX é
  sinal de que falta uma.
- **Hook:** quando o estado sobrevive à troca de tela ou serve a mais de uma.

Arquivo com mais de 400 linhas pede atenção; divida por assunto, não por tamanho.

## 10.2 Onde cada mudança acontece

| Mudança | Arquivos |
|---|---|
| Tipo de registro novo | `types.ts`, rótulos em `records.ts`, ícone em `shared.tsx`, prompt em `aiReader.ts`, `firestore.rules`, doc 06 |
| Campo novo no registro | ver [6.9](06-banco-de-dados.md#69-mudar-o-formato), mais `RecordForm`, `RecordView`, `pdfReport.ts`, `searchText` em `filter.ts`, `fillBlanks` e o prompt |
| Provedor de IA novo | ver [11.8](11-servico-de-ia.md#118-acrescentar-um-provedor) |
| Dado do carro novo | `VehicleFields`, `VEHICLE_LABEL`, `emptyVehicle`, prompt |
| Opção na exportação | `PdfOptions`, `ExportScreen`, `pdfReport.ts` |

O TypeScript aponta a maior parte: os rótulos são `Record<RecordKind, string>`, e
faltar um não compila.

## 10.3 Comentários

Explique a decisão e o defeito que ela evita. Não narre o código, não cite tarefa
nem data.

```ts
// Ruim: ordena os pedaços
// Bom: o id do pedaço é o número com zeros à esquerda, então a ordem do texto é a do arquivo
```

## 10.4 Testes

`npm test` cobre placa, data, dinheiro, hodômetro, avisos, filtro, leitura da IA,
fila de provedores, modo local, cópia e PDF. São as partes em que um erro não
aparece na tela: um centavo trocado, um aviso que some, um documento que ficou de
fora.

- Regra nova em `utils/` ou `services/` entra com teste do caso que a motivou.
- Tela não tem teste automático: confira no navegador.
- Regra do Firestore tem o próprio conferidor, `npm run test:rules`, que a pipeline
  roda antes de publicar.
- Nenhum teste chama provedor de IA de verdade.

## 10.5 Dependência nova

Só se resolver o que dez linhas não resolvem, funcionar no navegador e estar
mantida. Confira o peso na saída do `npm run build` e registre em
[2.1](02-tecnologias.md#21-o-que-é-usado). Peso grande e uso raro entra por
`import()`.
