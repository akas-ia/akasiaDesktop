export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
  providerId: string;
  model?: string;
}

export interface ChatResponse {
  message: ChatMessage;
  providerId: string;
  model?: string;
}
