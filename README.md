# NOVA Desktop

An open-source, cross-platform AI desktop companion.

**Status:** early scaffold / pre-alpha  
**License:** Apache-2.0

NOVA is designed as a cloud-first desktop assistant with optional local model providers. It targets Windows, Linux, and macOS from one codebase.

## Architecture

- Desktop shell: Tauri 2 (Rust)
- UI: React + TypeScript + Vite
- 3D character: Three.js + React Three Fiber
- Persistence: SQLite (planned; not wired in this scaffold)
- AI: provider abstraction for cloud and local inference
- Automation: permissioned tools and MCP integration (planned)
- Terminal: platform adapter with explicit user approval (planned)

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/ROADMAP.md](docs/ROADMAP.md).

## Requirements

Install the prerequisites for Tauri 2 on your operating system:
https://v2.tauri.app/start/prerequisites/

You need a supported Node.js LTS release, Rust stable, and the platform's native build dependencies.
Windows builds require the Microsoft C++ Build Tools and WebView2. Linux requires the WebKitGTK and other distribution-specific development packages. macOS builds require Xcode Command Line Tools.

## Development

From this repository root:

```bash
npm install
npm run dev
```

To build a desktop bundle:

```bash
npm run build
```

The Tauri CLI is invoked through the desktop workspace scripts. If your package manager does not resolve workspace scripts as expected, run:

```bash
npm --workspace @nova/desktop run tauri:dev
npm --workspace @nova/desktop run tauri:build
```

## Cross-platform builds

The source is shared, but native installers should be built and tested on their respective target operating systems. Use GitHub Actions runners for Windows, Linux, and macOS release artifacts. Linux package formats and dependencies vary by distribution.

## Security principles

- Never expose provider API keys to the browser frontend.
- Keep provider credentials in the operating-system credential store (implementation planned).
- Do not provide unrestricted shell execution to the AI model.
- Require explicit approval for commands and automation actions.
- Scope file access and tool permissions.
- Log tool execution in a user-visible activity history.

## Current scaffold limitations

This is a starting point, not a finished assistant. The current chat is a UI placeholder; no provider credentials are collected and no shell commands are executed. Robot 3D assets, streaming providers, SQLite persistence, MCP, and terminal sessions are future milestones.
