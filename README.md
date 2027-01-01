# Car History

Histórico de manutenção e documentos do carro, guardado pela placa. Você
fotografa o papel (nota da oficina, CRLV, multa, IPVA, seguro, etiqueta de óleo),
a IA lê e preenche o registro, você confere e salva. Tudo também pode ser
preenchido à mão, e o histórico sai em PDF, completo ou filtrado.

É um PWA: roda no navegador, instala no celular e abre sem internet. Não há
servidor próprio: os dados ficam no Firebase (plano gratuito) ou só no aparelho.

A documentação técnica está em [docs/README.md](docs/README.md).

## Rodar no computador

Precisa do Node 22 ou mais novo.

```bash
npm install
```

```bash
npm run dev
```

Sem nenhuma configuração o app abre em **modo local**: tudo fica no navegador em
que foi cadastrado. Serve para experimentar e para desenvolver. Limpar os dados
do navegador apaga o histórico, então baixe uma cópia de segurança (tela Veículo).

## Guardar na nuvem (Firebase)

Com o Firebase o mesmo histórico abre em qualquer aparelho com a placa e a senha.

1. Crie um projeto em [console.firebase.google.com](https://console.firebase.google.com).
   O plano gratuito (Spark) basta.
2. Em **Configurações do projeto**, **Contas de serviço**, clique em **Gerar nova
   chave privada** e guarde o arquivo JSON.
3. No [IAM do Google Cloud](https://console.cloud.google.com/iam-admin/iam),
   escolha o mesmo projeto, edite a conta `firebase-adminsdk` e acrescente os
   papéis **Firebase Admin** e **Service Usage Admin**.
4. Siga [Publicar no GitHub Pages](#publicar-no-github-pages).

O resto é com a pipeline: ela cria o banco, publica as regras de acesso, registra o
app web e liga o login por senha. O que já existir no projeto é aproveitado.

O banco novo nasce em São Paulo (`southamerica-east1`, em
[firebase.json](firebase.json)), e **a região não muda depois**. Para usar outra,
troque antes da primeira publicação.

A chave dá acesso total ao projeto: nunca a coloque no repositório, e apague o
arquivo do computador depois de criar a secret.

Para usar a nuvem também no computador, copie os valores do app web
(**Configurações do projeto**, Seus apps) para um arquivo `.env`, com o
[.env.example](.env.example) de modelo.

Quem usou o modo local leva os dados para a nuvem pela tela Veículo: baixe a
cópia de segurança antes e restaure depois de criar o histórico no Firebase.

## Ligar a leitura por IA

A configuração é feita dentro do app, em Veículo, Leitura por IA: escolha o
provedor (Gemini, Claude, OpenAI ou Ollama) e cole a sua chave. Ela fica cifrada
no aparelho, não vai para o Firebase, e as fotos seguem direto do aparelho para o
provedor. O custo de cada leitura é cobrado na sua conta do provedor. Detalhes em
[docs/11-servico-de-ia.md](docs/11-servico-de-ia.md).

## Publicar no GitHub Pages

A cada push na `main`, a pipeline
[.github/workflows/deploy.yml](.github/workflows/deploy.yml) confere o projeto,
prepara o Firebase e publica o site, nessa ordem. Se uma etapa falha, as seguintes
não rodam. Dá para rodar de novo em **Actions**, **Publicar**, **Run workflow**.

Duas coisas são feitas uma vez só, no repositório:

1. Em **Settings**, **Pages**, escolha **GitHub Actions** como origem.
2. Em **Settings**, **Secrets and variables**, **Actions**, crie a secret:

| Secret | Conteúdo |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | o arquivo JSON da conta de serviço, inteiro |

Sem a secret, o site é publicado em modo local e a pipeline mostra um aviso.

No celular, abra o endereço e escolha "Instalar app" (Android) ou "Adicionar à
Tela de Início" (iPhone). No Android instalado, o Car History também aparece no
"Compartilhar": dá para mandar a nota em PDF direto do WhatsApp.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | app em desenvolvimento |
| `npm run build` | gera `dist/` |
| `npm run preview` | serve a build, com o service worker |
| `npm run check` | tipos, testes, caracteres proibidos e índice da documentação |
| `npm run emulators` | Firebase local (Java 25), para o modo nuvem sem projeto real |
| `npm run test:rules` | confere as regras do Firestore no emulador (Java 25) |
| `npm run docs:kg` | refaz o índice da documentação |

## Limites que vale conhecer

- **Não há recuperação de senha.** Quem perde a senha perde o acesso ao histórico.
- O app não prova quem é o dono do carro: a primeira pessoa a criar o histórico
  de uma placa fica com ele naquela instalação.
- Os avisos aparecem quando o app é aberto; sem servidor, não há notificação.
