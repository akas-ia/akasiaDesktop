# AI provider adapters

Implement each provider behind `AIProvider`. Keep credentials and outbound HTTP requests in the Rust backend. The TypeScript interface is a UI-facing contract only; do not put API keys in Vite environment variables or frontend storage.

Planned adapters:
- OpenAI-compatible chat completions
- Anthropic Messages API
- Ollama local API

The first production implementation should use a Rust-side provider registry and typed commands/events to the UI.
