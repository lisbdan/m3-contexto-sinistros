import type { Message } from "./types.ts";

export class ContextWindow {
  private history: Message[] = [];
  private maxHistoryLength: number;

  constructor(maxHistoryLength: number = 100) {
    this.maxHistoryLength = maxHistoryLength;
  }

  addUserMessage(content: string): Message {
    const message = { role: "user", content };
    this.history.push(message as Message);
    this.slidingWindow();
    return message as Message;
  }

  addAssistantMessage(content: string): Message {
    const message = { role: "assistant", content };
    this.history.push(message as Message);
    this.slidingWindow();
    return message as Message;
  }

  restore(role: Message["role"], content: string) {
    this.history.push({ role, content });
  }

  getMessages() {
    return this.history;
  }

  private slidingWindow() {
    const limit = this.maxHistoryLength * 2; // Each interaction has 2 messages (user + assistant)

    if (this.history.length > limit) {
      this.history = this.history.slice(-limit);
    }
  }
}