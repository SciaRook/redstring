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