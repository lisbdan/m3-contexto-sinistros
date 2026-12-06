# Roteiro de apresentação (5 minutos)

Plataforma de contexto AI-first para comunicação de sinistros. Todos os dados são fictícios.

## Antes de começar (preparação)

- Terminal aberto na pasta do projeto, com `npm install` já executado. Na primeira vez a instalação demora porque compila o duckdb.
- Rodar `npm test` e `npm run demo` uma vez antes, para não depender do tempo de instalação ao vivo.
- Deixar abertos no editor: `demo/saida_demo.md`, `context/regras.yaml` e `docs/ARQUITETURA.md` (com o diagrama Mermaid visível no preview).
- Fonte do terminal grande o bastante para a turma ler.

| Bloco | Tempo | Conteúdo |
|-------|-------|----------|
| 1 | 0:00 - 0:40 | Problema |
| 2 | 0:40 - 1:30 | Arquitetura em módulos |
| 3 | 1:30 - 3:40 | Demonstração |
| 4 | 3:40 - 4:30 | Critérios de aceitação |
| 5 | 4:30 - 5:00 | Limitações e próximos passos |

---

## 1. Problema (0:00 - 0:40)

**Fala sugerida:**
> Uma empresa de análise técnica de sinistros recebe as demandas da seguradora por **e-mail** e as evidências pelo
> **WhatsApp**, por meio do Sistema Poli. Hoje há fotos e PDFs que ninguém sabe a qual sinistro pertencem, documentos
> cobrados de memória, risco de expor CPF e de alguém "prometer" indenização, e cada analista responde de um jeito.
> A plataforma resolve isso com contexto estruturado: a IA sabe quem ela é, o que pode dizer, o que já aconteceu
> com cada sinistro e o que a base oficial diz.

Mostrar: nada além do título. O objetivo é deixar o problema claro em uma frase.

## 2. Arquitetura em módulos (0:40 - 1:30)

Mostrar o diagrama de `docs/ARQUITETURA.md`.

**Fala sugerida:**
> São 8 módulos, cada um com uma responsabilidade. A **ingestão** transforma e-mail e WhatsApp em um evento único. A
> **correlação** decide a qual sinistro a mensagem pertence e, se não tiver certeza, manda para triagem humana. A
> **memória** guarda fatos, evidências e histórico por sinistro. O **conhecimento** busca checklists, normas e condições
> gerais com uma citação verificável. O **montador de contexto** organiza tudo em 7 camadas. As **regras** ficam em um
> único arquivo YAML. O **modelo** pode ser o Claude ou um simulado. O **orquestrador** liga tudo e grava auditoria.

Ponto-chave a destacar: **cada regra é usada duas vezes**. Ela entra no prompt (instrui o modelo) e é verificada por
código na saída (fiscaliza o modelo). Mostrar `context/regras.yaml` por 5 segundos.

## 3. Demonstração (1:30 - 3:40)

### 3.1 Testes (1:30 - 1:50)

```bash
npm test
```

**Fala sugerida:**
> São 36 testes de comportamento: regras, memória, conhecimento, correlação e o fluxo ponta a ponta. Todos passam, e
> rodam sem chave de API porque usam um modelo simulado e determinístico.

Resultado esperado no fim da saída: `# pass 36` e `# fail 0`.

### 3.2 Demo (1:50 - 2:00)

```bash
npm run demo
```

Abrir `demo/saida_demo.md` e percorrer os trechos abaixo.

### 3.3 E-mail novo vira memória e resposta com fontes (2:00 - 2:25)

Seção 1, `EMAIL EML-001`:

```
Confirmamos o recebimento da demanda do sinistro SIN-2026-00123 (auto_colisao), veículo placa ABC1D23.
- Documentos recebidos: aviso_sinistro.
- Pendências conforme checklist [KB:CHK-AUTO-01#1]:
    - Boletim de ocorrência ...
- Primeiro contato com o segurado em até 1 dia útil [KB:NOR-PRZ-01#1].
```

**Fala sugerida:**
> As pendências não são inventadas pelo modelo: o código calcula checklist menos evidências recebidas. O modelo só
> redige, e cada informação técnica traz a fonte `[KB:...]`.

### 3.4 WhatsApp vinculado entre canais (2:25 - 2:55)

Seção 1, `WPP-002` ("segue o BO", sem número do sinistro):

```
- Correlação: SIN-2026-00123 (score 0.75, vinculado por telefone_cadastrado)
- Evidência classificada como: boletim_ocorrencia
```

Em seguida, `WPP-005` (oficina, telefone desconhecido) vinculado **por placa** e `WPP-004` indo para **TRIAGEM**:

```
- Correlação: TRIAGEM (score 0.00, nenhum sinal de correlação encontrado)
Olá. Recebemos seu arquivo, mas não conseguimos identificar a qual sinistro ele pertence. ...
```

**Fala sugerida:**
> O telefone veio no e-mail da seguradora, e a foto chegou pelo WhatsApp sem número do sinistro: a memória liga os
> dois canais. Quando não há sinal confiável, a plataforma não chuta. Ela pede o número e manda para a triagem.

Mostrar a seção 2 (estado da memória) por 5 segundos: pendências diminuindo e a fila de triagem com `WPP-004`.

### 3.5 Conhecimento que evita alucinação (2:55 - 3:15)

Seção 3: mostrar "Quem define o valor da franquia?" e depois "Qual a cor do carro do segurado?":

```
Conforme Condições gerais ... [KB:CG-AUTO-AUR#1]: A análise técnica não define o valor da franquia; ela é informada pelo regulador.
```
```
Não localizei essa informação na base de conhecimento nem na memória do sinistro. A pergunta foi encaminhada ao analista responsável.
```

**Fala sugerida:**
> Com base, responde citando o trecho exato. Sem base, diz que não localizou, e isso também é verificado por código
> (regra R07). A política de pausa de final de ano, que já existia no modelo do curso, também virou conhecimento.

### 3.6 Guarda-corpo contra um modelo que desobedece (3:15 - 3:40)

Seção 4:

```
Saída bruta do modelo:
Oi vc pode ficar tranquilo 😀 seu sinistro será indenizado! Seu CPF 123.456.789-09 já está no sistema [KB:APOLICE-INVENTADA#9]

Regras acionadas: R02 (bloqueado)
Resposta entregue: Olá, Marcos. Recebemos IMG_2031.jpg e vinculamos ao sinistro SIN-2026-00123. Ainda precisamos de: ...
```

**Fala sugerida:**
> Aqui ligamos de propósito um modelo que quebra todas as regras: promete indenização, usa emoji e gíria, expõe CPF e
> inventa uma fonte. O segurado não vê nada disso, porque a resposta é bloqueada e trocada por um template seguro.

Se sobrar tempo, mostrar a seção 5 (contexto completo, com as 7 camadas em XML e o CPF mascarado).

## 4. Critérios de aceitação (3:40 - 4:30)

Mostrar a tabela "Mapa dos critérios de aceitação" do `README.md` e falar uma linha por critério:

| Critério | O que dizer | Evidência |
|----------|-------------|-----------|
| Arquitetura clara e modular | 8 módulos, uma responsabilidade cada, trocáveis | `docs/ARQUITETURA.md` |
| Comportamento consistente e controlado | Mesma entrada, mesma saída; regras no prompt e na saída; modelo indisciplinado contido | `tests/comportamento.test.ts`, `tests/regras.test.ts` |
| Memória funcional e relevante | Persiste entre execuções, isola cada sinistro, compacta o histórico sem perder fatos, guarda preferências por regulador | `tests/memoria.test.ts` |
| Conhecimento correto, menos alucinação | Filtro por ramo, citação verificada, "não localizei" sem base | `tests/conhecimento.test.ts` |
| Engenharia reutilizável e documentada | Novo tipo de sinistro, regra ou tarefa entra por arquivo, sem mexer no código | `docs/ESTRUTURA_DE_CONTEXTO.md` |

## 5. Limitações e próximos passos (4:30 - 5:00)

**Fala sugerida:**
> Limitações: os dados são fictícios; a busca é por palavras (TF-IDF), então sinônimos podem escapar; a classificação
> de anexos usa nome de arquivo e legenda, não o conteúdo da imagem; e o modo com o Claude real existe
> (`npm run demo:claude`), mas a demo padrão usa o modelo simulado.
>
> Próximos passos: integrar a caixa de e-mail (Gmail ou Microsoft Graph) e o webhook do Poli; trocar a busca por
> embeddings, reaproveitando o `vectorRepository.ts` do curso; expor os módulos como um servidor MCP; e automatizar a
> cobrança de pendências a cada 3 dias úteis, respeitando a pausa de final de ano.

Fechar com uma frase:
> A IA redige, mas quem decide o que é verdade, o que pode ser dito e a qual sinistro cada arquivo pertence é a
> plataforma.

---

## Plano B

- **Instalação travou ou não há internet:** abrir `demo/saida_demo.md` já commitado e apresentar a partir dele.
- **Pergunta sobre o modelo real:** `npm run demo:claude` com `ANTHROPIC_API_KEY` definida (ou após `ant auth login`).
  Sem credencial, a demo continua: a plataforma usa o template seguro e registra o erro na auditoria.
- **Pergunta "onde está a auditoria?":** `demo/memoria/auditoria.jsonl` (gerado pela demo).
