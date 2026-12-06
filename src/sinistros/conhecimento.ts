// Integração com conhecimento (RAG).
//
// Carrega documentos Markdown com front matter, quebra por seção (## ...) e indexa
// com TF-IDF. A interface `buscar()` é a mesma que um vector store exporia
// (ver `vectorRepository.ts`, que usa embeddings + `hybridScore`), então a troca
// não afeta o resto da plataforma.
import { readFileSync, readdirSync } from "node:fs"
import { basename, join } from "node:path"
import { parse as parseYaml } from "yaml"
import { semAcento } from "./ingestao.ts"
import type { ItemChecklist, Trecho } from "./modelos.ts"

const STOP = new Set(`a o as os de da do das dos e em no na nos nas um uma uns umas para por com sem
que qual quais ao aos se ou como mais menos ser e sao foi deve devem pelo pela pelos pelas este
esta isso essa esse ate apos antes sobre ha the de quando seu sua seus suas nao sim me meu minha
`.split(/\s+/).filter(Boolean))

const RE_ITEM = /^- \[DOC:(\w+)\]\s*(.+)$/gm

export function tokens(texto: string): string[] {
  const palavras = semAcento(texto.toLowerCase()).match(/[a-z0-9]+/g) ?? []
  return palavras
    .filter(p => !STOP.has(p) && p.length > 1)
    .map(p => (p.endsWith("s") && p.length > 4 ? p.slice(0, -1) : p))
}

/** Separa `---\nfront matter\n---\ncorpo`. */
export function separarFrontMatter(bruto: string): { meta: Record<string, string>; corpo: string } {
  const ini = bruto.indexOf("---")
  const fim = bruto.indexOf("---", ini + 3)
  return { meta: parseYaml(bruto.slice(ini + 3, fim)), corpo: bruto.slice(fim + 3) }
}

type Documento = { id: string; titulo: string; tipo_sinistro: string; versao?: string; corpo: string }

/** Documento de texto simples (sem front matter), ex.: as políticas em `docs/*.txt` do modelo do curso. */
export type FonteTexto = { arquivo: string; id: string; titulo: string; tipoSinistro?: string }

type Vetor = Map<string, number>

function contar(lista: string[]): Map<string, number> {
  const c = new Map<string, number>()
  for (const p of lista) c.set(p, (c.get(p) ?? 0) + 1)
  return c
}

export class BaseConhecimento {
  readonly docs = new Map<string, Documento>()
  readonly trechos: Trecho[] = []
  private idf = new Map<string, number>()
  private vetores: Vetor[] = []

  constructor(pasta: string, extras: FonteTexto[] = []) {
    for (const nome of readdirSync(pasta).filter(n => n.endsWith(".md")).sort()) {
      const { meta, corpo } = separarFrontMatter(readFileSync(join(pasta, nome), "utf-8"))
      const doc: Documento = { ...meta, id: meta.id, titulo: meta.titulo, tipo_sinistro: meta.tipo_sinistro, corpo }
      this.docs.set(doc.id, doc)
      corpo.split(/^## /m).slice(1).forEach((sec, i) => {
        const quebra = sec.indexOf("\n")
        const tituloSec = quebra >= 0 ? sec.slice(0, quebra) : sec
        const texto = quebra >= 0 ? sec.slice(quebra + 1) : ""
        this.trechos.push({
          id: `${doc.id}#${i + 1}`, docId: doc.id, titulo: doc.titulo,
          secao: tituloSec.trim(), texto: texto.trim(), score: 0,
        })
      })
    }
    for (const fonte of extras) {
      const texto = readFileSync(fonte.arquivo, "utf-8").trim()
      const doc: Documento = { id: fonte.id, titulo: fonte.titulo, tipo_sinistro: fonte.tipoSinistro ?? "geral", corpo: texto }
      this.docs.set(doc.id, doc)
      this.trechos.push({ id: `${doc.id}#1`, docId: doc.id, titulo: doc.titulo, secao: basename(fonte.arquivo), texto, score: 0 })
    }
    this.indexar()
  }

  private indexar(): void {
    const tfs = this.trechos.map(t => contar(tokens(`${t.titulo} ${t.secao} ${t.texto}`)))
    const n = this.trechos.length
    const df = new Map<string, number>()
    for (const tf of tfs) for (const p of tf.keys()) df.set(p, (df.get(p) ?? 0) + 1)
    for (const [p, d] of df) this.idf.set(p, Math.log((1 + n) / (1 + d)) + 1)
    this.vetores = tfs.map(tf => this.vetor(tf))
  }

  private vetor(tf: Map<string, number>): Vetor {
    const v: Vetor = new Map()
    for (const [p, c] of tf) v.set(p, c * (this.idf.get(p) ?? 0))
    const norma = Math.sqrt([...v.values()].reduce((s, x) => s + x * x, 0)) || 1
    for (const [p, x] of v) v.set(p, x / norma)
    return v
  }

  buscar(consulta: string, opcoes: { k?: number; tipoSinistro?: string | null; limiar?: number } = {}): Trecho[] {
    const { k = 3, tipoSinistro = null, limiar = 0 } = opcoes
    const q = this.vetor(contar(tokens(consulta)))
    const resultado: Trecho[] = []
    this.trechos.forEach((t, i) => {
      const tipoDoc = this.docs.get(t.docId)!.tipo_sinistro
      if (tipoSinistro && tipoDoc !== tipoSinistro && tipoDoc !== "geral") return  // não mistura ramos
      let score = 0
      for (const [p, x] of q) score += x * (this.vetores[i].get(p) ?? 0)
      if (score >= limiar && score > 0) resultado.push({ ...t, score: Math.round(score * 1000) / 1000 })
    })
    return resultado.sort((a, b) => b.score - a.score).slice(0, k)
  }

  /** Itens obrigatórios [código, descrição] do checklist do tipo. Fonte estruturada, sem LLM. */
  checklist(tipoSinistro: string): [string | null, ItemChecklist[]] {
    for (const [docId, doc] of this.docs) {
      if (docId.startsWith("CHK-") && doc.tipo_sinistro === tipoSinistro) {
        return [docId, [...doc.corpo.matchAll(RE_ITEM)].map((m): ItemChecklist => [m[1], m[2]])]
      }
    }
    return [null, []]
  }

  trecho(trechoId: string): Trecho | undefined {
    return this.trechos.find(t => t.id === trechoId)
  }
}
