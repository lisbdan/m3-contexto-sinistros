# Arquitetura

## Problema

A Perícia Ágil (empresa fictícia) recebe **demandas por e-mail** da seguradora e **evidências pelo WhatsApp**
(Sistema Poli), enviadas pelo segurado ou por terceiros (oficina, assistência técnica). Hoje isso gera:

- anexos de WhatsApp sem saber a qual sinistro pertencem;
- cobrança de documentos feita de memória, sem checklist;
- risco de expor dados pessoais e de o atendente "prometer" indenização;
- respostas inconsistentes entre analistas.

## Visão geral

```mermaid
flowchart LR
    subgraph Canais
        E[E-mail<br/>seguradora/regulador]
        W[WhatsApp<br/>Sistema Poli]
    end
    E --> I[1. Ingestão<br/>normaliza em Evento<br/>extrai campos]
    W --> I
    I --> C[2. Correlação<br/>nº sinistro / CPF / placa / telefone<br/>regra R06]
    C -- score < 0.7 ou empate --> T[(Fila de triagem<br/>humana)]
    C -- vinculado --> M[(3. Memória<br/>por sinistro)]
    M --> K[4. Conhecimento<br/>checklists, normas, condições<br/>RAG com citação]
    M --> X[5. Montador de contexto<br/>7 camadas + orçamento de tokens]
    K --> X
    R[6. Regras<br/>regras.yaml] --> X
    O[(Memória organizacional<br/>preferências do regulador)] --> X
    X --> L[7. LLM<br/>Claude / Mock]
    L --> V[8. Validador de regras<br/>corrige ou bloqueia]
    R --> V
    V --> S[Resposta ao canal]
    V --> A[(Auditoria JSONL)]
```

## Módulos e responsabilidades

Todos em `src/sinistros/`. Cada arquivo tem uma responsabilidade e conversa com os outros só por tipos de `modelos.ts`.

| # | Módulo | Arquivo | Responsabilidade única | Pode ser trocado por |
|---|--------|---------|------------------------|----------------------|
| 1 | Ingestão | `ingestao.ts` | Converter e-mail e webhook Poli em `Evento`; extrair nº do sinistro, CPF, placa, telefone, tipo; classificar o documento | Parser de Gmail/Graph API, OCR |
| 2 | Correlação | `correlacao.ts` | Decidir o sinistro de cada mensagem com score explicável; nunca chutar | Modelo de matching |
| 3 | Memória | `memoria.ts` | Guardar fatos, evidências e histórico por sinistro; compactar histórico; fila de triagem; preferências | SQLite (`node:sqlite`, como em `messageRepository.ts`), PostgreSQL |
| 4 | Conhecimento | `conhecimento.ts` | Indexar a base (Markdown + metadados), buscar trechos com id, filtrar por tipo, ler checklist estruturado | `vectorRepository.ts` (embeddings + `hybridScore`), Pinecone, LlamaIndex |
| 5 | Contexto | `contexto.ts` | Montar as 7 camadas em XML, mascarar dados, respeitar orçamento de tokens | — (núcleo) |
| 6 | Regras | `regras.ts` + `context/regras.yaml` | Fonte única das regras: renderiza no prompt e valida a saída | Motor de políticas |
| 7 | LLM | `llm.ts` + `clients/anthropic.ts` | Interface `gerar(ctx)`; Claude via Messages API, Mock determinístico, Mock indisciplinado | Qualquer modelo (ex.: `clients/openai.ts`) |
| 8 | Orquestrador | `orquestrador.ts` | Encadear os módulos por caso de uso e gravar auditoria | Fila/worker (BullMQ, n8n) |

## Como a plataforma reaproveita o modelo do curso

O repositório começou com o modelo TypeScript do curso (chatbot com janela de contexto, RAG com
embeddings, validação de entrada/saída). A plataforma segue as mesmas convenções (ESM, `.ts` executado
direto pelo Node, imports com extensão, `src/clients`, `src/utils`) e evolui cada ideia para o caso de sinistros:

| Ideia no modelo | Arquivo do modelo | Na plataforma |
|-----------------|-------------------|---------------|
| Juntar resumo + perfil + mensagens | `utils/stitchContext.ts` | `contexto.ts`: 7 camadas nomeadas, em ordem fixa, com tags XML |
| Comprimir quando passa do limite | `utils/maybeCompress.ts`, `utils/estimateTokens.ts` | Orçamento de tokens com prioridade de corte; compactação do histórico em `memoria.ts` |
| Guarda de entrada/saída por lista de palavras | `utils/validateInput.ts`, `utils/validateOutput.ts`, `utils/safeRagAnswer.ts` | `regras.ts`: regras declaradas em YAML, aplicadas no prompt **e** na saída, com ação "corrigir" ou "bloquear" |
| Prompt de RAG "use APENAS o contexto" | `utils/buildRagPrompt.ts` | Regras R04 (citar `[KB:id]`) e R07 (sem base → "não localizei"), verificadas por código |
| Memória da conversa em SQLite | `messageRepository.ts` | Memória por sinistro (fatos, evidências, histórico, resumo) |
| Busca vetorial híbrida | `vectorRepository.ts` | `conhecimento.ts` com a mesma assinatura de busca (TF-IDF local, troca por embeddings sem mudar o resto) |
| Políticas internas em `docs/*.txt` | `ingest.ts` | Entram na base de conhecimento como `POL-FIM-ANO` e `POL-FERIAS` (tipo "geral") |

## Decisões de projeto

1. **Instruir e fiscalizar.** Cada regra existe uma vez (`regras.yaml`) e é usada duas vezes: no prompt e no
   validador. Um modelo que desobedece não chega ao cliente (teste "modelo indisciplinado é contido").
2. **Fatos estruturados fora do LLM.** Pendências são calculadas por código (checklist − evidências recebidas).
   O modelo só redige. Isso elimina a alucinação mais cara: cobrar documento errado ou dizer que está tudo completo.
3. **Correlação com limiar e empate.** Sinais têm pesos; abaixo de 0,7 ou com empate vai para triagem humana.
4. **Minimização de dados.** O contexto enviado ao modelo já vem mascarado (CPF/telefone/e-mail). O modelo não
   precisa do CPF para redigir uma resposta.
5. **Citação obrigatória e verificável.** Todo trecho recebe um id (`DOC#seção`). Citações que não estão no contexto
   são removidas; resposta sem fonte recebe a fonte; consulta sem trecho relevante vira "não localizei".
6. **Fallback determinístico.** Se a resposta é bloqueada (R02/R07) ou a chamada ao modelo falha, a plataforma usa um template seguro.
7. **Tudo auditável.** Cada decisão vai para `auditoria.jsonl` com regras acionadas e fontes.

## Relação com os materiais de referência

- **System prompts (Anthropic):** camada de identidade e regras no `system`, dados no `user`, delimitados por tags XML.
  O `system` é estável e vai com `cache_control` (prompt caching) no `ClaudeLLM`.
- **MCP:** os módulos 2-4 são candidatos naturais a *tools* de um servidor MCP (`obter_sinistro`, `buscar_conhecimento`,
  `registrar_evidencia`), permitindo que o Claude Desktop/Code use a mesma plataforma (ver plano, fase 3).
- **Pinecone / LlamaIndex:** `BaseConhecimento.buscar()` tem a assinatura de um retriever; trocar TF-IDF por embeddings
  resolve casos semânticos ("jogar fora os móveis" ↔ "não descartar bens"), hoje não cobertos.
- **Context7:** útil para a equipe de desenvolvimento obter documentação atualizada das APIs (Poli, SDK da Anthropic) na fase de integração.
