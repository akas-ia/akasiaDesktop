# Roadmap

## 0.1 — Desktop shell
- [x] Repository structure and Tauri shell
- [x] Launcher and local chat demo
- [x] Provider contract draft
- [ ] Native build verified on Windows, Linux, macOS
- [x] Floating window, panel, drag gesture and context menu
- [x] Procedural Three.js character, gaze, blink and wave
- [x] External terminal, OpenCode and VS Code launchers
- [ ] Optional GLB skins

## 0.2 — AI gateway (alpha)
- [x] Optional autostart
- [x] Rust-side provider registry
- [ ] Secure credential storage
- [x] Cloud provider adapter
- [x] Ollama adapter
- [x] Streaming responses
- [x] SQLite conversation history

## 0.3 — Developer workspace
- [x] PTY-backed terminal sessions
- [x] OS-specific shell choices (installation required)
- [x] Project/workspace selection
- [x] Reviewed command submission and in-memory activity log
- [x] OpenCode integration

## 0.3.3 — Shell selection and installed agents
- [x] Detect available shells, remember selection and default to CMD on Windows
- [x] Launch registered CLI agents in the selected shell and project
- [x] Share CLI sessions between Chat IA and Terminal
- [ ] Native interactive verification of installed agents across all supported platforms

## 0.4 — Personal memory
- [x] User-controlled local knowledge store
- [x] Capture notes and manually selected conversation context
- [x] Search, inspect, edit and delete remembered information
- [x] Pin, tag and search notes independently of chat history
- [x] Capture typed or dictated notes from the robot
- [x] Attach a single reviewed note to an explicit chat request

## 0.5 — Document retrieval
- [x] Import user-selected files and folders
- [x] Local indexing and retrieval augmented generation
- [x] Source references and index deletion
- [x] Local lexical search (FTS5 / BM25) and explicit passage review
- [x] Reopen supplied passages from chat history and flag obsolete references

## 0.6 — Personal organization
- [x] Projects, tasks, optional due dates, status filters and progress
- [x] Link notes, indexed documents and individual API exchanges to multiple projects

## 0.7 — Agents and automation
- [x] Local daily or weekly project report and companion unread indicator
- [x] Manual n8n webhook with explicit payload and per-request confirmation
- [x] MCP HTTP tool discovery and invocation with per-operation approval
- [ ] Multiple user-defined workflows and native notifications
- [ ] Authenticated connectors, persistent tool registry and granular scopes

## 0.8 — Project context
- [x] Project-scoped keyword retrieval and optional Ollama embedding reranking
- [x] Explicit source review, stale selection checks and isolated temporary answers
- [x] Project name suggestion from a draft and next task suggestion
- [x] French scheduling patterns with confirmation for the global report
- [ ] Full-corpus semantic retrieval beyond the lexical shortlist
- [ ] General natural-language workflow creation

## 0.9 — Daily workspace
- [x] Today dashboard and navigation to projects and notes
- [x] Interactive project graph and shared resources
- [x] Local note similarity review and Markdown transfer
- [x] Persistent SQLite vectors for semantic reranking, invalidation and reset
- [x] Preferences and shortcuts to detailed settings

## 0.9.1 — Workspace and companion
- [x] Responsive navigation and shared styling across eight views
- [x] Local size, color and motion preferences with live preview and reset
- [x] Reduced motion support and a static alternative to WebGL

## 0.9.2 — Personal data
- [x] Encrypted manual backups with independent verification
- [x] Confirmed transactional restore with encrypted recovery copy
- [ ] At-rest encryption for the live database and additional privacy controls

## 0.9.3 — Stabilization
- [x] Split startup modules and check the initial script size
- [x] Restrict chat commands and coordinate restoration with active sessions
- [x] Bound embedding responses and read back encrypted backups
- [ ] Native installation, upgrade and recovery tests on all three platforms

## 0.9.4 — Models and terminals
- [x] Configurable OpenAI-compatible endpoints and model IDs
- [x] Subscription shortcuts via official CLI clients
- [x] Detected external terminal selection and integrated terminal access

## 0.9.5 — Navigation
- [x] Grouped navigation and dedicated Settings
- [x] One entry point for API chat and one for shells and CLI agents
- [x] External terminals and editor grouped in Terminal

## 0.9.6 — Restore preferred workspace
- [x] Restore the original welcome page with three quick-launch cards
- [x] Restore independent shell and agent launch actions
- [x] Keep duplicate CLI shortcuts out of Chat IA and preserve separate Settings

## 0.9.7 — Companion screen
- [x] Alternate the smiling face and miniature terminal typing akasia
- [x] Preserve companion size, palette, hover shortcuts and reduced motion

## 0.9.8 — Custom model and welcome
- [x] Blank custom model field with explicit server and model configuration
- [x] Preserve previously saved custom model identifiers
- [x] Refine the lowercase akasia welcome wordmark

## 0.9.9 — Connection profiles and routines
- [x] Multiple named OpenAI-compatible server profiles and connection test
- [x] OS credential storage for API keys (native platform tests pending)
- [x] Multiple saved MCP HTTP server profiles
- [x] Multiple independent local report schedules and history
- [x] Preserve previous backup import format
- [ ] Authenticated MCP, custom routine action types and controlled chat integration
- [ ] Plugin architecture with scoped permissions
- [ ] Plan further refinements before release candidate

## 1.0 — Community release
- [ ] Accessibility and localization
- [ ] Update mechanism
- [ ] Signed release artifacts where applicable
- [x] CI matrix for Windows, Linux, macOS
- [ ] Security review and threat model
- [ ] Contributor guide and release process
