# 1. Arquitetura

## 1.1 Visão geral

O Car History é só frontend. O navegador lê e grava os dados, reduz as fotos,
chama a IA e monta o PDF. Não há servidor nosso.

```mermaid
flowchart TD
  T[Telas: src/components] --> C[Contexto e hooks: src/app-context.ts, src/hooks]
  T --> S[Serviços: src/services]
  C --> S
  S --> U[Regras puras: src/utils]
  S -->|VehicleStore| L[IndexedDB do aparelho]
  S -->|VehicleStore| F[Firebase Auth e Firestore]
  S -->|fetch| IA[Claude, OpenAI, Gemini ou Ollama]
```

## 1.2 Decisões

| Decisão | Por quê |
|---|---|
| Sem servidor | Publicar é de graça e não há o que manter. O preço: sem notificação, sem recuperação de senha e com a chave de IA no aparelho de cada um |
| Um histórico é uma conta do Firebase Auth | A placa é pública (está na traseira do carro), então saber a placa não pode bastar. O caminho no banco usa o uid, e as regras só liberam o dono |
| Firebase ou navegador atrás da mesma interface | Dá para usar e desenvolver sem criar projeto. Ver [6.1](06-banco-de-dados.md#61-duas-formas-de-guardar) |
| Arquivos dentro do Firestore, em pedaços | O Cloud Storage do Firebase exige plano pago |
| Configuração de IA é do aparelho, não do carro | O histórico muda de dono junto com o carro; a chave de quem vendeu não pode ir junto |
| PDF gerado no aparelho | Funciona sem internet e nenhum documento passa por terceiros |

## 1.3 Pastas

| Pasta | O que tem | Pode importar |
|---|---|---|
| `src/components/` | telas e peças visuais | tudo |
| `src/hooks/` | estado que mais de uma tela usa ou que sobrevive à troca de tela | serviços, utils |
| `src/services/` | persistência, IA, PDF, cópia, regras de registro | utils |
| `src/utils/` | funções puras do domínio e acesso ao navegador (IndexedDB, imagem, cifra) | tipos e outros utils |
| `src/types.ts` | todos os tipos do domínio | nada |
| `public/` | ícones e o pedaço do service worker que recebe compartilhamentos | nada |
| `tests/` | testes das regras, da leitura da IA, do PDF e do modo local | |
| `script/` | conferências, preparo do Firebase e gerador de ícones | |

A exceção é [src/utils/filter.ts](../src/utils/filter.ts), que usa os rótulos de
`services/records.ts`.

## 1.4 Abertura do app

1. [src/main.tsx](../src/main.tsx) monta [src/App.tsx](../src/App.tsx).
2. `App` chama `loadStore()`, que importa só a implementação em uso (quem está no
   modo local não baixa o Firebase), e `restore()`, que devolve o histórico que
   ficou aberto.
3. Sem histórico aberto, `LoginScreen`. Com histórico, `Workspace`.
4. `Workspace` assina veículo e registros (`useVehicleData`), carrega a IA do
   aparelho, monta o `AppContext` e escolhe a tela pela rota.

Sair chama `store.close()` e recarrega a página: é o jeito certo de soltar da
memória tudo o que era daquele histórico, e o Firestore encerrado não reabre na
mesma página.

## 1.5 Estado

| Estado | Onde mora | Por quê |
|---|---|---|
| Veículo e registros | assinatura em `useVehicleData` | outro aparelho pode editar ao mesmo tempo |
| Hodômetro atual, avisos | calculado no `AppContext` | derivado: guardar criaria duas verdades |
| Páginas, leitura em curso e rascunhos | `useCapture`, no `Workspace` | a leitura segue e nada se perde ao trocar de tela |
| Filtro do histórico | `AppContext` | sobrevive à ida a um registro e vale na exportação |
| Campos de um formulário | a própria tela | ninguém mais usa |

## 1.6 Rotas

Pelo hash, em [src/hooks/useRoute.ts](../src/hooks/useRoute.ts): o GitHub Pages
responde 404 a caminho que não é arquivo, e o voltar do Android precisa voltar
uma tela. A lista está em [5.3](05-padroes-de-nomes.md#53-rotas).

`goBack` só usa o voltar do navegador quando há uma tela nossa atrás; quem chegou
por link direto vai para a tela de reserva.

## 1.7 PWA

- O service worker é gerado pelo `vite-plugin-pwa` e guarda o app inteiro,
  inclusive os módulos do Firebase e do PDF. Os dados têm cache próprio
  (IndexedDB).
- A atualização entra na próxima abertura. Não há recarga automática: ela jogaria
  fora fotos ainda não salvas.
- [public/share-target.js](../public/share-target.js) entra no service worker por
  `importScripts` e recebe o "Compartilhar" do Android. Ver
  [7.9](07-fluxos-aplicacao.md#79-compartilhar-de-outro-app).

## 1.8 Módulos carregados sob demanda

| Módulo | Quando carrega |
|---|---|
| `storeCloud.ts` (Firebase) | na abertura, se houver configuração |
| `storeLocal.ts` | na abertura, se não houver |
| `pdfReport.ts` (biblioteca de PDF) | ao gerar o primeiro PDF |

Importe `pdfReport.ts` só com `import()`; um import comum, que não seja de tipo,
traria 575 KB para a abertura.
