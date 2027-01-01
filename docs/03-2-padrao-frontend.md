# 3.2 Padrão de frontend

## 3.2.1 Tela

- Uma tela é um componente em `src/components/`, sem propriedades quando possível:
  dados e ações vêm de `useApp()`.
- Começa por `screen-head` (telas da navegação) ou `BackHead` (telas de dentro).
- Nova tela entra no `switch` de `Screen`, em [src/App.tsx](../src/App.tsx), e na
  lista `TABS` (para a navegação marcar a aba certa).
- Trate sempre os casos vazio, carregando, erro e registro que não existe mais.
  Tela vazia diz o próximo passo, não só que está vazia.

## 3.2.2 Formulário

- Cada campo usa `Field`, que liga rótulo e campo e mostra a marca "Confira".
- Dinheiro em `MoneyInput` (digita só números, os dois últimos são centavos) e
  hodômetro em `KmInput`. Data em `input type="date"`.
- Salvar fica habilitado; o que falta é dito em frase ao tentar (`missingField`).
  Botão apagado não explica o motivo.
- O erro some quando o usuário mexe no formulário.
- Durante a gravação o botão muda de texto ("Salvando…") e trava.

## 3.2.3 Gravação e erros

- Toda chamada ao `store` fica em `try/catch`, com `errorMessage(err)` na tela. Os
  textos moram em [src/services/store.ts](../src/services/store.ts).
- Erro de IA usa `aiErrorMessage(err)`, que traz a frase do provedor.
- Sucesso é `flash('Registro salvo')`: curto, no rodapé, some sozinho.
- Ação que apaga pede confirmação em `Modal` e diz o que será perdido.

## 3.2.4 Texto da interface

- Frase curta, em português do dia a dia, sem ponto de exclamação.
- O botão diz o que faz ("Gerar PDF com 12 registros"), e o aviso usa o mesmo
  verbo ("PDF pronto").
- Erro diz o que aconteceu e o que fazer. Sem desculpas e sem código.
- Fale "histórico" e "registro". Nunca "compartimento", "store", "sessão".

## 3.2.5 CSS

Tudo em [src/styles.css](../src/styles.css), por blocos comentados, com classes em
inglês e `kebab-case`. Sem estilo no JSX. Antes de criar classe, procure:
`grid-2`, `group`, `check`, `facts`, `item-list`, `menu`, `chip`, `notice` cobrem
quase tudo.

## 3.2.6 Acessibilidade

- Botão só com ícone leva `aria-label` com o objeto ("Remover página 2").
- Ícone decorativo leva `aria-hidden`.
- A placa é lida letra a letra (`formatPlateLabel`).
- Alvo de toque de pelo menos 44px.
- Janela usa o `dialog` do navegador: foco e Esc já funcionam.
