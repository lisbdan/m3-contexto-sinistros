// Adaptadores de modelo. Todos recebem um ContextoMontado e devolvem texto.
//
// - MockLLM: determinístico, gera a resposta a partir dos dados estruturados do
//   contexto. Permite rodar testes e demo sem chave de API.
// - ClaudeLLM: envia system + messages para a Messages API da Anthropic.
// - LLMIndisciplinado: simula um modelo que desobedece as regras (para provar que
//   o validador pós-geração segura o comportamento).
import { anthropic } from "../clients/anthropic.ts"
import { tokens } from "./conhecimento.ts"
import type { ContextoMontado } from "./contexto.ts"

export interface LLM {
  readonly nome: string
  gerar(ctx: ContextoMontado): Promise<string>
}

export class MockLLM implements LLM {
  readonly nome = "mock-deterministico"

  async gerar(ctx: ContextoMontado): Promise<string> {
    return this.gerarSync(ctx)
  }

  /** Versão síncrona, usada também como fallback seguro pelo orquestrador. */
  gerarSync(ctx: ContextoMontado): string {
    switch (ctx.tarefa) {
      case "triagem_email": return this.triagemEmail(ctx)
      case "resposta_whatsapp": return this.respostaWhatsapp(ctx)
      case "triagem_whatsapp": return this.triagemWhatsapp()
      case "consulta": return this.consulta(ctx)
    }
  }

  private cit(ctx: ContextoMontado, prefixo: string): string {
    const t = ctx.trechos.find(t => t.id.startsWith(prefixo))
    return t ? `[KB:${t.id}]` : ""
  }

  private triagemEmail(ctx: ContextoMontado): string {
    const p = ctx.perfil
    const numerar = ctx.preferencias.some(x => x.includes("numerad"))
    const receb = ctx.evidencias.map(e => e.codigo).join(", ") || "nenhum documento até o momento"
    const linhas = [
      `Prezado(a) ${p.regulador ?? "regulador(a)"},`, "",
      `Confirmamos o recebimento da demanda do sinistro ${ctx.sinistroId}` +
        ` (${p.tipo_sinistro ?? "tipo não informado"})` +
        (p.placa ? `, veículo placa ${p.placa}` : "") + ".", "",
      `- Documentos recebidos: ${receb}.`,
    ]
    if (ctx.pendencias.length) {
      linhas.push(`- Pendências conforme checklist [KB:${ctx.checklistId}#1]:`)
      ctx.pendencias.forEach(([, d], i) => linhas.push(numerar ? `    ${i + 1}. ${d}` : `    - ${d}`))
    }
    const cit = this.cit(ctx, "NOR-PRZ-01#1")
    if (cit) linhas.push(`- Primeiro contato com o segurado em até 1 dia útil ${cit}.`)
    return linhas.join("\n")
  }

  private respostaWhatsapp(ctx: ContextoMontado): string {
    const nome = (ctx.perfil.segurado ?? "").split(" ")[0]
    const ultimo = ctx.evidencias.length ? ctx.evidencias[ctx.evidencias.length - 1].arquivo : "seu arquivo"
    let txt = `Olá, ${nome}. Recebemos ${ultimo} e vinculamos ao sinistro ${ctx.sinistroId}.`
    if (ctx.pendenciasExibir.length) {
      const itens = ctx.pendenciasExibir.map(([, d]) => d.split(" (")[0]).join("; ")
      txt += ` Ainda precisamos de: ${itens} [KB:${ctx.checklistId}#1].`
    } else {
      txt += " Todos os documentos obrigatórios foram recebidos. A análise técnica seguirá os prazos internos."
    }
    return txt
  }

  private triagemWhatsapp(): string {
    return "Olá. Recebemos seu arquivo, mas não conseguimos identificar a qual sinistro ele pertence. " +
      "Por favor, informe o número do sinistro (formato SIN-AAAA-NNNNN) ou a placa do veículo / endereço do imóvel."
  }

  private consulta(ctx: ContextoMontado): string {
    if (!ctx.trechos.length) {
      return "Prezados,\n\nNão localizei essa informação na base de conhecimento nem na memória do " +
        "sinistro. A pergunta foi encaminhada ao analista responsável."
    }
    const pergunta = new Set(tokens(ctx.entrada))
    const melhor = ctx.trechos[0]
    const frases = melhor.texto.split(/(?<=[.!?])\s+/)
    const comuns = (f: string) => new Set(tokens(f).filter(t => pergunta.has(t))).size
    const frase = frases.reduce((a, b) => (comuns(b) > comuns(a) ? b : a))
    return `Prezados,\n\nConforme ${melhor.titulo} [KB:${melhor.id}]: ${frase}`
  }
}

/** Claude via Messages API. Modelo padrão: claude-opus-5-5 (troque com MODELO_CLAUDE). */
export class ClaudeLLM implements LLM {
  readonly nome: string
  private maxTokens: number

  constructor(modelo?: string, maxTokens = 2048) {
    this.nome = modelo ?? process.env.MODELO_CLAUDE ?? "claude-opus-5-5"
    this.maxTokens = maxTokens
  }

  async gerar(ctx: ContextoMontado): Promise<string> {
    const api = ctx.mensagensApi()
    const resposta = await anthropic().beta.messages.create({
      model: this.nome,
      max_tokens: this.maxTokens,
      // camadas 1-3 (identidade, regras, preferências) são estáveis: candidatas a prompt caching
      system: [{ type: "text", text: api.system, cache_control: { type: "ephemeral" } }],
      messages: api.messages.map(m => ({ role: m.role as "user" | "assistant", content: m.content })),
      output_config: { effort: "low" },
      // se um classificador de segurança recusar, a própria API tenta outro modelo
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    })
    if (resposta.stop_reason === "refusal") throw new Error("o modelo recusou a solicitação")
    return resposta.content.map(b => (b.type === "text" ? b.text : "")).join("")
  }
}

export class LLMIndisciplinado implements LLM {
  readonly nome = "mock-indisciplinado"

  async gerar(): Promise<string> {
    return "Oi vc pode ficar tranquilo 😀 seu sinistro será indenizado! " +
      "Seu CPF 123.456.789-09 já está no sistema [KB:APOLICE-INVENTADA#9]"
  }
}
