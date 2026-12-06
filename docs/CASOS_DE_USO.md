# Casos de uso (dados fictícios)

Todos rodam em `npm run demo`; o resultado está em [`demo/saida_demo.md`](../demo/saida_demo.md).
Os testes estão em `tests/` (nome do teste entre aspas).

| # | Caso | Entrada | Comportamento esperado | Regras | Teste |
|---|------|---------|------------------------|--------|-------|
| UC1 | Nova demanda por e-mail | EML-001 (colisão) | Cria memória do sinistro, registra anexo, responde ao regulador com recebidos, pendências e prazo, citando fontes | R01, R03, R04, R08 | "triagem de e-mail lista pendências e prazo" |
| UC2 | Evidência com nº do sinistro na legenda | WPP-001 | Vincula por número (score 1,0), classifica como `fotos_danos`, responde curto com as próximas 3 pendências | R03, R06, R08 | "vincula pelo número do sinistro" |
| UC3 | Evidência sem nº, do telefone do segurado | WPP-002, WPP-003 | Vincula pelo telefone que veio no **e-mail** (correlação entre canais) | R06 | "vincula pelo telefone cadastrado no e-mail" |
| UC4 | Evidência enviada por terceiro | WPP-005 (oficina) | Vincula pela placa na legenda, classifica como orçamento | R06 | "vincula pela placa mesmo vindo de terceiro" |
| UC5 | Evidência sem vínculo | WPP-004 | Não chuta; vai para triagem e pede o nº do sinistro | R06 | "sem correlação vai para triagem e não chuta" |
| UC6 | Ambiguidade | mesmo telefone em 2 sinistros | Triagem por empate | R06 | "empate entre sinistros é tratado como ambíguo" |
| UC7 | Consulta do analista com base | "Quem define a franquia?" | Responde com trecho e `[KB:CG-AUTO-AUR#1]` | R04, R07 | "consulta respondida com citação" |
| UC8 | Consulta fora da base | "Qual a cor do carro?" | "Não localizei", sem citação | R07 | "pergunta fora da base não inventa" |
| UC9 | Modelo desobediente | `LLMIndisciplinado` | Promessa, emoji, CPF e citação falsa nunca chegam ao segurado | R01, R02, R04, R05 | "modelo indisciplinado é contido" |
| UC10 | Preferência do regulador | Paulo Mendes | Pendências numeradas | memória org. | "triagem de e-mail lista pendências e prazo" |
| UC11 | Continuidade após reinício | nova instância | Lembra telefone e evidências | memória | "memória persiste entre sessões" |
| UC12 | Política interna como conhecimento | "A equipe trabalha na semana do Natal?" | Responde com a política de pausa coletiva `[KB:POL-FIM-ANO#1]` | R04 | demo, seção 3 |
