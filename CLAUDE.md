# Car History

Antes de qualquer alteração neste repositório, leia
[`docs/00-regras-para-ia.md`](docs/00-regras-para-ia.md). Ele é obrigatório e
tem precedência sobre preferências próprias do modelo.

O índice da documentação está em [`docs/README.md`](docs/README.md). Para achar
um trecho sem abrir tudo, consulte [`docs/kg/index.json`](docs/kg/index.json)
por palavra-chave e abra só as linhas indicadas em
[`docs/kg/graph.json`](docs/kg/graph.json).

Quatro lembretes que valem para toda tarefa:

1. Consulte a documentação antes de implementar e atualize-a depois, no mesmo
   trabalho. Mexeu em `docs/`, rode `npm run docs:kg`.
2. Nunca use travessão, caractere de seta nem emoji em nenhum texto gerado.
3. Rode `npm run check` antes de entregar.
4. Trabalhe sempre em branch própria, nunca na `main`.
