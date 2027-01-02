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

## Personal memory

The notes table lives beside turns in akasia.sqlite3. The schema is initialized on first use. Note content and its normalized search text are stored in plaintext. Parameterized queries return paginated previews. Reading, updating and deleting notes require the main window. The robot can append short notes through a separate command. A notification invalidates the list without exposing the note body to the robot.

The chat accepts one optional note ID and revision. The backend verifies the revision, reads the current content, then appends that content to the outbound user message as reference data. Only the original question and the resulting answer are written to turns. Answers can quote the note and enter subsequent conversation context. CLI sessions receive no note attachments.

## Document retrieval

Rust opens a native picker from the main window. The webview requests a file or directory dialog and cannot supply arbitrary paths to the importer. Extraction runs on a blocking worker, with per-file size limits. TXT, Markdown and CSV use UTF-8. PDF uses pdf-extract and DOCX uses zip plus quick-xml in memory. There is no OCR or automatic folder monitoring.

The documents and chunks tables are linked by a foreign key. Insert and delete triggers maintain an external-content FTS5 index. Each chunk has at most 1,250 Unicode characters and neighboring chunks can overlap by 100. PDF page boundaries are preserved. Replacing a file uses a transaction and a new document ID. A failed parse leaves the last successful import intact.

Local BM25 retrieval supplies ten previews per page. The panel proposes up to three passages for review. At send time Rust resolves up to five document ID and passage number pairs, rejecting stale or duplicate references. Paths are kept local. The model receives numbered evidence as untrusted text. The turn_sources table stores source labels and references independently of model-generated citations. Only the displayed history includes that metadata. Clearing the conversation removes associated references. Deleting the index leaves source files and previous answers untouched.

## Cross-platform reality

One codebase does not mean one universal binary. Native installers are built on appropriate operating-system runners. Some capabilities, window behaviors, credential stores, and packaging formats require platform-specific implementations and tests.

## Projects

The main window calls the typed Rust command `project_action`. SQLite stores projects, their tasks and links in the existing application database. The `project_items` view exposes notes, indexed documents and individual API exchanges. Deletion triggers remove stale links before source IDs can be reused. Deleting a project removes its tasks and links while preserving the original resources. Dates are calendar days in local time. No project data is automatically attached to model requests.

## Routines

A native thread checks the local clock every 30 seconds. An immediate SQLite transaction claims the calendar date, generates the report and trims the history atomically. Both windows can read the unread flag. Only the main window can read reports, configure the schedule or request an external action. A native confirmation precedes each webhook or MCP operation. The scheduler has no connector path. MCP initializes a fresh session per operation and forwards the negotiated session ID within that operation. No automatic retries or redirects are performed.

## Project recall

A main-window command reads a bounded snapshot of the selected project and its links in one SQLite transaction. Ranking uses lexical overlap with interleaved categories on ties. Optional cosine reranking calls the loopback Ollama embedding endpoint with proxies and redirects disabled. The database transaction ends before that request. SQLite stores candidate vectors per project. The query vector is ephemeral.

The chat command re-reads the project and checks each selected key, title and excerpt against a fresh snapshot. A project question uses a single outbound message and skips the shared history and persistence paths. The original conversation draft stays separate. French scheduling patterns use the existing local routine command only after confirmation.


## Daily workspace

Only the main window can request dashboard data, graph links, note similarity, vector reset or Markdown transfers. Native file dialogs supply the selected paths. Exports use a new directory and numeric note identifiers. Imports reuse the note validator and never update an existing note.

The vector cache holds little-endian numeric arrays for excerpts used during semantic reranking. Source triggers remove stale entries. A generation counter prevents in-flight results from repopulating a cleared or invalidated index. The SQLite transaction closes before the loopback request. A model change requires a manual reset in settings.
