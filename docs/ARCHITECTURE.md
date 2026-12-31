# AKASIA architecture

## Product principles

1. Cross-platform first: Windows, Linux, macOS.
2. Cloud-first, local-capable: cloud providers are first-class; local inference is an optional provider.
3. Provider-neutral: the UI depends on AKASIA contracts, not vendor SDKs.
4. Secure by default: secrets and privileged operations stay in the Rust backend.
5. Modular: chat, terminal, automation, storage, and desktop integration are separate capabilities.

## Layers

### Presentation
React + TypeScript. Responsible for chat, robot presentation, settings, terminal UI, and activity history. It must not hold provider secrets or execute operating-system commands directly.

### Application core
Rust commands and services. Responsible for provider requests, credential retrieval, policy checks, process lifecycle, persistence, and platform capabilities.

### Provider adapters
A common contract for cloud and local inference providers. Initial candidates: OpenAI-compatible APIs, Anthropic, Gemini, and Ollama. Provider-specific request/response formats are isolated behind adapters.

### Platform adapters
Abstract autostart, notifications, secure credential storage, file dialogs, paths, and terminal process creation. Implement and test per OS. Do not assume PowerShell, Bash, or a particular package manager exists.

### Tool and automation runtime
MCP and workflow integrations must use explicit allowlists, scoped permissions, confirmations for risky actions, timeouts, and audit records. The model must never receive unrestricted shell access.

## Important implementation decisions

- Streaming responses should be normalized into a provider-independent event format.
- Conversation history and settings should be stored locally in SQLite.
- Provider credentials should use OS credential stores (for example, Windows Credential Manager, macOS Keychain, and Linux Secret Service/libsecret) through a vetted Rust integration.
- Terminal sessions should use a PTY abstraction and platform-specific shells.
- Background tasks should be cancellable and observable.
- Remote API use should be disclosed clearly in the UI; chat content may leave the device when a cloud provider is selected.

## Cross-platform reality

One codebase does not mean one universal binary. Native installers are built on appropriate operating-system runners. Some capabilities, window behaviors, credential stores, and packaging formats require platform-specific implementations and tests.
