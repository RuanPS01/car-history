# 6. Banco de dados

## 6.1 Duas formas de guardar

| | Nuvem | Local |
|---|---|---|
| Quando | há `VITE_FIREBASE_*` na build | não há |
| Onde | Firebase Auth e Firestore | IndexedDB do navegador |
| Abre em outro aparelho | sim | só pela cópia de segurança |
| Código | [storeCloud.ts](../src/services/storeCloud.ts) | [storeLocal.ts](../src/services/storeLocal.ts) |

As duas cumprem a interface `VehicleStore`, em
[store.ts](../src/services/store.ts). Mudou uma, mude a outra.

## 6.2 A placa como conta

- A chave é a placa no **formato Mercosul**. A antiga é convertida (o segundo
  número vira letra: 0 é A, 1 é B, até 9 ser J), então ABC1234 e ABC1C34 abrem o
  mesmo histórico, e trocar a placa do carro não perde nada.
- No Firebase cada histórico é uma conta com o e-mail sintético
  `placa@placa.example.com`. O domínio `example.com` é reservado e não recebe
  mensagem. **Não troque por um domínio de verdade**: o dono dele poderia pedir a
  redefinição de senha e tomar qualquer histórico.
- Por isso não há recuperação de senha, e a tela avisa antes de criar.
- A entrada responde "Placa ou senha não conferem" nos dois casos, para não contar
  a estranhos quais placas têm histórico. Tentar criar uma placa que já existe
  revela isso; é o preço de não ter servidor.

## 6.3 Coleções

```
vehicles/{uid}                      dados do carro
  records/{recordId}                um registro
  files/{fileId}                    foto ou PDF: tipo, tamanho, número de pedaços
    chunks/{000, 001, ...}          conteúdo, até 900 KB por pedaço
```

O modo local tem as lojas `vehicles`, `records`, `files` (o arquivo inteiro) e
`keys`, com o mesmo formato de registro.

## 6.4 Veículo

| Campo | Tipo | Nota |
|---|---|---|
| `plate` | texto | Mercosul; as regras exigem que seja a da conta |
| `makeModel`, `yearMade`, `yearModel`, `color`, `fuel`, `renavam`, `chassis`, `engine` | texto | mesmos nomes do CRLV |
| `km`, `kmDate` | inteiro e data, ou nulo | hodômetro informado à mão |
| `notes` | texto | |
| `createdAt`, `updatedAt` | milissegundos | |

O hodômetro atual não é guardado: é a leitura mais recente entre os registros e
`km`.

## 6.5 Registro

| Campo | Tipo | Nota |
|---|---|---|
| `kind` | um dos oito tipos | muda o nome do prazo e do local na tela |
| `title`, `date` | texto, `AAAA-MM-DD` | os únicos obrigatórios |
| `km` | inteiro ou nulo | hodômetro no dia |
| `amount` | inteiro em centavos ou nulo | nulo é "não informado", diferente de zero |
| `place`, `docNumber`, `notes` | texto | |
| `items` | lista | `description`, `type`, `quantity`, `amount` (total da linha) |
| `extras` | lista de `label` e `value` | o que o documento traz e não tem campo |
| `dueDate`, `dueKm`, `dueDone` | data, inteiro, sim ou não | o aviso; vale o que vier primeiro |
| `files` | lista de `FileRef` | na ordem das páginas |
| `cover` | data URL pequena | miniatura da primeira página, para a lista não baixar arquivo |
| `source`, `model` | `ai` ou `manual`, texto | quem preencheu |

## 6.6 Arquivos

- A foto vira JPEG de até 880 KB e 2000px no lado maior, antes de ser guardada e
  enviada para a IA. O PDF fica como veio, até 10 MB.
- Ficam no Firestore porque o Cloud Storage exige plano pago. O documento vai até
  1 MiB, daí os pedaços.
- **Ordem de gravação:** arquivos primeiro, registro depois. Se a rede cair no
  meio sobra um arquivo sem dono, invisível; o contrário deixaria um registro
  apontando para foto que não existe. Ao apagar, o registro sai primeiro.
- `getFile` confere o tamanho: pedaço faltando é erro, nunca arquivo corrompido.

## 6.7 Quem pode ler

Regras em [firestore.rules](../firestore.rules), conferidas por
[script/check-rules.mjs](../script/check-rules.mjs):

- só a conta dona lê, grava e apaga o próprio histórico;
- ninguém lista `vehicles`;
- tipos, tamanhos e formatos são validados na gravação.

O administrador do projeto no Firebase enxerga tudo pelo console: os dados não são
cifrados de ponta a ponta. No modo local a senha separa os históricos no
aparelho, mas também não cifra; quem controla o aparelho consegue ler.

## 6.8 Sem internet

O Firestore guarda no aparelho e envia quando a rede volta. `write` espera 12
segundos e segue: a gravação já está segura localmente. Se o servidor recusar
depois, `onLateFailure` mostra um aviso fixo na tela.

Ao sair, o cache do aparelho é apagado, depois de esperar o que está na fila.

## 6.9 Mudar o formato

1. Campo novo entra em `src/types.ts`, com valor inicial em `emptyFields` ou
   `emptyVehicle`.
2. Registro antigo não tem o campo: trate a ausência na leitura.
3. Atualize as regras, o `check-rules.mjs` e este documento. A pipeline publica as
   regras antes do site (ver [2.4](02-tecnologias.md#24-publicação)). Quem ainda está
   com o app antigo aberto grava no formato antigo: as regras novas precisam aceitar.
4. Mudança incompatível sobe a `VERSION` de [backup.ts](../src/services/backup.ts).
