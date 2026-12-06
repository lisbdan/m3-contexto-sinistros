# Plataforma de contexto AI-first para comunicação de sinistros

Projeto prático do Módulo 3 (Engenharia de Contexto em IA), construído sobre o modelo TypeScript do curso.
Caso de uso: empresa de análise técnica de sinistros que recebe **demandas por e-mail** e **evidências pelo
WhatsApp (Sistema Poli)**. Todos os dados são fictícios (Perícia Ágil, Seguradora Aurora).

## O que a plataforma faz
- unifica e-mail e WhatsApp num mesmo sinistro (por nº, CPF, placa ou telefone) e manda o que não tiver vínculo seguro para triagem;
- mantém **memória por sinistro** (fatos, evidências, histórico, pendências) e preferências por regulador;
- aplica **regras** (LGPD, não prometer indenização, citar fonte, tom, formato por canal) no prompt **e** na saída;
- consulta a **base de conhecimento** (checklists, normas de prazo, condições gerais, políticas internas) com citação
  `[KB:id]` e diz "não localizei" quando não há base.

## Como rodar
Requer Node.js 22 ou mais recente. Os scripts rodam os arquivos `.ts` com o [tsx](https://tsx.is), instalado pelo
`npm install`, então funcionam mesmo em builds do Node sem suporte nativo a TypeScript (como o pacote `nodejs` do apt).

```bash
npm install
npm test              # 36 testes de comportamento (node:test)
npm run demo          # modelo simulado, sem chave de API; gera demo/saida_demo.md
npm run typecheck     # checagem de tipos da plataforma e dos testes
```

Para usar o Claude de verdade (opcional):

```bash
ant auth login        # ou: export ANTHROPIC_API_KEY=... (veja .env.example)
npm run demo:claude   # modelo padrão claude-opus-5-5; troque com MODELO_CLAUDE=...
```

Se a chamada ao modelo falhar (sem credencial, rede, recusa), a plataforma usa o template seguro e registra o erro
na auditoria; a demo continua rodando.

## Estrutura
```
context/              camadas de contexto editáveis (identidade.md, regras.yaml, tarefas/)
knowledge/            base de conhecimento (Markdown + front matter)
data/                 e-mails, mensagens Poli e preferências de reguladores (fictícios)
docs/                 ARQUITETURA, ESTRUTURA_DE_CONTEXTO, CASOS_DE_USO, PLANO_DE_IMPLEMENTACAO, ROTEIRO_APRESENTACAO
                      + políticas internas do modelo (*.txt), usadas também como conhecimento
src/sinistros/        ingestao, correlacao, memoria, conhecimento, contexto, regras, llm, orquestrador
src/clients/          openai.ts (modelo do curso) e anthropic.ts (plataforma)
src/demo.ts           demonstração ponta a ponta
src/*.ts, src/utils/  exemplos originais do modelo do curso (chatbot, RAG, fine-tuning), mantidos
tests/                testes de comportamento, regras, memória, conhecimento e correlação
demo/saida_demo.md    saída da última demo
```

## Mapa dos critérios de aceitação
| Critério | Como é atendido | Onde verificar |
|----------|-----------------|----------------|
| Arquitetura clara e modular, separação de responsabilidades | 8 módulos, uma responsabilidade cada, ligados só pelo orquestrador | `docs/ARQUITETURA.md` |
| Comportamento consistente | Mesma entrada, mesma saída; formato por canal | `tests/comportamento.test.ts` |
| Comportamento controlado | Regras no prompt e no validador; modelo indisciplinado é contido | `tests/regras.test.ts`, `tests/comportamento.test.ts` |
| Memória funcional e relevante | Persistência entre sessões, isolamento por sinistro, compactação sem perder fatos, preferências | `tests/memoria.test.ts` |
| Conhecimento usado corretamente e que reduz alucinação | Busca com filtro por ramo, citação `[KB:id]` verificada, "não localizei" sem base | `tests/conhecimento.test.ts`, regras R04/R07 |
| Estrutura reutilizável | Contexto, regras e conhecimento em arquivos; "como adicionar sem mexer no código" | `docs/ESTRUTURA_DE_CONTEXTO.md` |
| Documentação clara | Arquitetura, estrutura de contexto, casos de uso, plano | `docs/` |
| Casos de uso reais | 12 casos, cada um ligado a um teste ou à demo | `docs/CASOS_DE_USO.md` |
| Demonstração funcional | Caixa de entrada unificada, memória, consultas, guarda-corpo, contexto completo | `npm run demo`, `demo/saida_demo.md` |
