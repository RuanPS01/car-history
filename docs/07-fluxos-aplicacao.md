# 7. Fluxos da aplicação

## 7.1 Entrar e criar

1. A pessoa digita a placa na própria placa e a senha.
2. **Abrir** entra. Se não confere, o botão de criar ganha destaque, porque pode
   ser a primeira vez.
3. **Criar** mostra a placa, avisa que não há recuperação de senha e pede para
   repetir. Senha de pelo menos 8 caracteres.
4. As últimas seis placas ficam como atalho no aparelho, sem senha.

## 7.2 Adicionar por foto

```mermaid
flowchart TD
  A[Fotografar, escolher ou compartilhar] --> B[Bandeja, até 12 páginas]
  B --> C[Ler com IA]
  C -->|falhou| B
  C -->|leu| D[Fila de revisão, um registro por documento]
  B -->|Preencher à mão| D
  D --> E[Salvar]
```

- Uma leitura recebe todas as páginas, e a IA separa por documento.
- Falhou: as páginas continuam na bandeja, com o motivo, e dá para tentar de novo
  ou preencher à mão com elas.
- Página ilegível volta para a bandeja; as outras seguem para a revisão.
- A leitura continua se a pessoa for para outra tela.

## 7.3 Revisar

A tela mostra as páginas em cima e o mesmo formulário do preenchimento manual, e
avisa quando:

| Situação | O que aparece |
|---|---|
| a IA não teve certeza de um campo | marca "Confira", que some quando ele é editado |
| a placa do documento é outra | aviso vermelho, e os dados do carro não são preenchidos |
| parece um registro que já existe | link para ele |
| o hodômetro contradiz outro registro | a data e o número que não batem |
| o documento traz dados do carro que faltam | opção de completar o cadastro |
| há aviso aberto do mesmo tipo | opção de marcar como resolvido |

Nenhum deles impede de salvar: o usuário sabe mais que a regra.

## 7.4 Preencher à mão

"Preencher à mão" abre o formulário vazio, com ou sem páginas. Só título e data
são obrigatórios. Funciona sem IA configurada e sem internet.

## 7.5 Editar e completar

Na edição dá para trocar os documentos. "Completar com IA" lê os arquivos do
registro e preenche **só o que está vazio** (`fillBlanks`): o que a pessoa digitou
nunca é trocado.

## 7.6 Avisos

Não existe cadastro de lembrete: o aviso nasce de `dueDate` e `dueKm` de um
registro. Entra em "Chegando" 30 dias ou 1.000 km antes, ou quando o ritmo de uso
indica que o limite de km chega em 30 dias. Com data e km, vale o que vier
primeiro.

O registro novo pode encerrar o aviso do anterior. Só vem marcado quando todas as
palavras do assunto batem (troca de óleo com troca de óleo); os outros aparecem
desmarcados, para uma revisão geral não apagar em silêncio um aviso que ela não
resolveu.

## 7.7 Exportar em PDF

Tela `exportar`, aberta pelo histórico, resumo, veículo ou por um registro.

1. **Histórico completo** ou **Com filtro**: período, tipos e palavras. Quem vem do
   histórico com um filtro ligado já chega com ele.
2. **Incluir**: fotos e documentos, valores gastos, renavam e chassi. Tudo ligado;
   desligar serve para mostrar a um comprador.
3. **Gerar** monta o arquivo no aparelho e mostra o andamento, com cancelar.
4. **Baixar** ou **Compartilhar**.

O PDF traz a capa com placa e dados do carro, o recorte usado, gasto por ano, os
registros e, no fim, cada foto em uma página e as páginas originais dos PDFs. Cada
registro tem um link para a página do seu documento.

| Caso | O que acontece |
|---|---|
| PDF com restrição de edição (abre sem senha) | entra |
| PDF que pede senha para abrir, ou danificado | fica de fora e é listado na tela e no registro |
| documento ainda não baixado e sem internet | a geração para e avisa; não sai um PDF incompleto que pareça completo |
| texto fora do alfabeto latino | vira "?" |

Mudar qualquer opção descarta o PDF pronto, porque ele já não é o que a tela diz.

## 7.8 Cópia, senha, saída e exclusão

- **Cópia de segurança:** um JSON com tudo, inclusive os arquivos. Restaurar não
  duplica (compara o id) e só preenche os dados do carro que faltam. É também o
  caminho do modo local para a nuvem. O arquivo não tem senha.
- **Trocar a senha** pede a atual. É como se entrega o histórico ao comprador do
  carro: ele continua pela mesma placa.
- **Sair** limpa o cache do aparelho e volta para a placa.
- **Excluir** pede a senha e apaga registros, arquivos e a conta.

## 7.9 Compartilhar de outro app

No Android com o app instalado, "Compartilhar" (WhatsApp, galeria, banco) oferece
o Car History. O service worker guarda os arquivos e abre a tela de adicionar. Se
não há histórico aberto, eles esperam a entrada. O iPhone não tem esse recurso
para PWA: lá, use "Escolher fotos ou PDF".
