# 2. Tecnologias

As versões exatas estão no [package.json](../package.json).

## 2.1 O que é usado

| Peça | Para quê | Por que esta |
|---|---|---|
| Vite, React, TypeScript | app | mesmo conjunto dos outros projetos da casa |
| Firebase (Auth e Firestore) | contas, dados, cache sem internet | plano gratuito, sem servidor |
| `vite-plugin-pwa` | service worker e manifest | gera o cache a partir da build |
| `@cantoo/pdf-lib` | montar o PDF e juntar PDFs guardados | é a versão mantida do `pdf-lib` (parado desde 2022) e abre PDF com restrição de edição |
| `lucide-react` | ícones | |
| `@fontsource/barlow` e `barlow-semi-condensed` | letra | vêm no pacote: funcionam sem internet e sem chamar o Google |
| `vitest`, `fake-indexeddb` | testes | |

Sem biblioteca de componentes, de estado, de rota ou de formulário: o app é
pequeno, e cada uma pesaria mais que o código que substituiria.

A IA é chamada por `fetch`, sem SDK, porque são quatro provedores e uma operação
só. Ver [11.2](11-servico-de-ia.md#112-provedores).

## 2.2 Variáveis de ambiente

Modelo em [.env.example](../.env.example).

| Variável | Efeito |
|---|---|
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | ligam o modo nuvem; sem elas, modo local |
| `VITE_BASE_PATH` | caminho do site (`/car-history/` no GitHub Pages) |
| `VITE_FIREBASE_EMULATOR` | usa os emuladores nesse endereço (`127.0.0.1`) |

São valores de build e ficam visíveis no site publicado. Isso é normal no
Firebase: quem protege os dados são as regras, não a chave.

## 2.3 Comandos

Listados no [README](../README.md#comandos). `npm run emulators` e
`npm run test:rules` baixam o `firebase-tools` na hora e exigem Java 25.

## 2.4 Publicação

[.github/workflows/deploy.yml](../.github/workflows/deploy.yml) roda em push na
`main`, em quatro etapas. Cada uma só começa se a anterior passou.

| Etapa | O que faz |
|---|---|
| Conferir | `npm run check` e `npm run test:rules` |
| Firebase | [script/deploy-firebase.mjs](../script/deploy-firebase.mjs): banco, regras, app web e login por senha |
| Gerar o site | build com os valores que a etapa anterior buscou |
| Publicar o site | GitHub Pages |

| Decisão | Por quê |
|---|---|
| Firebase antes do site | app novo com regras antigas teria gravações recusadas |
| Regras testadas antes de publicar | entram sozinhas em produção; um erro ali abre ou tranca todos os históricos |
| Uma secret só, `FIREBASE_SERVICE_ACCOUNT` | o resto se descobre com ela, e valor copiado à mão é valor que fica velho |
| Firebase em etapa separada, sem `npm ci` | nenhuma dependência do app roda perto da chave |
| Sem a secret, publica em modo local com aviso | dá para ver o site antes de criar o projeto |
| A build para se a configuração não chegar | sairia em modo local, e quem usa a nuvem veria o histórico vazio |

O script pode rodar quantas vezes for preciso: só cria o que falta. Para saber se o
login está ligado, tenta entrar com um endereço que não é placa e lê a recusa. Se
não conseguir ligar, para e diz onde clicar.

A região do banco está em [firebase.json](../firebase.json) e só vale na criação; o
Firebase não deixa mudar depois. Ativar o GitHub Pages é manual, porque o token da
pipeline não tem essa permissão. O passo a passo está no
[README](../README.md#publicar-no-github-pages).

Testar mudanças no script exige um projeto de verdade:
`FIREBASE_SERVICE_ACCOUNT="$(cat chave.json)" node script/deploy-firebase.mjs`.

## 2.5 Avisos conhecidos

- `npm audit` acusa itens moderados em `glob` e `minimatch`, trazidos pelo
  `workbox-build`. São usados só na build, com padrões escritos por nós; não vão
  para o site. A correção sugerida rebaixaria o `vite-plugin-pwa`.
- O Vite recusa duas builds do projeto ao mesmo tempo.
