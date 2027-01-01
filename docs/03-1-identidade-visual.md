# 3.1 Identidade visual

## 3.1.1 A ideia

O app é o porta-luvas organizado do carro. Dois objetos reais dão a cara dele, e
só eles:

- **A placa Mercosul** é a identidade do histórico. Aparece na entrada (o campo
  onde se digita é a própria placa), no topo do app e na capa do PDF. As cores
  dela são as do objeto e não mudam no tema escuro.
- **O marco de quilometragem** (placa verde de rodovia) marca cada registro que
  tem hodômetro, ao longo de uma linha à esquerda: o histórico é a estrada que o
  carro já fez. Registro sem quilometragem é só um ponto na linha.

O resto fica quieto: listas com linha fina, poucos blocos coloridos, nenhum
enfeite. Não crie outros objetos de trânsito.

## 3.1.2 Letra

Barlow, desenhada a partir de placas de carro e de rodovia.

| Uso | Letra |
|---|---|
| Texto, campos, botões | Barlow 400 e 600 |
| Títulos, placa, marcos, totais em destaque | Barlow Semi Condensed 600 e 700 (`--condensed`) |

Tamanho mínimo de leitura: 0,875rem. Campos têm 1rem, porque abaixo de 16px o
iPhone amplia a tela a cada toque.

## 3.1.3 Cores

Definidas no topo de [src/styles.css](../src/styles.css), com o par escuro por
`prefers-color-scheme`.

| Variável | Papel |
|---|---|
| `--bg`, `--surface` | fundo da página, fundo de campo e de janela |
| `--ink`, `--ink-2` | texto principal e secundário |
| `--line`, `--field-line` | divisória; contorno de campo (contraste maior) |
| `--blue`, `--blue-fill`, `--blue-soft` | link e seleção; botão principal; fundo de informação |
| `--amber`, `--amber-soft`, `--amber-line` | dúvida da IA e prazo chegando |
| `--red`, `--red-fill`, `--red-soft` | vencido, erro, excluir |
| `--sign` | verde do marco de quilometragem |
| `--plate-blue`, `--plate-ink` | placa, iguais nos dois temas |

Amarelo quer dizer "confira", vermelho quer dizer "venceu ou falhou". Não use
nenhum dos dois para enfeitar. Cor nunca é o único sinal: vem sempre com palavra
ou ícone.

## 3.1.4 Botões

| Classe | Quando |
|---|---|
| `btn-primary` | a ação da tela, uma por vez |
| `btn-strong` | alternativa de mesmo peso |
| `btn-quiet` | ação secundária ou desistir |
| `btn-danger` | apagar, só dentro da janela de confirmação |

## 3.1.5 Ícones do app

Desenho em `public/icons/favicon.svg`. Mudou, rode
[script/build-icons.mjs](../script/build-icons.mjs) para refazer os PNG.

## 3.1.6 PDF

Usa Helvetica, que já vem em todo leitor, com a placa e o marco verde desenhados
nas mesmas cores ([src/services/pdfReport.ts](../src/services/pdfReport.ts)).
