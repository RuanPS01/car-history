# 0. Regras para IA

## Protocolo de leitura econômica

1. Antes de abrir qualquer Markdown do repositório, consulte o
   [índice](kg/index.json) por domínio ou palavra-chave e busque no
   [grafo](kg/graph.json) apenas os IDs retornados e suas relações úteis. Use
   `jq` ou `rg` para carregar só o resultado.
2. Abra apenas as linhas `line_start` a `line_end` dos trechos relevantes. O
   Markdown citado é a fonte de verdade do conteúdo.
3. Nunca abra `docs/historico/` nem trechos listados em `restricted`, exceto se o
   usuário pedir explicitamente.
4. Sempre que modificar `docs/`, `README.md` ou `CLAUDE.md`, rode
   `npm run docs:kg` e inclua os JSON atualizados no trabalho. O
   [esquema](kg/schema.md) explica a consulta.

## 0.1 As três regras obrigatórias

### Regra 1: consultar a documentação antes de implementar

| Vou mexer em... | Leia antes |
|---|---|
| Qualquer coisa | [09-contexto-do-produto.md](09-contexto-do-produto.md) |
| Pastas, camadas, abertura do app, service worker | [01-arquitetura.md](01-arquitetura.md) |
| Dependências, versões, build, publicação | [02-tecnologias.md](02-tecnologias.md) |
| Cores, letra, placa, tema | [03-1-identidade-visual.md](03-1-identidade-visual.md) |
| Telas, formulários, estado, textos | [03-2-padrao-frontend.md](03-2-padrao-frontend.md) |
| Criar componente, hook ou serviço | [04-componentes.md](04-componentes.md) e [10-manutencao-e-granularidade.md](10-manutencao-e-granularidade.md) |
| Nomes de arquivos, tipos, rotas | [05-padroes-de-nomes.md](05-padroes-de-nomes.md) |
| Campos guardados, regras do Firestore, modo local | [06-banco-de-dados.md](06-banco-de-dados.md) |
| Entrada, leitura, revisão, avisos, exportação | [07-fluxos-aplicacao.md](07-fluxos-aplicacao.md) |
| Layout e qualquer coisa visual | [08-responsividade-mobile.md](08-responsividade-mobile.md) |
| Provedores, prompt, validação da leitura | [11-servico-de-ia.md](11-servico-de-ia.md) |

### Regra 2: atualizar a documentação depois de implementar

No mesmo trabalho, não depois. Sempre exigem atualização: componente, hook ou
serviço criado, renomeado ou removido (doc 04); rota ou camada nova (01 e 05);
campo guardado (06, e também [firestore.rules](../firestore.rules)); token visual
(03-1); padrão de layout (08); dependência (02); fluxo do usuário (07); prompt,
provedor ou limite de IA (11).

Documentação que descreve o que não existe mais é pior que documentação ausente.
Achou algo defasado, corrija na hora, mesmo fora do assunto da tarefa.

### Regra 3: nunca usar travessão, caractere de seta nem emoji

Vale para interface, comentário, commit, documentação e teste.

| Proibido | Código | Use no lugar |
|---|---|---|
| Travessão | U+2014 | dois pontos, vírgula, parênteses ou ponto |
| Meia-risca | U+2013 | "a" ou "até" em faixas, ou o hífen simples |
| Setas de qualquer tipo | U+2190 a U+21FF e parecidas | "para", "leva a", "vira", "vem de" |
| Emoji | vários | palavra, ou ícone do `lucide-react` |

Hífen, ícones desenhados (`ArrowLeft`) e a seta de sintaxe do Mermaid são
permitidos. [script/check-text.mjs](../script/check-text.mjs) confere o projeto
inteiro dentro do `npm run check`. Em teste que precise de um desses caracteres,
escreva o código (`\u{1F697}`).

## 0.2 Regras de implementação

1. **Interface em português do Brasil**, com acentos e cedilha, direto no JSX. Não
   há dicionário de tradução.
2. **Nunca use cor solta.** Use as variáveis de [src/styles.css](../src/styles.css),
   que já têm o par claro e escuro.
3. **Tudo funciona a 360px**, sem rolagem horizontal da página.
4. **Todo campo que a IA preenche também se preenche à mão**, no mesmo formulário.
   Nada depende de IA para ser cadastrado.
5. **A IA nunca salva sozinha.** O que ela lê passa pela revisão do usuário.
6. **Dinheiro é inteiro em centavos e data é texto `AAAA-MM-DD`.** Nunca `Date` nem
   número quebrado em um registro.
7. **Tela não fala com Firebase nem IndexedDB.** Só com a interface `VehicleStore`,
   e as duas implementações andam juntas.
8. **A chave de IA nunca sai do aparelho**, a não ser para o próprio provedor. Não
   vai para o Firestore, para a cópia de segurança nem para o PDF.
9. **Comente o porquê**, não o quê.
10. **Nunca faça commit na `main`.**

## 0.3 Checklist de fim de tarefa

- [ ] `npm run check` passa.
- [ ] Mudou `firestore.rules` ou um campo guardado: `npm run test:rules` passa.
- [ ] Conferi no navegador a 360px, no claro e no escuro.
- [ ] O fluxo manual continua completo sem IA configurada.
- [ ] Documentos afetados atualizados e `npm run docs:kg` rodado.
- [ ] Não criei nada que já existia em [04-componentes.md](04-componentes.md).
