# Design notes

Status: draft, pre-implementation. Last updated 02/11/2026

These notes record the decisions behind RedString so development has a plan to follow and later changes have something to diverge from.

## Goal and constraints

RedString is one offline desktop app for OSCP PEN-200 lab and exam work: isolated case workspaces, a network diagram editor, a command generator built from my own notes, and an Offsec-style report builder.

Hard constraints:
1. RedString never scans, exploits, or automates an attack, and uses no AI or LLMs. It organises notes, generates command text the user runs by hand, and imports files that have already been handwritten. This is an exam rule, and thus it needs to shape every feature. Anything that reaches out to a target is out of scope by design.
2. No feature depends on a network call at use time. The one exception is the reference library, which clones public git repos on demand to the user's own machine, never during normal use.
3. Obsidian-compatible. My notes already live in an Obsidian vault. A case is a plain folder of markdown and JSON inside that vault, using the same `![[image]]` embeds and `[[note]]` links so the same files can open in either tool.


## Stack

All open source technologies.

| Layer | Choice | Why |
|---|---|---|
| Shell |Tauri v2 (Rust) |small native binary, Windows for now, add Kali support later |
| UI | React, TypeScript, Vite | familiar technology I have used before, fast dev loop for limited time |
| State | Zustand | minimal stores, little boilerplate |
| Canvas | @xyflow/react, Lucide icons | MIT node graph that suits a network diagram |
| Editor | CodeMirror 6, markdown-it preview | markdown editing with a live preview |
| Search | rusqlite with FTS5 (bundled), notify | full text search over notes and references, with file watching |
| Rules | serde_yaml in Rust, a small TS template engine | command packs as plain YAML I can edit |
| Export | pandoc, xelatex, Eisvogel template | markdown to PDF conversion |

## Architecture

Two halves talk over Tauri commands

- Backend (Rust, `src-tauri/src/`): owns the filesystem, the search index, YAML rule loading, and PDF export. Exposes a set of commands for the frontend to call.
- Frontend (React, `src/`): the workspace UI, organised by feature.

Durable data lives in two places:

- Inside the storage root: The user can set this to an Obsidian vault directory
- In `%APPDATA%/RedString/`: settings, search index database, and later the cloned reference libraries.


## Guardrails

- No module opens a socket to a target or runs an attack tool.
- Scan import reads files on disk only.
- Command generators produce text, never executing it.
- Reference sync shells out to git against public repos only.

---

# Data model

## Cases

A case is a folder at `<root>/Cases/<name>`:

- `case.json` - kind (lab, exam, network, htb), created date, and case variables such as LHOST, LPORT, domain.
- `canvas.json` - the network diagram: nodes, edges, viewport.
- `notes/*.md` - one note per target plus an overview
- `images/` - pasted screenshots, saved as `Pasted image <timestamp>.png`.
- `.session.json` - open tabs, active tab, scroll and cursor, canvas viewport.

Cases have a `kind` value, which determines what type of case it is, and what preset templates get loaded.

Later, case-level structured data will be beside these as plain JSON to keep it diffable and friendly to Obdisian: `creds.json`, `findings.json`, `objectives.json`, `activity.json`. Credentials, findings, hosts and ports are the shared spine the dashboard and report both read. This choice will most probably outlast the exam lifetime of development.

## Module layout

Backend, `src-tauri/src`:

- `lib.rs` - command registration and app setup.
- `settings.rs` - storage root, case dir, index roots, LHOST, safe path joins.
- `cases.rs` - create, list and open cases, session read and write.
- `files.rs` - note read and write, image paste, wikilink, and image resolution.
- `index.rs` - FTS5 indexer, file watcher and query, splits notes into heading sections
- `rules.rs` - load bundled and user YAML rule packs, port-to-rule service map.
- `export.rs` - markdown bundle, pandoc PDF, canvas export.
- later: `scan.rs`, `intel.rs`, `archive.rs`, `refs.rs` for the v2 features

Frontend, `src/`:

- `store/` - Zustand stores: app, cases, canvas, intel, activity.
- `lib/` - `template.ts` (variable engine), `api.ts` (command bindings), `markdown.ts`
- `features/` - one folder per area: canvas, cases, commands, editor, search, report, settings, and later payloads, intel, dashboard

## Storage roots

Cases live under a data root. On a fresh install the data root defaults to the app's own data directory (`<config>/RedString/Cases`). Leaving `dataDir` empty insstead makes the data root `<vaultRoot>/<casesDir>`, with case note paths relative to the vault so an Obsidian vault and RedString share one tree. Either way, case paths are relative to the storage base.

## UI

Colours live as CSS custom properties in `:root`. `data-theme="light"` on the document root overrides them.

## Rule engine

Command rules are YAML. Bundled packs compile into the binary from `rules/*.yaml`. User-defined rules go into `<root>/RedString/rules/` and override a bundled rule by `id`.

A rule holds a command template with `{{variable}}` placeholders. Variables resolve in order: rule inputs the user edits, then canvas nodes assigned by role (attacker, pivot, target, dc), then case variables, then global settings. The engine supports defaults (`{{x|default:$LHOST}}`), a few filters (upper, b64, urlencode, pwsh_b64), and `when` conditions, so rules that do not apply to a host are greyed out with the reason shown. Each rule cites the `source` note it came from, so I can jump back in my notes to where the commands are explained.

<!-- TODO: Eventually I will need to convert the official notes into a summarized format that can be bundled with the app as an internal wiki, since I can't actually link to notes that other users may/may not have -->
