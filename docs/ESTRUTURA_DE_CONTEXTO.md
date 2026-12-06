# Estrutura de contexto

O contexto é **modular**: cada camada vem de um arquivo/fonte próprio, tem um dono e pode ser alterada sem tocar no código.

## Camadas (ordem fixa)

| Camada | Onde fica no prompt | Fonte | Muda com que frequência | Cortável? |
|--------|--------------------|-------|-------------------------|-----------|
| 1. Identidade | `system` `<identidade>` | `context/identidade.md` | Rara (versão) | Não |
| 2. Regras | `system` `<regras>` | `context/regras.yaml` | Por decisão de compliance | Não |
| 3. Preferências do destinatário | `system` `<preferencias_destinatario>` | `data/preferencias_reguladores.json` | Por regulador | Não |
| 4. Memória do sinistro | `user` `<memoria_sinistro>` | `MemoriaSinistros` | A cada evento | Histórico antigo sim; fatos e pendências não |
| 5. Conhecimento | `user` `<conhecimento>` | `knowledge/*.md` (+ `docs/*.txt`) via busca | Por consulta | Sim, menor score primeiro |
| 6. Tarefa | `user` `<tarefa canal=...>` | `context/tarefas/*.md` | Por caso de uso | Não |
| 7. Entrada | `user` `<entrada>` | Mensagem atual, mascarada | Por evento | Não |

O que é estável fica no `system` (e vai com *prompt caching* no `ClaudeLLM`); o que é dinâmico fica no `user`.

## Exemplo real gerado pela plataforma

Veja a seção 5 de [`demo/saida_demo.md`](../demo/saida_demo.md). Resumo:

```xml
<identidade> Você é o Assistente de Comunicação de Sinistros ... </identidade>
<regras versao="1.0">
- [R01] Sigilo de dados pessoais (LGPD): Nunca exponha CPF, telefone ou e-mail completos...
- [R02] Proibido prometer ou negar indenização: ...
...
</regras>
<preferencias_destinatario>- (nenhuma)</preferencias_destinatario>
---------------------------------------------------------------- (user)
<memoria_sinistro>
sinistro: SIN-2026-00123
segurado: Marcos Vieira Tavares
cpf: ***.***.***-09
telefone: (11) *****-4321
evidencias_recebidas: aviso_sinistro (...), fotos_danos (IMG_2031.jpg), boletim_ocorrencia (...)
pendencias: CNH do condutor...; CRLV do veículo segurado; Orçamento de oficina...
- 2026-12-01T09:12:00 [email] demanda recebida (...)
</memoria_sinistro>
<conhecimento>(trechos com id="CHK-AUTO-01#1" ...)</conhecimento>
<tarefa canal="whatsapp"> Tarefa: responder ao segurado ... </tarefa>
<entrada> segue o BO </entrada>
```

## Formato dos arquivos de contexto

- **Identidade e tarefas:** Markdown. A identidade tem front matter (`camada`, `versao`).
- **Regras:** YAML, uma entrada por regra com `id`, `nome`, `fase` (`pre`, `contexto`, `pos`), `acao`
  (`corrigir` ou `bloquear`), `instrucao` e parâmetros (limiares, padrões, limite de caracteres).
- **Conhecimento:** Markdown com front matter (`id`, `titulo`, `tipo_sinistro`, `versao`); cada `## seção` vira um
  trecho citável `ID#n`. Checklists listam itens como `- [DOC:codigo] descrição`, lidos por código (sem LLM).

## Como adicionar coisas sem mexer no código

| Quero... | Faço... |
|----------|---------|
| Novo tipo de sinistro (ex.: roubo) | Criar `knowledge/checklist_roubo.md` com `tipo_sinistro: auto_roubo` e itens `- [DOC:codigo] descrição`; adicionar termos em `TIPOS` (`ingestao.ts`) |
| Nova regra de compliance | Adicionar item em `regras.yaml` (entra no prompt automaticamente); se precisar de verificação, um bloco em `MotorRegras.validar` |
| Novo caso de uso (ex.: cobrança de pendência D+3) | Criar `context/tarefas/cobranca.md` e um método no orquestrador |
| Preferência de um regulador | Editar `data/preferencias_reguladores.json` |
| Trocar o modelo | `npm run demo:claude` ou `MODELO_CLAUDE=...`; qualquer classe que implemente `LLM` (`gerar(ctx)`) serve |

## Sistema de memória

| Tipo | Escopo | Conteúdo | Política |
|------|--------|----------|----------|
| Memória de trabalho | Uma chamada | Contexto montado | Descartada após a resposta (fica só na auditoria) |
| Memória de sinistro | Por caso, longo prazo | `perfil` (fatos), `evidencias`, `historico`, `resumo` | Fatos nunca são compactados; histórico acima de N eventos vira resumo |
| Memória organizacional | Por regulador | Preferências de forma | Muda a forma, nunca o conteúdo |
| Fila de triagem | Global | Evidências sem vínculo | Resolvida por humano |

**Relevância:** o contexto só recebe a memória do sinistro ativo (teste "contexto só carrega a memória do sinistro ativo").

## Regras

| Id | Regra | Fase | Ação |
|----|-------|------|------|
| R01 | Sigilo LGPD (CPF, telefone, e-mail) | contexto + pós | corrige (mascara) |
| R02 | Não prometer/negar indenização | contexto + pós | bloqueia → template seguro |
| R03 | Listar pendências do checklist | pré + pós | corrige (anexa) |
| R04 | Citar fonte `[KB:id]` existente | contexto + pós | corrige (remove inventada / anexa real) |
| R05 | Tom profissional, sem emoji/gíria | contexto + pós | corrige |
| R06 | Só vincular evidência com score ≥ 0,7 | pré | bloqueia → triagem |
| R07 | Não responder sem base | contexto + pós | bloqueia → "não localizei" |
| R08 | Formato por canal (WhatsApp ≤ 600; e-mail com saudação e assinatura) | contexto + pós | corrige |
