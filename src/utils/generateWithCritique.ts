import { openai } from "../clients/openai.ts";
import { ContextWindow } from "../contextWindow.ts";
import { withRetry } from "./withRetry.ts";

export async function generateWithCritique(
  system: string,
  contextWindow: ContextWindow,
): Promise<string> {
  // Step 1: Generate initial response
  const draft = await withRetry(async () => {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: system },
        ...contextWindow.getMessages(),
      ],
    });
    return response.choices[0].message?.content ?? "";
  });

  // Step 2: Generate critique
  const critique = await withRetry(async () => {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: `Identifique em 1 frase pontos de melhorias e críticas na resposta. Se estiver boa diga "approved", se não diga o que pode/deve ser melhorado baseado na sua análise e críticas.` },
        { role: "user", content: draft },
      ],
    });
    return response.choices[0].message?.content ?? "";
  });

  // Step 3: Generate final response based on critique
  if (critique.toLowerCase() === "approved") {
    return draft;
  }

  return await withRetry(async () => {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: `Reescreva a resposta anterior considerando as críticas e/ou melhorias recebidas.` },
        { role: "user", content: `Resposta anterior: ${draft}\n\nCríticas/Melhorias: ${critique}` },
      ],
    });
    return response.choices[0].message?.content ?? "";
  });
}
