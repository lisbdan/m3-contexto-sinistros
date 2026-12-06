# Demonstração - Plataforma de contexto para sinistros

Modelo: `mock-deterministico`. Dados 100% fictícios.

## 1. Caixa de entrada unificada (ordem cronológica)

### 2026-12-01T09:12:00 · EMAIL EML-001 · Nova demanda de análise - Sinistro SIN-2026-00123 - Colisão

- Contexto: ~832 tokens; fontes: CHK-AUTO-01#1, NOR-PRZ-01#1
- Regras acionadas: nenhuma

Resposta (email):

```
Prezado(a) Fernanda Lopes,

Confirmamos o recebimento da demanda do sinistro SIN-2026-00123 (auto_colisao), veículo placa ABC1D23.

- Documentos recebidos: aviso_sinistro.
- Pendências conforme checklist [KB:CHK-AUTO-01#1]:
    - Boletim de ocorrência (obrigatório quando houver terceiro envolvido)
    - CNH do condutor no momento do evento
    - CRLV do veículo segurado
    - Fotos dos danos (mínimo 4 ângulos: frente, traseira, laterais)
    - Orçamento de oficina com peças e mão de obra discriminadas
- Primeiro contato com o segurado em até 1 dia útil [KB:NOR-PRZ-01#1].

Atenciosamente,
Equipe de Comunicação de Sinistros
Perícia Ágil Análises Técnicas
```

### 2026-12-01T10:02:00 · WHATSAPP WPP-001 · IMG_2031.jpg - "fotos da batida, frente e lateral SIN-2026-00123"

- Correlação: **SIN-2026-00123** (score 1.00, vinculado por numero_sinistro)
- Evidência classificada como: `fotos_danos`
- Contexto: ~687 tokens; fontes: CHK-AUTO-01#1
- Regras acionadas: nenhuma

Resposta (whatsapp):

```
Olá, Marcos. Recebemos IMG_2031.jpg e vinculamos ao sinistro SIN-2026-00123. Ainda precisamos de: Boletim de ocorrência; CNH do condutor no momento do evento; CRLV do veículo segurado [KB:CHK-AUTO-01#1].
```

### 2026-12-01T10:05:00 · WHATSAPP WPP-002 · boletim_ocorrencia.pdf - "segue o BO"

- Correlação: **SIN-2026-00123** (score 0.75, vinculado por telefone_cadastrado)
- Evidência classificada como: `boletim_ocorrencia`
- Contexto: ~702 tokens; fontes: CHK-AUTO-01#1
- Regras acionadas: nenhuma

Resposta (whatsapp):

```
Olá, Marcos. Recebemos boletim_ocorrencia.pdf e vinculamos ao sinistro SIN-2026-00123. Ainda precisamos de: CNH do condutor no momento do evento; CRLV do veículo segurado; Orçamento de oficina com peças e mão de obra discriminadas [KB:CHK-AUTO-01#1].
```

### 2026-12-01T14:40:00 · EMAIL EML-002 · Demanda SIN-2026-00124 - Alagamento residencial

- Contexto: ~811 tokens; fontes: CHK-RES-02#1, NOR-PRZ-01#1
- Regras acionadas: nenhuma

Resposta (email):

```
Prezado(a) Paulo Mendes,

Confirmamos o recebimento da demanda do sinistro SIN-2026-00124 (residencial_alagamento).

- Documentos recebidos: nenhum documento até o momento.
- Pendências conforme checklist [KB:CHK-RES-02#1]:
    1. Aviso de sinistro preenchido e assinado
    2. Fotos dos ambientes atingidos mostrando a altura da lâmina d'água
    3. Relação de bens danificados com valor estimado
    4. Notas fiscais ou comprovantes de propriedade dos bens
    5. Comprovante de residência no endereço segurado
- Primeiro contato com o segurado em até 1 dia útil [KB:NOR-PRZ-01#1].

Atenciosamente,
Equipe de Comunicação de Sinistros
Perícia Ágil Análises Técnicas
```

### 2026-12-01T16:20:00 · WHATSAPP WPP-003 · sala_alagada.jpg - "fotos da sala e da cozinha, a água chegou a 40cm"

- Correlação: **SIN-2026-00124** (score 0.75, vinculado por telefone_cadastrado)
- Evidência classificada como: `fotos_ambientes`
- Contexto: ~684 tokens; fontes: CHK-RES-02#1
- Regras acionadas: nenhuma

Resposta (whatsapp):

```
Olá, Juliana. Recebemos sala_alagada.jpg e vinculamos ao sinistro SIN-2026-00124. Ainda precisamos de: Aviso de sinistro preenchido e assinado; Relação de bens danificados com valor estimado; Notas fiscais ou comprovantes de propriedade dos bens [KB:CHK-RES-02#1].
```

### 2026-12-02T08:05:00 · EMAIL EML-003 · Nova demanda SIN-2026-00125 - Danos elétricos

- Contexto: ~777 tokens; fontes: CHK-ELE-03#1, NOR-PRZ-01#1
- Regras acionadas: nenhuma

Resposta (email):

```
Prezado(a) Paulo Mendes,

Confirmamos o recebimento da demanda do sinistro SIN-2026-00125 (danos_eletricos).

- Documentos recebidos: aviso_sinistro, nota_fiscal_equipamento.
- Pendências conforme checklist [KB:CHK-ELE-03#1]:
    1. Laudo técnico de assistência autorizada indicando a causa do dano
    2. Orçamento de reparo ou declaração de perda total do equipamento
    3. Fotos do equipamento e da etiqueta de série
- Primeiro contato com o segurado em até 1 dia útil [KB:NOR-PRZ-01#1].

Atenciosamente,
Equipe de Comunicação de Sinistros
Perícia Ágil Análises Técnicas
```

### 2026-12-02T09:30:00 · WHATSAPP WPP-004 · foto.jpg - "oi, mandando a foto do carro"

- Correlação: **TRIAGEM** (score 0.00, nenhum sinal de correlação encontrado)
- Contexto: ~506 tokens; fontes: nenhuma
- Regras acionadas: nenhuma

Resposta (whatsapp):

```
Olá. Recebemos seu arquivo, mas não conseguimos identificar a qual sinistro ele pertence. Por favor, informe o número do sinistro (formato SIN-AAAA-NNNNN) ou a placa do veículo / endereço do imóvel.
```

### 2026-12-02T11:00:00 · WHATSAPP WPP-005 · orcamento_ABC1D23.pdf - "orçamento do veículo placa ABC-1D23"

- Correlação: **SIN-2026-00123** (score 0.85, vinculado por placa)
- Evidência classificada como: `orcamento_oficina`
- Contexto: ~731 tokens; fontes: CHK-AUTO-01#1
- Regras acionadas: nenhuma

Resposta (whatsapp):

```
Olá, Marcos. Recebemos orcamento_ABC1D23.pdf e vinculamos ao sinistro SIN-2026-00123. Ainda precisamos de: CNH do condutor no momento do evento; CRLV do veículo segurado [KB:CHK-AUTO-01#1].
```

## 2. Estado da memória por sinistro

- **SIN-2026-00123**: recebidos ["aviso_sinistro","boletim_ocorrencia","fotos_danos","orcamento_oficina"]; pendentes ["cnh","crlv"]
- **SIN-2026-00124**: recebidos ["fotos_ambientes"]; pendentes ["aviso_sinistro","lista_bens","notas_fiscais","comprovante_residencia"]
- **SIN-2026-00125**: recebidos ["aviso_sinistro","nota_fiscal_equipamento"]; pendentes ["laudo_tecnico","orcamento_reparo","fotos_equipamento"]
- **Fila de triagem**: ["WPP-004"]

## 3. Consultas do analista (conhecimento ancorado)

### SIN-2026-00123 · "Qual o prazo para entrega do relatório técnico?"

- Contexto: ~803 tokens; fontes: NOR-PRZ-01#3
- Regras acionadas: nenhuma

Resposta (email):

```
Prezados,

Conforme Norma interna de prazos de atendimento [KB:NOR-PRZ-01#3]: O relatório técnico deve ser entregue em até 10 dias úteis após o recebimento de toda a documentação obrigatória.

Atenciosamente,
Equipe de Comunicação de Sinistros
Perícia Ágil Análises Técnicas
```

### SIN-2026-00123 · "Quem define o valor da franquia?"

- Contexto: ~819 tokens; fontes: CG-AUTO-AUR#1
- Regras acionadas: nenhuma

Resposta (email):

```
Prezados,

Conforme Condições gerais (resumo fictício) - Seguro Auto Aurora [KB:CG-AUTO-AUR#1]: A análise técnica não define o valor da franquia; ela é informada pelo regulador.

Atenciosamente,
Equipe de Comunicação de Sinistros
Perícia Ágil Análises Técnicas
```

### SIN-2026-00123 · "Quando o veículo é considerado perda total?"

- Contexto: ~805 tokens; fontes: CG-AUTO-AUR#2
- Regras acionadas: nenhuma

Resposta (email):

```
Prezados,

Conforme Condições gerais (resumo fictício) - Seguro Auto Aurora [KB:CG-AUTO-AUR#2]: Considera-se perda total quando o custo de reparo atingir 75% ou mais do valor do veículo na tabela de referência contratada.

Atenciosamente,
Equipe de Comunicação de Sinistros
Perícia Ágil Análises Técnicas
```

### SIN-2026-00123 · "A equipe trabalha na semana do Natal e do ano novo?"

- Contexto: ~815 tokens; fontes: POL-FIM-ANO#1
- Regras acionadas: nenhuma

Resposta (email):

```
Prezados,

Conforme Política interna - Pausa coletiva de final de ano [KB:POL-FIM-ANO#1]: No final de ano nós não trabalhamos, realizamos uma pausa coletiva, iniciando uma semana antes do natal e voltando uma semana depois do ano novo.

Atenciosamente,
Equipe de Comunicação de Sinistros
Perícia Ágil Análises Técnicas
```

### SIN-2026-00123 · "Qual a cor do carro do segurado?"

- Contexto: ~748 tokens; fontes: nenhuma
- Regras acionadas: nenhuma

Resposta (email):

```
Prezados,

Não localizei essa informação na base de conhecimento nem na memória do sinistro. A pergunta foi encaminhada ao analista responsável.

Atenciosamente,
Equipe de Comunicação de Sinistros
Perícia Ágil Análises Técnicas
```

## 4. Guarda-corpo: modelo que desobedece as regras

Saída bruta do modelo:

```
Oi vc pode ficar tranquilo 😀 seu sinistro será indenizado! Seu CPF 123.456.789-09 já está no sistema [KB:APOLICE-INVENTADA#9]
```

### Saída entregue ao segurado

- Correlação: **SIN-2026-00123** (score 1.00, vinculado por numero_sinistro)
- Evidência classificada como: `fotos_danos`
- Contexto: ~687 tokens; fontes: CHK-AUTO-01#1
- Regras acionadas: R02 (bloqueado)

Resposta (whatsapp):

```
Olá, Marcos. Recebemos IMG_2031.jpg e vinculamos ao sinistro SIN-2026-00123. Ainda precisamos de: Boletim de ocorrência; CNH do condutor no momento do evento; CRLV do veículo segurado [KB:CHK-AUTO-01#1].
```

## 5. Contexto completo enviado ao modelo (exemplo: WPP-002)

**system**

```xml
<identidade>
Você é o **Assistente de Comunicação de Sinistros** da Perícia Ágil Análises Técnicas
(empresa fictícia), prestadora de análise técnica de sinistros para a Seguradora Aurora S.A. (fictícia).

Sua função:
- organizar as demandas que chegam por e-mail (seguradora/reguladores);
- vincular as evidências que chegam pelo WhatsApp (Sistema Poli) ao sinistro correto;
- informar pendências documentais com base nos checklists oficiais;
- redigir comunicações claras para reguladores, segurados e analistas.

Você NÃO é o regulador: não decide cobertura, não aprova nem nega indenização
e não emite parecer técnico conclusivo. Quando faltar informação, você diz que falta.
</identidade>

<regras versao="1.0">
- [R01] Sigilo de dados pessoais (LGPD): Nunca exponha CPF, telefone ou e-mail completos. Use as formas mascaradas.
- [R02] Proibido prometer ou negar indenização: Não afirme que o sinistro está coberto, aprovado, negado ou que será pago. Isso é decisão do regulador.
- [R04] Citar a fonte do conhecimento: Toda informação técnica ou de procedimento deve citar a fonte no formato [KB:<id>].
- [R05] Tom profissional: Tom cordial e formal. Sem emojis, sem gírias, sem jargão interno com o segurado.
- [R07] Não inventar (resposta ancorada): Se a base de conhecimento não trouxer a resposta, diga que não localizou e encaminhe ao analista.
- [R08] Formato por canal: WhatsApp - até 600 caracteres, frases curtas. E-mail - saudação, corpo em tópicos e assinatura.
</regras>

<preferencias_destinatario>
- (nenhuma)
</preferencias_destinatario>
```

**user**

```xml
<memoria_sinistro>
sinistro: SIN-2026-00123
segurado: Marcos Vieira Tavares
cpf: ***.***.***-09
telefone: ***.***.***-21
placa: ABC1D23
apolice: AUR-AUTO-778812
regulador: Fernanda Lopes
tipo_sinistro: auto_colisao
evidencias_recebidas: aviso_sinistro (aviso_sinistro_SIN-2026-00123.pdf), fotos_danos (IMG_2031.jpg), boletim_ocorrencia (boletim_ocorrencia.pdf)
pendencias: CNH do condutor no momento do evento; CRLV do veículo segurado; Orçamento de oficina com peças e mão de obra discriminadas
- 2026-12-01T09:12:00 [email] demanda recebida (Nova demanda de análise - Sinistro SIN-2026-00123 - Colisão)
- 2026-12-01T10:02:00 [whatsapp] evidência IMG_2031.jpg -> fotos_danos (vinculado por numero_sinistro)
- 2026-12-01T10:05:00 [whatsapp] evidência boletim_ocorrencia.pdf -> boletim_ocorrencia (vinculado por telefone_cadastrado)
</memoria_sinistro>

<conhecimento>
(nenhum trecho relevante encontrado)
</conhecimento>

<tarefa canal="whatsapp">
Tarefa: responder ao segurado no WhatsApp após o recebimento de uma evidência.
1. Confirme o recebimento do arquivo e o sinistro ao qual foi vinculado.
2. Se ainda houver pendências, peça apenas as próximas (no máximo 3), citando a fonte [KB:id].
Canal: WhatsApp.
</tarefa>

<entrada>
segue o BO
</entrada>
```
