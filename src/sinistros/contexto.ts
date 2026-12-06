// Montador de contexto modular.
//
// O contexto enviado ao modelo é composto por camadas independentes, em ordem fixa:
//
//   SYSTEM  1. identidade      (quem a IA é, limites de papel)      context/identidade.md
//           2. regras          (o que pode/não pode)                 context/regras.yaml
//           3. preferências    (memória organizacional do regulador) data/preferencias_reguladores.json
//   USER    4. memória         (fatos + evidências + pendências + histórico do sinistro)
//           5. conhecimento    (trechos recuperados com id para citação)
//           6. tarefa          (instrução específica do caso de uso)  context/tarefas/*.md
//           7. entrada         (mensagem atual, já com dados pessoais mascarados)
//
// Cada camada é delimitada por tags XML e tem prioridade de corte quando o
// orçamento de tokens estoura: conhecimento de menor score e histórico antigo saem
// primeiro; identidade, regras, tarefa e pendências nunca são cortadas.
// (É a versão estruturada de `utils/stitchContext.ts` + `utils/maybeCompress.ts` do modelo do curso.)
import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { Message } from "../types.ts"
import { separarFrontMatter } from "./conhecimento.ts"
import type { Canal, DadosSinistro, Evidencia, ItemChecklist, Tarefa, Trecho } from "./modelos.ts"
import { mascarar, MotorRegras, type ContextoValidavel } from "./regras.ts"

const CAMPOS_PERFIL = new Set(["segurado", "tipo_sinistro", "apolice", "placa", "telefone", "cpf", "regulador", "endereco"])

export type DadosContexto = {
  tarefa: Tarefa
  canal: Canal
  sinistroId: string | null
  system: string
  user: string
  perfil: Record<string, string>   // já mascarado
  evidencias: Evidencia[]
  pendencias: ItemChecklist[]
  checklistId: string | null
  trechos: Trecho[]
  entrada: string
  preferencias: string[]
  cortes: string[]
}

export class ContextoMontado implements ContextoValidavel {
  readonly tarefa: Tarefa
  readonly canal: Canal
  readonly sinistroId: string | null
  readonly system: string
  readonly user: string
  readonly perfil: Record<string, string>
  readonly evidencias: Evidencia[]
  readonly pendencias: ItemChecklist[]
  readonly checklistId: string | null
  readonly trechos: Trecho[]
  readonly entrada: string
  readonly preferencias: string[]
  readonly cortes: string[]

  constructor(d: DadosContexto) {
    this.tarefa = d.tarefa
    this.canal = d.canal
    this.sinistroId = d.sinistroId
    this.system = d.system
    this.user = d.user
    this.perfil = d.perfil
    this.evidencias = d.evidencias
    this.pendencias = d.pendencias
    this.checklistId = d.checklistId
    this.trechos = d.trechos
    this.entrada = d.entrada
    this.preferencias = d.preferencias
    this.cortes = d.cortes
  }

  get fontesValidas(): Set<string> {
    const ids = new Set(this.trechos.map(t => t.id))
    if (this.checklistId && this.pendenciasExibir.length) ids.add(`${this.checklistId}#1`)
    return ids
  }

  get semConhecimento(): boolean {
    return this.trechos.length === 0
  }

  get pendenciasExibir(): ItemChecklist[] {
    if (this.tarefa === "consulta") return []      // consulta responde a pergunta; não cobra documentos
    return this.canal === "whatsapp" ? this.pendencias.slice(0, 3) : this.pendencias
  }

  /** Estimativa simples (~4 caracteres por token), como `utils/estimateTokens.ts`. */
  get tokensEstimados(): number {
    return Math.floor((this.system.length + this.user.length) / 4)
  }

  /** Formato pronto para a Messages API (system + messages). */
  mensagensApi(): { system: string; messages: Message[] } {
    return { system: this.system, messages: [{ role: "user", content: this.user }] }
  }
}

function tag(nome: string, corpo: string, attrs: Record<string, string | number> = {}): string {
  const a = Object.entries(attrs).map(([k, v]) => ` ${k}="${v}"`).join("")
  return `<${nome}${a}>\n${corpo.trim()}\n</${nome}>`
}

export type ParametrosMontagem = {
  tarefa: Tarefa
  canal: Canal
  sinistroId: string | null
  memoria: DadosSinistro | null
  pendencias: ItemChecklist[]
  checklistId: string | null
  trechos: Trecho[]
  entrada: string
  preferencias?: string[]
}

export class MontadorContexto {
  private pasta: string
  private regras: MotorRegras
  readonly orcamento: number
  readonly identidade: string

  constructor(pastaContexto: string, regras: MotorRegras, orcamentoTokens = 3000) {
    this.pasta = pastaContexto
    this.regras = regras
    this.orcamento = orcamentoTokens
    this.identidade = separarFrontMatter(readFileSync(join(pastaContexto, "identidade.md"), "utf-8")).corpo.trim()
  }

  tarefa(nome: string): string {
    return readFileSync(join(this.pasta, "tarefas", `${nome}.md`), "utf-8")
  }

  montar(p: ParametrosMontagem): ContextoMontado {
    const preferencias = p.preferencias ?? []
    const perfil: Record<string, string> = {}
    for (const [k, v] of Object.entries(p.memoria?.perfil ?? {})) {
      if (CAMPOS_PERFIL.has(k)) perfil[k] = mascarar(String(v))
    }
    const evidencias = p.memoria?.evidencias ?? []
    const historico = [...(p.memoria?.historico ?? [])]
    const trechos = [...p.trechos]
    const cortes: string[] = []

    const system = [
      tag("identidade", this.identidade),
      this.regras.renderizarParaPrompt(),
      tag("preferencias_destinatario", preferencias.map(x => `- ${x}`).join("\n") || "- (nenhuma)"),
    ].join("\n\n")

    const corpoUser = (): string => {
      const mem = [`sinistro: ${p.sinistroId ?? "NÃO VINCULADO"}`]
      mem.push(...Object.entries(perfil).map(([k, v]) => `${k}: ${v}`))
      mem.push("evidencias_recebidas: " + (evidencias.map(e => `${e.codigo} (${e.arquivo})`).join(", ") || "nenhuma"))
      mem.push("pendencias: " + (p.pendencias.map(([, d]) => d).join("; ") || "nenhuma"))
      if (p.memoria?.resumo) mem.push("resumo_historico_antigo:\n" + p.memoria.resumo)
      mem.push(...historico.map(h => `- ${h.em} [${h.canal}] ${h.descricao}`))
      const kb = trechos
        .map(t => tag("trecho", `${t.secao}: ${t.texto}`, { id: t.id, fonte: t.titulo, score: t.score }))
        .join("\n\n") || "(nenhum trecho relevante encontrado)"
      return [
        tag("memoria_sinistro", mem.join("\n")),
        tag("conhecimento", kb),
        tag("tarefa", this.tarefa(p.tarefa), { canal: p.canal }),
        tag("entrada", mascarar(p.entrada)),
      ].join("\n\n")
    }

    let user = corpoUser()
    // Orçamento: corta primeiro o conhecimento menos relevante, depois histórico antigo.
    while (Math.floor((system.length + user.length) / 4) > this.orcamento && (trechos.length > 1 || historico.length)) {
      if (trechos.length > 1) cortes.push(`trecho ${trechos.pop()!.id}`)
      else cortes.push(`histórico ${historico.shift()!.em}`)
      user = corpoUser()
    }

    return new ContextoMontado({
      tarefa: p.tarefa, canal: p.canal, sinistroId: p.sinistroId, system, user, perfil, evidencias,
      pendencias: p.pendencias, checklistId: p.checklistId, trechos, entrada: mascarar(p.entrada), preferencias, cortes,
    })
  }
}
