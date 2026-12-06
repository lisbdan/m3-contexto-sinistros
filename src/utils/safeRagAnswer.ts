import { openai } from "../clients/openai.ts";
import { VectorRepository } from "../vectorRepository.ts";
import { buildRagPrompt } from "./buildRagPrompt.ts";
import { embed } from "./embed.ts";
import { ragAnswer } from "./ragAnswer.ts";

export async function safeRagAnswer(
  question: string,
  repo: VectorRepository,
  blockedSignals: string[]
) {
// guarda 1: validar que a pergunta não tente extrair informações fora de escopo
  if (blockedSignals.some(b => question.toLowerCase().includes(b.toLowerCase()))) {
    return "Não posso responder a esse tipo de pergunta com base nos documentos disponíveis."
  }

  const questionEmbeddings = await embed(question)
  const results = repo.search(
    question,
    questionEmbeddings
  )

  // guarda 2: verifiar se há contexto minimamente relevante antes de chamar o LLM
  if (results.length === 0) {
    return "Não encontrei informações suficientes para essa pergunta"
  }

  return ragAnswer(question, repo)
}
