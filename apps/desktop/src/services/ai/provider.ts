import type { ChatMessage, ChatRequest, ChatResponse } from "../../features/chat/types";

export interface ModelInfo {
  id: string;
  displayName: string;
  contextWindow?: number;
}

export interface AIProvider {
  readonly id: string;
  readonly displayName: string;
  listModels(): Promise<ModelInfo[]>;
  chat(request: ChatRequest, signal?: AbortSignal): Promise<ChatResponse>;
  // Streaming will be added in the provider milestone.
}

export type ProviderKind = "openai-compatible" | "anthropic" | "ollama";

export interface ProviderConfig {
  id: string;
  kind: ProviderKind;
  baseUrl?: string;
  model?: string;
  // Secrets must be resolved by the Rust backend, never stored here.
}
