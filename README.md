# RedString

Offline desktop tool for OSCP PEN-200 study, labs, and exam.

Planned features:
- Isolated case workspaces with session persistence
- Full text search across every note, case, code block, and synced reference
- Manual network diagram editor
- Scan import for parsing nmap xml and gnmap into canvas host nodes
- Deterministic command generator driven by YAML rule packs
- Reverse shell and payoad generator with offline encoders
- Port driven next steps and service checklists on each host
- Credential vault, findings table, timestamped activity logs per case
- Exam dashboard with a points tracker and proof/report checklists
- OffSec-style report builder, with exporting to Markdown and PDF
- Local reference library that can clone open source pentest docs for offline search
- Light and dark themes, following your OS or set manually.

This tool is built to be exam-safe. It will never automatically scan, run exploits, or automate attacks, and it uses no AI models or LLMs.

## Requirements

- Rust stable with the MSVC toolchain, WebView2
- Node 20 or newer
- pandoc and xelatex for PDF exporting. Windows: `winget install JohnMacFarlane.Pandoc`. Kali: `apt install pandox texlive-xetex`


## Develop

```sh
npm install
npm run tauri dev
```

## Build

```sh
npm run tauri build
```

## Tests

```sh
npm run test
cd src-tauri && cargo test
```

## How RedString stores data

A case is placed in a user-defined root at `Cases/<name>/`

Settings, search indexes, and app state live in `%APPDATA%/RedString/`.

## Rule packs

Bundled packs are compiled into the binary from `rules/*.yaml`. Your own packs go in `<storage-root>/RedString/rules/`. A user rule with the same `id` overrides a bundled one.

## Report template

PDF export uses pandoc with xelatex. To use the Eisvogel template, drop `eisvogel.latex` at `<storage-root>/RedString/templates/eisvogel.latex`. Without it pandoc uses its default layout.