// Camada de ingestão: normaliza e-mail e WhatsApp (Sistema Poli) em `Evento` e extrai campos.
import type { Evento } from "./modelos.ts"

const RE_SINISTRO = /\bSIN-\d{4}-\d{5}\b/i
const RE_SINISTRO_G = /\bSIN-\d{4}-\d{5}\b/gi
const RE_CPF = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/
const RE_TEL = /\(?\b(\d{2})\)?\s?(9?\d{4})-?(\d{4})\b/g
const RE_PLACA = /\b([A-Z]{3})-?(\d[A-Z0-9]\d{2})\b/i
const RE_CAMPO = /^\s*(Segurado|Apólice|Tipo|Regulador|Endereço)\s*:\s*(.+)$/gim

export const TIPOS: Record<string, string[]> = {
  auto_colisao: ["colisão", "colisao", "automóvel", "batida"],
  residencial_alagamento: ["alagamento", "inundação", "enchente"],
  danos_eletricos: ["danos elétricos", "danos eletricos", "descarga", "oscilação"],
}

export function semAcento(t: string): string {
  return t.normalize("NFD").replace(/\p{Mn}/gu, "")
}

export function soDigitos(t: string): string {
  return t.replace(/\D/g, "")
}

/** Retorna DDD+número (10/11 dígitos), sem DDI, para comparação. */
export function normalizarTelefone(t: string): string {
  let d = soDigitos(t)
  if (d.startsWith("55") && d.length > 11) d = d.slice(2)
  return d
}

export function normalizarPlaca(p: string): string {
  return p.toUpperCase().replace(/[^A-Z0-9]/g, "")
}

export function classificarTipo(texto: string): string {
  const baixo = texto.toLowerCase()
  for (const [tipo, termos] of Object.entries(TIPOS)) {
    if (termos.some(t => baixo.includes(t))) return tipo
  }
  return ""
}

export function extrairCampos(texto: string): Record<string, string> {
  const campos: Record<string, string> = {}
  const sin = texto.match(RE_SINISTRO)
  if (sin) campos.sinistro = sin[0].toUpperCase()
  const cpf = texto.match(RE_CPF)
  if (cpf) campos.cpf = soDigitos(cpf[0])
  // remove o nº do sinistro antes de procurar a placa ("SIN-2026" parece placa)
  const placa = texto.replace(RE_SINISTRO_G, " ").match(RE_PLACA)
  if (placa) campos.placa = normalizarPlaca(placa[0])
  for (const m of texto.matchAll(RE_TEL)) {
    const numero = m.slice(1).join("")
    if (numero.length >= 10 && !(campos.cpf ?? "").includes(soDigitos(m[0]))) {
      campos.telefone = numero
      break
    }
  }
  for (const m of texto.matchAll(RE_CAMPO)) {
    campos[semAcento(m[1].toLowerCase())] = m[2].trim()
  }
  campos.tipo_sinistro = classificarTipo(texto)
  return Object.fromEntries(Object.entries(campos).filter(([, v]) => v))
}

export type EmailBruto = {
  id: string
  recebido_em: string
  de: string
  para?: string
  assunto: string
  corpo: string
  anexos?: string[]
}

export type WhatsappPoliBruto = {
  id: string
  recebido_em: string
  canal?: string
  contato: { telefone: string; nome?: string }
  mensagem: { tipo?: string; arquivo?: string; legenda?: string; texto?: string }
}

export function deEmail(raw: EmailBruto): Evento {
  const texto = `${raw.assunto}\n\n${raw.corpo}`
  const anexos = [...(raw.anexos ?? [])]
  return {
    id: raw.id, canal: "email", recebidoEm: raw.recebido_em, remetente: raw.de,
    texto, anexos, tipoMidia: anexos.length ? "document" : "text", campos: extrairCampos(texto),
  }
}

/** Converte o payload do webhook do Poli (formato simplificado) em Evento. */
export function deWhatsappPoli(raw: WhatsappPoliBruto): Evento {
  const msg = raw.mensagem
  const texto = msg.legenda || msg.texto || ""
  const arquivo = msg.arquivo
  const campos = extrairCampos(`${texto} ${arquivo ?? ""}`)
  delete campos.tipo_sinistro          // legenda de WhatsApp não define tipo
  campos.telefone_remetente = normalizarTelefone(raw.contato.telefone)
  return {
    id: raw.id, canal: "whatsapp", recebidoEm: raw.recebido_em, remetente: raw.contato.telefone,
    texto, anexos: arquivo ? [arquivo] : [], tipoMidia: msg.tipo ?? "text", campos,
  }
}

// Palavras-chave -> código de documento do checklist. O código só é aceito se
// existir no checklist do tipo de sinistro (ver Plataforma.vincularArquivo).
const PALAVRAS_DOC: Record<string, (string | RegExp)[]> = {
  aviso_sinistro: ["aviso"],
  boletim_ocorrencia: ["boletim", /\bbo\b/],
  cnh: [/\bcnh\b/],
  crlv: [/\bcrlv\b/],
  orcamento_oficina: ["orcamento"],
  orcamento_reparo: ["orcamento"],
  lista_bens: ["lista de bens", "relacao de bens"],
  notas_fiscais: ["nota fiscal", "nota_fiscal", /\bnf\b/],
  nota_fiscal_equipamento: ["nota fiscal", "nota_fiscal", /\bnf\b/],
  laudo_tecnico: ["laudo"],
  comprovante_residencia: ["comprovante de residencia", "comprovante_residencia"],
}

const FOTOS_POR_TIPO: Record<string, string> = {
  auto_colisao: "fotos_danos",
  residencial_alagamento: "fotos_ambientes",
  danos_eletricos: "fotos_equipamento",
}

export function classificarDocumento(
  arquivo: string, legenda: string, tipoMidia: string,
  tipoSinistro: string, codigosValidos: Set<string>,
): string[] {
  const alvo = semAcento(`${arquivo} ${legenda}`.toLowerCase())
  const achados = Object.entries(PALAVRAS_DOC)
    .filter(([cod, termos]) => codigosValidos.has(cod) &&
      termos.some(t => typeof t === "string" ? alvo.includes(t) : t.test(alvo)))
    .map(([cod]) => cod)
  if (!achados.length && (tipoMidia === "image" || tipoMidia === "video")) {
    const foto = FOTOS_POR_TIPO[tipoSinistro]
    if (foto && codigosValidos.has(foto)) achados.push(foto)
  }
  return achados
}
