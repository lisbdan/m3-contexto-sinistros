import Anthropic from "@anthropic-ai/sdk";

// Mesmo padrão de `clients/openai.ts`. O construtor sem argumentos resolve as
// credenciais do ambiente (ANTHROPIC_API_KEY ou um perfil de `ant auth login`).
// Criado sob demanda para que a demo e os testes rodem sem chave (modo mock).
let cliente: Anthropic | undefined;

export function anthropic(): Anthropic {
  cliente ??= new Anthropic();
  return cliente;
}
