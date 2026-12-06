// Camada de regras.
//
// As regras vivem em `context/regras.yaml` (fonte única) e são usadas de duas formas:
// 1. renderizadas no prompt de sistema (o modelo é instruído);
// 2. verificadas de forma determinística na saída (o modelo é fiscalizado).
//
// Assim o comportamento não depende só da "boa vontade" do modelo.
// (Generaliza `utils/validateInput.ts` e `utils/validateOutput.ts` do modelo do curso.)
import { readFileSync } from "node:fs"
import { parse as parseYaml } from "yaml"
import { semAcento } from "./ingestao.ts"
import type { ItemChecklist, Violacao } from "./modelos.ts"

const RE_CPF = /\b(\d{3})\.?(\d{3})\.?(\d{3})-?(\d{2})\b/g
const RE_TEL = /(?<![\d-])(?:\+?55\s?)?\(?(\d{2})\)?\s?(9?\d{4})-?(\d{4})(?!\d)/g
const RE_EMAIL = /\b([\w.+-])[\w.+-]*@([\w-]+\.[\w.-]+)\b/g
const RE_EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/gu
const RE_CIT = /\[KB:([\w#-]+)\]/g
const GIRIAS: [RegExp, string][] = [
  [/\bvc\b/gi, "você"], [/\bblz\b/gi, "certo"], [/\bpra\b/gi, "para"], [/\btmj\b/gi, ""], [/\bk{3,}\b/gi, ""],
]
export const ASSINATURA = "Equipe de Comunicação de Sinistros\nPerícia Ágil Análises Técnicas"

/** R01: mascara CPF, telefone e e-mail. */
export function mascarar(texto: string): string {
  texto = texto.replace(RE_CPF, (_m, _a, _b, _c, d) => `***.***.***-${d}`)
  texto = texto.replace(RE_TEL, (m: string, ddd: string, _meio: string, fim: string) => {
    const digitos = m.replace(/\D/g, "")
    return digitos.length >= 10 && digitos.length <= 13 ? `(${ddd}) *****-${fim}` : m
  })
  return texto.replace(RE_EMAIL, (_m, ini, dominio) => `${ini}***@${dominio}`)
}

export type Regra = {
  id: string
  nome: string
  fase: ("pre" | "contexto" | "pos")[]
  acao: "corrigir" | "bloquear"
  instrucao: string
  padroes?: string[]
  limiar_correlacao?: number
  limiar_relevancia?: number
  limite_whatsapp?: number
}

/** O que o validador precisa saber do contexto (o ContextoMontado implementa). */
export interface ContextoValidavel {
  tarefa: string
  canal: string
  semConhecimento: boolean
  pendenciasExibir: ItemChecklist[]
  fontesValidas: Set<string>
}

export type ResultadoValidacao = { texto: string; violacoes: Violacao[]; bloqueado: boolean }

const citacoes = (texto: string) => [...texto.matchAll(RE_CIT)].map(m => m[1])

export class MotorRegras {
  readonly versao: string
  readonly regras = new Map<string, Regra>()

  constructor(arquivo: string) {
    const cfg = parseYaml(readFileSync(arquivo, "utf-8")) as { versao: string; regras: Regra[] }
    this.versao = String(cfg.versao)
    for (const r of cfg.regras) this.regras.set(r.id, r)
  }

  get(rid: string): Regra {
    const r = this.regras.get(rid)
    if (!r) throw new Error(`Regra ${rid} não existe em regras.yaml`)
    return r
  }

  renderizarParaPrompt(): string {
    const linhas = [`<regras versao="${this.versao}">`]
    for (const r of this.regras.values()) {
      if (r.fase.includes("contexto")) linhas.push(`- [${r.id}] ${r.nome}: ${r.instrucao}`)
    }
    linhas.push("</regras>")
    return linhas.join("\n")
  }

  // ------------------------------------------------------------------
  validar(texto: string, ctx: ContextoValidavel): ResultadoValidacao {
    const v: Violacao[] = []
    const norm = semAcento(texto.toLowerCase())

    // ---- regras que bloqueiam ----
    for (const padrao of this.get("R02").padroes ?? []) {
      if (new RegExp(semAcento(padrao)).test(norm)) {
        v.push({ regra: "R02", descricao: `promessa/decisão de indenização ('${padrao}')`, acao: "bloqueado" })
        return { texto, violacoes: v, bloqueado: true }
      }
    }
    if (ctx.tarefa === "consulta" && ctx.semConhecimento && !norm.includes("nao localizei")) {
      v.push({ regra: "R07", descricao: "resposta sem base de conhecimento (possível alucinação)", acao: "bloqueado" })
      return { texto, violacoes: v, bloqueado: true }
    }

    // ---- regras que corrigem ----
    let novo = texto.replace(RE_EMOJI, "")
    for (const [g, sub] of GIRIAS) novo = novo.replace(g, sub)
    novo = novo.replace(/(?<=\S)[ \t]{2,}/g, " ")
    if (novo !== texto) v.push({ regra: "R05", descricao: "emoji/gíria removidos", acao: "corrigido" })
    texto = novo

    const limite = this.get("R08").limite_whatsapp ?? 600
    if (ctx.canal === "whatsapp" && texto.length > limite) {
      const parte = texto.slice(0, limite)
      const i = parte.lastIndexOf(". ")
      texto = (i >= 0 ? parte.slice(0, i) : parte).replace(/\.+$/, "") + "."
      v.push({ regra: "R08", descricao: `mensagem de WhatsApp acima de ${limite} caracteres`, acao: "corrigido" })
    }

    const textoNorm = semAcento(texto.toLowerCase())
    const faltando = ctx.pendenciasExibir.filter(([c, d]) =>
      !texto.includes(c) && !textoNorm.includes(semAcento(d.split(" (")[0].toLowerCase()).slice(0, 25)))
    if (faltando.length) {
      v.push({ regra: "R03", descricao: `${faltando.length} pendência(s) omitida(s) pelo modelo`, acao: "corrigido" })
      texto += "\n\nPendências:\n" + faltando.map(([, d]) => `- ${d}`).join("\n")
    }

    const validas = ctx.fontesValidas
    const docsValidos = new Set([...validas].map(x => x.split("#")[0]))
    const invalidas = citacoes(texto).filter(c => !validas.has(c) && !docsValidos.has(c.split("#")[0]))
    if (invalidas.length) {
      v.push({ regra: "R04", descricao: `citação inexistente removida: ${invalidas.join(", ")}`, acao: "corrigido" })
      for (const c of invalidas) texto = texto.split(`[KB:${c}]`).join("")
    }
    const restantes = citacoes(texto).filter(c => !invalidas.includes(c))
    if (validas.size && !restantes.length) {
      v.push({ regra: "R04", descricao: "resposta sem citação de fonte", acao: "corrigido" })
      texto += "\n\nFonte(s): " + [...validas].sort().slice(0, 3).map(x => `[KB:${x}]`).join(" ")
    }

    if (ctx.canal === "email") {
      if (!/^\s*(prezad|ol[aá]|bom dia|boa tarde|boa noite)/i.test(texto)) {
        v.push({ regra: "R08", descricao: "e-mail sem saudação", acao: "corrigido" })
        texto = "Prezados,\n\n" + texto
      }
      if (!texto.includes("Perícia Ágil")) texto = texto.trimEnd() + "\n\nAtenciosamente,\n" + ASSINATURA
    }

    const mascarado = mascarar(texto)
    if (mascarado !== texto) v.push({ regra: "R01", descricao: "dado pessoal mascarado", acao: "corrigido" })
    return { texto: mascarado, violacoes: v, bloqueado: false }
  }
}
