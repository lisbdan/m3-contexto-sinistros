// Modelos de dados compartilhados entre os módulos da plataforma de sinistros.

export type Canal = "email" | "whatsapp" | "interno"

export type Tarefa = "triagem_email" | "resposta_whatsapp" | "triagem_whatsapp" | "consulta"

/** Mensagem normalizada, independente do canal de origem. */
export type Evento = {
  id: string
  canal: Canal
  recebidoEm: string
  remetente: string          // e-mail ou telefone (E.164)
  texto: string
  anexos: string[]
  tipoMidia: string          // image | document | text | video | audio
  campos: Record<string, string>   // dados extraídos
}

export type Correlacao = {
  sinistroId: string | null
  score: number
  motivo: string
  candidatos: [string, number][]
}

/** Unidade recuperada da base de conhecimento. */
export type Trecho = {
  id: string        // ex.: CHK-AUTO-01#1
  docId: string
  titulo: string
  secao: string
  texto: string
  score: number
}

export type Violacao = {
  regra: string
  descricao: string
  acao: "corrigido" | "bloqueado"
}

/** Item de checklist: [código, descrição]. */
export type ItemChecklist = [string, string]

export type Evidencia = { codigo: string; arquivo: string; origem: string; em: string }

export type EventoHistorico = { em: string; canal: string; descricao: string }

export type DadosSinistro = {
  perfil: Record<string, string>
  evidencias: Evidencia[]
  historico: EventoHistorico[]
  resumo: string
}

export type ItemTriagem = {
  evento: string
  canal: string
  motivo: string
  arquivo?: string[]
  candidatos?: [string, number][]
}
