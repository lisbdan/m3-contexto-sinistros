# Plano de implementação

## Fase 0 - Protótipo (entregue)
Protótipo em Python validado e portado para TypeScript neste repositório: 8 módulos com dados fictícios,
36 testes de comportamento (`npm test`), demo reproduzível (`npm run demo`) e modo Claude (`npm run demo:claude`).

## Fase 1 - Projeto do módulo (apresentação)
1. Rodar `npm test` e `npm run demo` ao vivo.
2. Rodar `npm run demo:claude` com credenciais da Anthropic para mostrar que o mesmo contexto e as mesmas regras
   valem para um modelo real (o validador continua ativo).
3. Mostrar `demo/memoria/auditoria.jsonl` e a seção 5 da demo (contexto completo).

## Fase 2 - Integração real (piloto)
| Item | Como |
|------|------|
| E-mail | Leitura da caixa `demandas@` via Gmail API ou Microsoft Graph; anexos para storage |
| WhatsApp | Webhook do Sistema Poli -> endpoint HTTP (Fastify/Express) que chama `processarWhatsapp`; envio da resposta pela API do Poli (validar contrato do payload com a documentação do Poli) |
| Memória | Migrar JSON -> SQLite (`node:sqlite`, já usado no modelo) ou PostgreSQL (tabelas `sinistro`, `evidencia`, `evento`, `triagem`) |
| Conhecimento | Embeddings + vector store (o `vectorRepository.ts` do modelo, Pinecone ou LlamaIndex) mantendo metadados `tipo_sinistro` e id de trecho; manter o checklist como fonte estruturada |
| Classificação de anexos | Visão computacional/LLM multimodal para confirmar o tipo do documento (ex.: foto é mesmo de CNH) |
| Humano no circuito | Respostas ao regulador começam como rascunho aprovado pelo analista; WhatsApp automático só para confirmações |

## Fase 3 - Escala
- Servidor **MCP** expondo `obter_sinistro`, `buscar_conhecimento`, `listar_pendencias`, `registrar_evidencia` para uso no Claude Desktop pela equipe.
- Cobrança automática de pendências D+3 (norma NOR-PRZ-01, até 3 tentativas), respeitando a pausa coletiva (POL-FIM-ANO).
- Painel da fila de triagem e métricas (taxa de vínculo automático, tempo até documentação completa).

## Riscos e mitigação
| Risco | Mitigação |
|-------|-----------|
| Vínculo errado de evidência | Limiar, empate -> triagem, auditoria |
| Vazamento de dados pessoais | Mascaramento antes do modelo e na saída; logs sem dados em claro |
| Alucinação de cobertura | R02 bloqueia; pendências calculadas por código |
| Base desatualizada | Versão no front matter; revisão trimestral |
| Busca léxica perde sinônimos | Fase 2: embeddings |
| Falha ou indisponibilidade do modelo | Template determinístico e registro do erro na auditoria |

## Métricas de aceite (piloto)
- ≥ 85 % das evidências vinculadas automaticamente, 0 vínculos errados em amostra auditada.
- 0 respostas com dado pessoal em claro ou promessa de indenização.
- 100 % das respostas técnicas com citação válida.
