// Correlação: decide a qual sinistro pertence uma mensagem/evidência.
//
// Cada sinal tem um peso (confiabilidade). A regra R06 exige score >= limiar;
// abaixo disso, ou em caso de empate entre sinistros, a evidência vai para triagem.
import { normalizarPlaca, normalizarTelefone } from "./ingestao.ts"
import { MemoriaSinistros } from "./memoria.ts"
import type { Correlacao, Evento } from "./modelos.ts"

export const PESOS = {
  numero_sinistro: 1.0,
  cpf: 0.9,
  placa: 0.85,
  telefone_cadastrado: 0.75,
} as const

type Sinal = keyof typeof PESOS

export class Correlacionador {
  private memoria: MemoriaSinistros
  private limiar: number

  constructor(memoria: MemoriaSinistros, limiar = 0.7) {
    this.memoria = memoria
    this.limiar = limiar
  }

  correlacionar(evento: Evento): Correlacao {
    const c = evento.campos
    const pontuacao = new Map<string, [number, Sinal]>()

    const marcar = (sid: string, sinal: Sinal) => {
      const peso = PESOS[sinal]
      const atual = pontuacao.get(sid)
      if (!atual || atual[0] < peso) pontuacao.set(sid, [peso, sinal])
    }

    for (const [sid, perfil] of Object.entries(this.memoria.perfis())) {
      if (c.sinistro === sid) marcar(sid, "numero_sinistro")
      if (c.cpf && c.cpf === perfil.cpf) marcar(sid, "cpf")
      if (c.placa && perfil.placa && normalizarPlaca(c.placa) === normalizarPlaca(perfil.placa)) {
        marcar(sid, "placa")
      }
      const tel = c.telefone_remetente
      if (tel && perfil.telefone && tel === normalizarTelefone(perfil.telefone)) {
        marcar(sid, "telefone_cadastrado")
      }
    }

    const ranking: [string, number][] = [...pontuacao.entries()]
      .map(([sid, [s]]): [string, number] => [sid, s])
      .sort((a, b) => b[1] - a[1])
    if (!ranking.length) {
      return { sinistroId: null, score: 0, motivo: "nenhum sinal de correlação encontrado", candidatos: [] }
    }
    const [melhorSid, melhor] = ranking[0]
    if (ranking.length > 1 && ranking[1][1] === melhor) {
      return { sinistroId: null, score: melhor, motivo: "ambíguo: mais de um sinistro com o mesmo score", candidatos: ranking }
    }
    if (melhor < this.limiar) {
      return { sinistroId: null, score: melhor, motivo: "score abaixo do limiar", candidatos: ranking }
    }
    return {
      sinistroId: melhorSid, score: melhor,
      motivo: `vinculado por ${pontuacao.get(melhorSid)![1]}`, candidatos: ranking,
    }
  }
}
