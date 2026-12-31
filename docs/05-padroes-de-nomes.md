# 5. Padrões de nomes

## 5.1 Arquivos e código

| O quê | Padrão | Exemplo |
|---|---|---|
| Componente e tela | `PascalCase.tsx`; tela termina em `Screen` | `ExportScreen.tsx` |
| Hook | `useAlgo.ts` | `useCapture.ts` |
| Serviço e utilitário | `camelCase.ts` | `aiReader.ts` |
| Tipo | `PascalCase`, sem prefixo | `VehicleRecord` |
| Constante de módulo | `MAIUSCULAS` | `MAX_PAGES` |
| Classe CSS | `kebab-case` | `km-mark` |
| Teste | `assunto.test.ts` em `tests/` | `pdf.test.ts` |
| Documento | `NN-assunto.md` | `06-banco-de-dados.md` |

Código em inglês; comentários, textos, testes (`it('...')`) e documentação em
português.

## 5.2 Vocabulário

| Na interface | No código | O que é |
|---|---|---|
| histórico | `Session`, `vehicles/{id}` | tudo de uma placa |
| registro | `VehicleRecord` | um documento ou serviço |
| tipo | `RecordKind` | manutenção, multa, seguro e outros |
| aviso | `dueDate`, `dueKm`, `DueItem` | prazo que nasce de um registro |
| página | `PageFile` | foto ou PDF ainda não guardado |
| documento guardado | `FileRef` | foto ou PDF de um registro |
| rascunho (não aparece na tela) | `RecordDraft` | registro esperando revisão |

Valores gravados ficam em português sem acento (`manutencao`, `servico`), porque
são os mesmos do prompt da IA.

## 5.3 Rotas

`#/historico`, `#/adicionar`, `#/revisar`, `#/avisos`, `#/resumo`, `#/veiculo`,
`#/ia`, `#/exportar`, `#/exportar/:id`, `#/registro/:id`, `#/registro/:id/editar`.
Rota desconhecida mostra o histórico.

## 5.4 Chaves no aparelho

| Chave | Onde | Conteúdo |
|---|---|---|
| `car-history` | IndexedDB | dados do modo local e a chave que cifra a de IA |
| `car-history.ai` | localStorage | configuração de IA, com as chaves cifradas |
| `car-history.recent` | localStorage | placas abertas neste aparelho, sem senha |
| `car-history.local-session` | localStorage | histórico aberto no modo local |
| `compartilhados` | Cache Storage | arquivos recebidos, até o app buscar |

## 5.5 Commits

Em português, no presente, dizendo o que muda para quem usa: "Exporta o histórico
em PDF". Branch própria, nunca a `main`.
