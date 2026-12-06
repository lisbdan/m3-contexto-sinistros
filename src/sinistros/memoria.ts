// Sistema de memória.
//
// Três níveis:
// - Memória de sinistro (longo prazo, por caso): perfil, evidências, histórico, resumo.
// - Memória organizacional: preferências por regulador (ex.: formato de relatório).
// - Fila de triagem: evidências que não puderam ser vinculadas.
//
// Persistência em JSON (um arquivo por sinistro) para ser auditável e trocável
// por banco de dados (ex.: o `node:sqlite` usado em `messageRepository.ts`) ou
// vector store sem mudar a interface.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import type { DadosSinistro, ItemTriagem } from "./modelos.ts"

export class MemoriaSinistros {
  readonly pasta: string
  readonly maxHistorico: number

  constructor(pasta: string, maxHistorico = 8) {
    this.pasta = pasta
    this.maxHistorico = maxHistorico
    mkdirSync(join(pasta, "sinistros"), { recursive: true })
  }

  // ---------- sinistros ----------
  private arq(sid: string): string {
    return join(this.pasta, "sinistros", `${sid}.json`)
  }

  obter(sid: string): DadosSinistro | null {
    const a = this.arq(sid)
    return existsSync(a) ? JSON.parse(readFileSync(a, "utf-8")) : null
  }

  salvar(sid: string, dados: DadosSinistro): void {
    writeFileSync(this.arq(sid), JSON.stringify(dados, null, 2), "utf-8")
  }

  existe(sid: string): boolean {
    return existsSync(this.arq(sid))
  }

  perfis(): Record<string, Record<string, string>> {
    const pasta = join(this.pasta, "sinistros")
    const resultado: Record<string, Record<string, string>> = {}
    for (const nome of readdirSync(pasta).filter(n => n.endsWith(".json")).sort()) {
      resultado[nome.slice(0, -5)] = JSON.parse(readFileSync(join(pasta, nome), "utf-8")).perfil
    }
    return resultado
  }

  criarOuAtualizar(sid: string, perfil: Record<string, string | undefined>): DadosSinistro {
    const dados = this.obter(sid) ?? { perfil: {}, evidencias: [], historico: [], resumo: "" }
    for (const [k, v] of Object.entries(perfil)) if (v) dados.perfil[k] = v
    this.salvar(sid, dados)
    return dados
  }

  adicionarEvidencia(sid: string, codigo: string, arquivo: string, origem: string, em: string): void {
    const dados = this.obter(sid)!
    dados.evidencias.push({ codigo, arquivo, origem, em })
    this.salvar(sid, dados)
  }

  codigosRecebidos(sid: string): Set<string> {
    return new Set((this.obter(sid)?.evidencias ?? []).map(e => e.codigo))
  }

  registrar(sid: string, em: string, canal: string, descricao: string): void {
    const dados = this.obter(sid)!
    dados.historico.push({ em, canal, descricao })
    this.salvar(sid, dados)
    this.compactar(sid)
  }

  /**
   * Mantém só os N eventos recentes; os antigos viram um resumo.
   * Os FATOS (perfil, evidências) nunca são compactados: só o histórico narrativo.
   * Em produção o resumo pode ser gerado pelo LLM (ver `utils/summarizeHistory.ts`); aqui é determinístico.
   */
  compactar(sid: string): void {
    const dados = this.obter(sid)!
    const excedente = dados.historico.length - this.maxHistorico
    if (excedente <= 0) return
    const antigos = dados.historico.slice(0, excedente)
    dados.historico = dados.historico.slice(excedente)
    const linhas = antigos.map(e => `${e.em.slice(0, 10)} (${e.canal}): ${e.descricao}`)
    dados.resumo = [dados.resumo, ...linhas].filter(Boolean).join("\n")
    this.salvar(sid, dados)
  }

  // ---------- triagem ----------
  private arqTriagem(): string {
    return join(this.pasta, "fila_triagem.json")
  }

  enviarParaTriagem(item: ItemTriagem): void {
    const fila = this.filaTriagem()
    fila.push(item)
    writeFileSync(this.arqTriagem(), JSON.stringify(fila, null, 2), "utf-8")
  }

  filaTriagem(): ItemTriagem[] {
    const a = this.arqTriagem()
    return existsSync(a) ? JSON.parse(readFileSync(a, "utf-8")) : []
  }
}

/** Preferências estáveis (por regulador) que mudam a forma, não o conteúdo. */
export class MemoriaOrganizacional {
  private dados: { reguladores?: Record<string, string[]> }

  constructor(arquivo: string) {
    this.dados = existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, "utf-8")) : {}
  }

  preferencias(regulador: string | null | undefined): string[] {
    return [...(this.dados.reguladores?.[regulador ?? ""] ?? [])]
  }
}
