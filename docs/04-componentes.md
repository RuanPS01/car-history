# 4. Componentes, hooks e serviços

Procure aqui antes de criar qualquer coisa.

## 4.1 Peças compartilhadas

Em [src/components/shared.tsx](../src/components/shared.tsx):

| Peça | Uso |
|---|---|
| `BackHead` | topo de tela de dentro, com voltar |
| `Field` | rótulo, campo, dica e marca "Confira" |
| `MoneyInput`, `KmInput` | campos de dinheiro e de quilometragem |
| `KindIcon` | ícone do tipo de registro |
| `KindChips` | filtro por tipo, no histórico e na exportação |
| `Notice` | aviso no corpo da tela: `info`, `warn`, `error` |
| `Spinner` | espera, com a frase do que está acontecendo |
| `Modal` | janela, com `modal-wide` para imagem |

Em arquivo próprio:

| Peça | Uso |
|---|---|
| `Plate`, `PlateInput` | a placa, para mostrar e para digitar |
| `RecordForm` | os campos de um registro: revisão, preenchimento à mão e edição usam este |
| `StoredFile` (em `RecordView.tsx`) | foto ou PDF guardado, baixado ao aparecer |
| `KmUpdateModal` | informar o hodômetro de hoje |
| `AiModelChain` | fila de modelos de IA |

## 4.2 Telas

| Tela | Rota | O que faz |
|---|---|---|
| `LoginScreen` | sem histórico aberto | abrir ou criar pela placa |
| `HistoryScreen` | `historico` | linha do tempo, busca, filtro por tipo |
| `AddScreen` | `adicionar` | câmera, arquivos, bandeja de páginas, leitura |
| `ReviewScreen` | `revisar` | fila de rascunhos, um por vez |
| `RecordView` | `registro/:id` | detalhes, documentos, resolver aviso, excluir |
| `RecordEdit` | `registro/:id/editar` | editar, trocar arquivos, completar com IA |
| `UpcomingScreen` | `avisos` | vencidos, chegando e mais à frente |
| `SummaryScreen` | `resumo` | gasto por ano e tipo, uso médio |
| `ExportScreen` | `exportar`, `exportar/:id` | PDF completo, filtrado ou de um registro |
| `VehicleScreen` | `veiculo` | dados do carro, cópia, senha, sair, excluir |
| `AiSettingsScreen` | `ia` | provedores, chaves, instruções |

## 4.3 Hooks

| Hook | Entrega |
|---|---|
| `useApp` (`src/app-context.ts`) | histórico aberto, dados, avisos, filtro, IA e `flash` |
| `useRoute`, `go`, `goBack` | rota atual e navegação |
| `useVehicleData` | veículo e registros, sempre atualizados |
| `useCapture` | páginas, leitura e rascunhos |
| `useFileUrl` | endereço temporário de um arquivo guardado |
| `useKeyboardInset` | altura do teclado no iPhone |

## 4.4 Serviços

| Arquivo | Responsabilidade |
|---|---|
| `store.ts` | interface `VehicleStore`, erros e escolha da implementação |
| `storeCloud.ts`, `storeLocal.ts` | as duas implementações |
| `records.ts` | rótulos por tipo, gravação com arquivos, duplicado, totais, `fillBlanks` |
| `aiProviders.ts` | chamada aos quatro provedores, fila e quarentena |
| `aiReader.ts` | prompt, validação da resposta e `readDocuments` |
| `aiConfig.ts` | configuração de IA cifrada no aparelho |
| `pdfReport.ts` | `buildPdf`; importe só com `import()` |
| `backup.ts` | cópia de segurança e restauração |
| `sharedFiles.ts` | arquivos recebidos pelo "Compartilhar" |

## 4.5 Regras puras

| Arquivo | Responde |
|---|---|
| `plate.ts` | formato da placa e equivalência entre a antiga e a Mercosul |
| `odometer.ts` | hodômetro atual, ritmo de uso, número que não faz sentido |
| `due.ts` | o que venceu, o que está chegando, qual aviso um registro resolve |
| `filter.ts` | recorte do histórico, o mesmo na busca e no PDF |
| `dates.ts`, `money.ts` | conta e formatação de data, dinheiro e km |
| `files.ts` | redução da foto, miniatura, download |
| `crypto.ts`, `idb.ts` | cifra, senha local e IndexedDB |
