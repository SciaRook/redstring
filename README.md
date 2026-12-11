<div align="center">

<img src="public/RedStringLogo.svg" alt="RedString logo" width="128" height="128" />

# RedString

**The ethical hacker's offline workbench.**

Case notes, a network map, a command generator, a credential and findings vault, and a report builder, all in one desktop app.

[![version](https://img.shields.io/badge/version-0.10.0-e23b3b)](CHANGELOG.md)
[![license](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)
[![status](https://img.shields.io/badge/status-alpha-orange)](#project-status)
[![platform](https://img.shields.io/badge/platform-Windows-informational)](#requirements)
[![built with Tauri](https://img.shields.io/badge/built%20with-Tauri-24C8DB?logo=tauri&logoColor=white)](https://tauri.app)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)

</div>

<div align="center"><img src="docs/images/hero.png" alt="RedString with a case open" width="900" /></div>

---

## What it is

RedString keeps everything you gather during a security assessment in one place: your notes, a map of the network, the credentials and findings you collect along the way, and the report you write at the end. It runs entirely on your machine. No cloud needed, no telemetry collected.

This tool was built with the OSCP exam in mind. RedString never exploits anything or runs attacks for you, and it has no AI or LLM integration anywhere. It just helps you stay organised while you do the work yourself. There's more on that in [docs/design.md](docs/design.md).

If you already keep notes in Obsidian, you can point RedString at your Obsidian vault in the settings and it will index your markdown files alongside everything else.

## What it does

Every engagement gets its own case folder, and you pick a case kind for it when you create it: a lab, an exam, an internal network, a forensics case, a Hack The Box box, an OSCP lab/exam, and so on. The case kind you choose shapes the dashboard and the views you start with.

The heart of a case is the network map, a canvas where each host is a typed node: Windows, Linux, a domain controller, a web or database server, a firewall, and many more. You draw the topology as you learn it, jot down ports and services, and change a node's type and status as you enumerate it further. If you'd rather not place hosts by hand, import an nmap XML, gnmap, or Nessus file and RedString drops them onto the canvas with their open ports already filled in.

Notes are written in plain Markdown with a live preview that can render wiki-links, note transclusion, Obsidian callouts, checklists, and pasted screenshots.

A command generator with built-in editable YAML rule packs turns host, port, and case variables into ready-to-run commands. A separate generator covers typical reverse shells and payloads, with encoders included.

Your loot lives in the intel vault. There are three parts to your intel vault you can fill in: A credentials store that's encrypted on disk, a findings vault, and a per-case activity log. For digital forensics cases, the intel vault includes a forensics timeline.

When it's time to write everything up, the report builder assembles an auto-generated report template with an optional cover page and auto-numbered figures, which you can export as Markdown or, with pandoc installed, as PDF, HTML, or DOCX. You may also use the Eisvogel template.

Alongside all of this, RedString can clone a handful of useful open-source reference repos so you can search them in-app without needing to be online. A handy search box covers both those references and every note across all your cases. The list of currently accessible reference repos are: PayloadsAllTheThings, InternalAllTheThings, GTFOBins, HackTricks.

Light and dark themes follow your OS or whatever you set by hand.

## Project status

RedString is pre-1.0 alpha software under active development, so expect rough edges and the odd breaking change between releases. It targets Windows today. Linux (and Kali) support is on the way.

## Requirements

Windows 11, where WebView2 ships by default. Windows 10 works too once the WebView2 runtime is installed.

Exporting a report to PDF is the only feature with extra dependencies. It needs [pandoc](https://pandoc.org) and a LaTeX engine with `xelatex`. On Windows that's `winget install JohnMacFarlane.Pandoc` plus a TeX distribution such as MiKTeX. On Debian or Kali it's `apt install pandoc texlive-xetex`. Markdown export works out of the box.

## Install

Download the latest installer from the [Releases](https://github.com/SciaRook/RedString/releases) page and run it.

## Build from source

You'll need [Rust](https://www.rust-lang.org/tools/install) (stable, MSVC toolchain on Windows) and [Node.js 20+](https://nodejs.org). The [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) cover the system packages.

```sh
git clone https://github.com/SciaRook/RedString.git
cd redstring
npm install

npm run tauri dev
npm run tauri build
```

To run the tests:

```sh
npm test                    # frontend via Vitest
cd src-tauri && cargo test  # backend via Cargo
```

## How RedString stores your data

Everything a case contains (your notes, the network diagram, credentials, findings, and images) sits in a plain folder at `<data-root>/Cases/<name>/` as Markdown and JSON you can back up, move, or read without RedString. By default the data root is RedString's own app-data directory, but you can point it at an Obsidian vault instead so the two share one tree. App settings and the search index stay under `%APPDATA%/RedString/`.

Credentials stay encrypted on disk, the key for them stays in the Windows Credential Manager (or your platform's keychain). See [docs/privacy.md](docs/privacy.md) and [docs/data-model.md](docs/data-model.md) for the full picture.

## Documentation

The [`docs/`](docs/) folder contains more information. [Getting started](docs/getting-started.md) walks you through installing and creating your first case. The user guide covers [cases](docs/cases.md), the [network map and scan import](docs/canvas.md), [notes](docs/notes.md), [commands](docs/commands.md), [payloads](docs/payloads.md), the [intel vault](docs/intel.md), [reports](docs/reports.md), the [dashboard and views](docs/views.md), [references](docs/references.md), [search](docs/search.md), and [settings](docs/settings.md). If you want to write your own command rules, start with [rule-pack authoring](docs/rule-packs.md). And if you're here for the internals, see [design and architecture](docs/design.md), the [data model](docs/data-model.md), and [security and privacy](docs/security.md).

## Contributing

Issues and pull requests are welcome. Have a look at [CONTRIBUTING.md](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md) first. For anything security-related, follow the [security policy](SECURITY.md) rather than opening a public issue.

## License

[Apache License 2.0](LICENSE).
