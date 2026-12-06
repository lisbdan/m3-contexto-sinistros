// Demonstração funcional: processa a caixa de entrada fictícia (e-mail + WhatsApp/Poli)
// em ordem cronológica, faz consultas e mostra o guarda-corpo contra um modelo indisciplinado.
//
// Uso:
//   npm run demo                       # modelo simulado (sem chave de API)
//   npm run demo:claude                # usa a API da Anthropic (ANTHROPIC_API_KEY ou `ant auth login`)
//   node src/demo.ts --saida demo/saida_demo.md
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import type { EmailBruto, WhatsappPoliBruto } from "./sinistros/ingestao.ts"
import { ClaudeLLM, LLMIndisciplinado, MockLLM } from "./sinistros/llm.ts"
import { Plataforma, RAIZ, type Resultado } from "./sinistros/orquestrador.ts"

const args = process.argv.slice(2)
const usarClaude = args.includes("--claude")
const iSaida = args.indexOf("--saida")
const saida = iSaida >= 0 ? args[iSaida + 1] : join(RAIZ, "demo", "saida_demo.md")

function bloco(titulo: string, r: Resultado): string {
  const linhas = [`### ${titulo}`, ""]
  const c = r.meta.correlacao
  if (c) linhas.push(`- Correlação: **${c.sinistroId ?? "TRIAGEM"}** (score ${c.score.toFixed(2)}, ${c.motivo})`)
  if (r.meta.classificacao?.length) linhas.push(`- Evidência classificada como: \`${r.meta.classificacao.join(", ")}\``)
  if (r.contexto) {
    linhas.push(`- Contexto: ~${r.contexto.tokensEstimados} tokens; fontes: ` +
      ([...r.contexto.fontesValidas].sort().join(", ") || "nenhuma"))
  }
  linhas.push(`- Regras acionadas: ${r.violacoes.map(v => `${v.regra} (${v.acao})`).join(", ") || "nenhuma"}`)
  if (r.meta.erroModelo) linhas.push(`- Erro do modelo (usado o template seguro): ${r.meta.erroModelo}`)
  linhas.push("", `Resposta (${r.canal}):`, "", "```", r.texto, "```", "")
  return linhas.join("\n")
}

const pastaMem = join(RAIZ, "demo", "memoria")
rmSync(pastaMem, { recursive: true, force: true })
const llm = usarClaude ? new ClaudeLLM() : new MockLLM()
const p = new Plataforma(pastaMem, { llm })

const emails = JSON.parse(readFileSync(join(RAIZ, "data", "emails.json"), "utf-8")) as EmailBruto[]
const wpps = JSON.parse(readFileSync(join(RAIZ, "data", "whatsapp_poli.json"), "utf-8")) as WhatsappPoliBruto[]
type ItemFila = { em: string; canal: "email"; raw: EmailBruto } | { em: string; canal: "whatsapp"; raw: WhatsappPoliBruto }
const fila: ItemFila[] = [
  ...emails.map((raw): ItemFila => ({ em: raw.recebido_em, canal: "email", raw })),
  ...wpps.map((raw): ItemFila => ({ em: raw.recebido_em, canal: "whatsapp", raw })),
].sort((a, b) => a.em.localeCompare(b.em))

const out = ["# Demonstração - Plataforma de contexto para sinistros", "",
  `Modelo: \`${llm.nome}\`. Dados 100% fictícios.`, "", "## 1. Caixa de entrada unificada (ordem cronológica)", ""]
for (const item of fila) {
  if (item.canal === "email") {
    const r = await p.processarEmail(item.raw)
    out.push(bloco(`${item.em} · EMAIL ${item.raw.id} · ${item.raw.assunto}`, r))
  } else {
    const r = await p.processarWhatsapp(item.raw)
    const m = item.raw.mensagem
    out.push(bloco(`${item.em} · WHATSAPP ${item.raw.id} · ${m.arquivo} - "${m.legenda ?? ""}"`, r))
  }
}

out.push("## 2. Estado da memória por sinistro", "")
for (const sid of Object.keys(p.memoria.perfis())) {
  const [, pend] = p.pendencias(sid)
  const recebidos = [...p.memoria.codigosRecebidos(sid)].sort()
  out.push(`- **${sid}**: recebidos ${JSON.stringify(recebidos)}; pendentes ${JSON.stringify(pend.map(([c]) => c))}`)
}
out.push(`- **Fila de triagem**: ${JSON.stringify(p.memoria.filaTriagem().map(i => i.evento))}`, "")

out.push("## 3. Consultas do analista (conhecimento ancorado)", "")
for (const pergunta of [
  "Qual o prazo para entrega do relatório técnico?",
  "Quem define o valor da franquia?",
  "Quando o veículo é considerado perda total?",
  "A equipe trabalha na semana do Natal e do ano novo?",
  "Qual a cor do carro do segurado?",
]) {
  out.push(bloco(`SIN-2026-00123 · "${pergunta}"`, await p.consultar("SIN-2026-00123", pergunta)))
}

out.push("## 4. Guarda-corpo: modelo que desobedece as regras", "")
const pastaIndisc = join(RAIZ, "demo", "memoria_indisciplinado")
rmSync(pastaIndisc, { recursive: true, force: true })
const p2 = new Plataforma(pastaIndisc, { llm: new LLMIndisciplinado() })
await p2.processarEmail(emails[0])
const r2 = await p2.processarWhatsapp(wpps[0])
out.push("Saída bruta do modelo:", "", "```", r2.meta.bruto ?? "", "```", "", bloco("Saída entregue ao segurado", r2))

out.push("## 5. Contexto completo enviado ao modelo (exemplo: WPP-002)", "")
const pastaEx = join(RAIZ, "demo", "memoria_exemplo")
rmSync(pastaEx, { recursive: true, force: true })
const p3 = new Plataforma(pastaEx)
await p3.processarEmail(emails[0])
await p3.processarWhatsapp(wpps[0])
const ctx = (await p3.processarWhatsapp(wpps[1])).contexto!
rmSync(pastaEx, { recursive: true, force: true })
out.push("**system**", "", "```xml", ctx.system, "```", "", "**user**", "", "```xml", ctx.user, "```", "")

mkdirSync(dirname(saida), { recursive: true })
writeFileSync(saida, out.join("\n"), "utf-8")
console.log(out.join("\n"))
console.log(`\n>> Relatório salvo em ${saida}`)
