import type { Message } from "../types.ts";

export function toJsonl(messages: Message[]) {
  return messages.map(m => JSON.stringify(m)).join("\n")
}
