// Orquestrador: liga ingestão -> correlação -> memória -> conhecimento -> contexto -> LLM -> regras.
import { appendFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { BaseConhecimento } from "./conhecimento.ts"
import { ContextoMontado, MontadorContexto } from "./contexto.ts"
import { Correlacionador } from "./correlacao.ts"
import { classificarDocumento, deEmail, deWhatsappPoli, type EmailBruto, type WhatsappPoliBruto } from "./ingestao.ts"
import { MockLLM, type LLM } from "./llm.ts"
import { MemoriaOrganizacional, MemoriaSinistros } from "./memoria.ts"
import type { Canal, Correlacao, Evento, ItemChecklist, Tarefa, Violacao } from "./modelos.ts"
import { MotorRegras } from "./regras.ts"

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..")

export type Resultado = {
  tarefa: Tarefa
  canal: Canal
  texto: string
  sinistroId: string | null
  violacoes: Violacao[]
  bloqueado: boolean
  contexto: ContextoMontado | null
  meta: {
    modelo?: string
    bruto?: string
    tokens?: number
    triagem?: boolean
    erroModelo?: string
    correlacao?: Correlacao
    classificacao?: string[]
  }
}

export type OpcoesPlataforma = { llm?: LLM; raiz?: string; orcamentoTokens?: number }

export class Plataforma {
  readonly regras: MotorRegras
  readonly kb: BaseConhecimento
  readonly memoria: MemoriaSinistros
  readonly org: MemoriaOrganizacional
  readonly montador: MontadorContexto
  readonly correl: Correlacionador
  readonly llm: LLM
  readonly auditoria: string
  private seguro = new MockLLM()

  constructor(pastaMemoria: string, opcoes: OpcoesPlataforma = {}) {
    const raiz = opcoes.raiz ?? RAIZ
    this.regras = new MotorRegras(join(raiz, "context", "regras.yaml"))
    this.kb = new BaseConhecimento(join(raiz, "knowledge"), [
      // as políticas internas do modelo do curso entram como conhecimento "geral"
      { arquivo: join(raiz, "docs", "politica-de-final-de-ano.txt"), id: "POL-FIM-ANO", titulo: "Política interna - Pausa coletiva de final de ano" },
      { arquivo: join(raiz, "docs", "politica-de-ferias.txt"), id: "POL-FERIAS", titulo: "Política interna - Férias" },
    ])
    this.memoria = new MemoriaSinistros(pastaMemoria)
    this.org = new MemoriaOrganizacional(join(raiz, "data", "preferencias_reguladores.json"))
    this.montador = new MontadorContexto(join(raiz, "context"), this.regras, opcoes.orcamentoTokens ?? 3000)
    this.correl = new Correlacionador(this.memoria, this.regras.get("R06").limiar_correlacao)
    this.llm = opcoes.llm ?? new MockLLM()
    this.auditoria = join(pastaMemoria, "auditoria.jsonl")
  }

  // ------------------------------------------------------------ e-mail
  async processarEmail(raw: EmailBruto): Promise<Resultado> {
    const ev = deEmail(raw)
    const c = ev.campos
    const sid = c.sinistro
    if (!sid) {
      this.memoria.enviarParaTriagem({ evento: ev.id, canal: "email", motivo: "e-mail sem número de sinistro" })
      return this.registrar({
        tarefa: "triagem_email", canal: "email", texto: "", sinistroId: null, violacoes: [],
        bloqueado: false, contexto: null, meta: { triagem: true },
      }, ev)
    }
    this.memoria.criarOuAtualizar(sid, {
      segurado: c.segurado, cpf: c.cpf, telefone: c.telefone, placa: c.placa, apolice: c.apolice,
      regulador: c.regulador, endereco: c.endereco, tipo_sinistro: c.tipo_sinistro, email_origem: ev.remetente,
    })
    for (const arq of ev.anexos) this.vincularArquivo(sid, arq, "", "document", "email", ev.recebidoEm)
    this.memoria.registrar(sid, ev.recebidoEm, "email", `demanda recebida (${raw.assunto})`)
    return this.responder("triagem_email", "email", sid, ev, "prazo primeiro contato segurado")
  }

  // ------------------------------------------------------------ WhatsApp (Poli)
  async processarWhatsapp(raw: WhatsappPoliBruto): Promise<Resultado> {
    const ev = deWhatsappPoli(raw)
    const corr = this.correl.correlacionar(ev)
    if (!corr.sinistroId) {                                         // R06
      this.memoria.enviarParaTriagem({
        evento: ev.id, canal: "whatsapp", arquivo: ev.anexos, motivo: corr.motivo, candidatos: corr.candidatos,
      })
      const r = await this.responder("triagem_whatsapp", "whatsapp", null, ev)
      r.meta.correlacao = corr
      return r
    }
    const sid = corr.sinistroId
    const codigos: string[] = []
    for (const arq of ev.anexos) {
      codigos.push(...this.vincularArquivo(sid, arq, ev.texto, ev.tipoMidia, "whatsapp", ev.recebidoEm))
    }
    this.memoria.registrar(sid, ev.recebidoEm, "whatsapp",
      `evidência ${ev.anexos.join(", ")} -> ${codigos.join(", ") || "não classificada"} (${corr.motivo})`)
    const r = await this.responder("resposta_whatsapp", "whatsapp", sid, ev)
    r.meta.correlacao = corr
    r.meta.classificacao = codigos
    return r
  }

  // ------------------------------------------------------------ consulta interna
  async consultar(sid: string, pergunta: string): Promise<Resultado> {
    const agora = new Date()
    const ev: Evento = {
      id: `CONSULTA-${agora.toISOString().slice(11, 19).replaceAll(":", "")}`, canal: "interno",
      recebidoEm: agora.toISOString().slice(0, 19), remetente: "analista", texto: pergunta,
      anexos: [], tipoMidia: "text", campos: {},
    }
    return this.responder("consulta", "email", sid, ev, pergunta)
  }

  // ------------------------------------------------------------ helpers
  pendencias(sid: string): [string | null, ItemChecklist[]] {
    const perfil = this.memoria.obter(sid)!.perfil
    const [chkId, itens] = this.kb.checklist(perfil.tipo_sinistro ?? "")
    const recebidos = this.memoria.codigosRecebidos(sid)
    return [chkId, itens.filter(([c]) => !recebidos.has(c))]
  }

  private vincularArquivo(sid: string, arquivo: string, legenda: string, tipoMidia: string, origem: string, em: string): string[] {
    const perfil = this.memoria.obter(sid)!.perfil
    const [, itens] = this.kb.checklist(perfil.tipo_sinistro ?? "")
    const achados = classificarDocumento(arquivo, legenda, tipoMidia, perfil.tipo_sinistro ?? "", new Set(itens.map(([c]) => c)))
    const codigos = achados.length ? achados : ["nao_classificado"]
    for (const cod of codigos) this.memoria.adicionarEvidencia(sid, cod, arquivo, origem, em)
    return codigos
  }

  private async responder(tarefa: Tarefa, canal: Canal, sid: string | null, ev: Evento, consultaKb?: string): Promise<Resultado> {
    const mem = sid ? this.memoria.obter(sid) : null
    const [chkId, pend] = sid ? this.pendencias(sid) : [null, []]
    const tipo = mem?.perfil.tipo_sinistro ?? null
    const trechos = consultaKb
      ? this.kb.buscar(consultaKb, { k: 3, tipoSinistro: tipo, limiar: this.regras.get("R07").limiar_relevancia })
      : []
    const prefs = canal === "email" ? this.org.preferencias(mem?.perfil.regulador) : []
    const ctx = this.montador.montar({
      tarefa, canal, sinistroId: sid, memoria: mem, pendencias: pend, checklistId: chkId,
      trechos, entrada: ev.texto, preferencias: prefs,
    })

    let bruto = ""
    let erroModelo: string | undefined
    try {
      bruto = await this.llm.gerar(ctx)
    } catch (e) {
      erroModelo = e instanceof Error ? e.message : String(e)
    }
    let { texto, violacoes, bloqueado } = this.regras.validar(bruto, ctx)
    if (bloqueado || erroModelo) {                       // fallback seguro e determinístico
      const seguro = this.regras.validar(this.seguro.gerarSync(ctx), ctx)
      texto = seguro.texto
      violacoes = erroModelo ? seguro.violacoes : [...violacoes, ...seguro.violacoes]
    }
    return this.registrar({
      tarefa, canal, texto, sinistroId: sid, violacoes, bloqueado, contexto: ctx,
      meta: { modelo: this.llm.nome, bruto, tokens: ctx.tokensEstimados, ...(erroModelo ? { erroModelo } : {}) },
    }, ev)
  }

  private registrar(r: Resultado, ev: Evento): Resultado {
    appendFileSync(this.auditoria, JSON.stringify({
      evento: ev.id, canal: ev.canal, tarefa: r.tarefa, sinistro: r.sinistroId, bloqueado: r.bloqueado,
      violacoes: r.violacoes, modelo: r.meta.modelo ?? null,
      fontes: r.contexto ? [...r.contexto.fontesValidas].sort() : [],
      ...(r.meta.erroModelo ? { erro_modelo: r.meta.erroModelo } : {}),
    }) + "\n", "utf-8")
    return r
  }
}
