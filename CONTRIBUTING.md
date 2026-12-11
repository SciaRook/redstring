# Contributing

Thanks for taking the time to contribute. This document covers how to set up the project, how to report problems, and the conventions expected in commits and pull requests.

Before continuing, please read the [code of conduct](CODE_OF_CONDUCT.md).

## Table of contents

- [Getting started](#getting-started)
- [Reporting bugs](#reporting-bugs)
- [Proposing changes](#proposing-changes)
- [Branching](#branching)
- [Before you commit](#before-you-commit)
- [Commit message format](#commit-message-format)
- [Pull requests](#pull-requests)
- [Documentation](#documentation)

## Getting started

### Prerequisites

RedString is a Tauri v2 app: a Rust backend and a React/TypeScript frontend.

- Rust (stable). On Windows, the MSVC toolchain and [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) (preinstalled on Windows 11).
- Node.js 20 or newer, with npm.
- pandoc and a LaTeX engine. This is for exporting reports to PDF. Windows: `winget install JohnMacFarlane.Pandoc` and a TeX distribution such as MiKTeX. Debian/Kali: `apt install pandoc texlive-xetex`.

See the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for platform-specific system packages.

### Setup

```sh
git clone https://github.com/SciaRook/RedString.git
cd redstring
npm install
```

### Running the project

```sh
npm run tauri dev
```

This builds the Rust backend and starts a Vite dev server for hot reload. The first run compiles the Rust crate and takes a few minutes.

### Running the tests

```sh
npm test                      # frontend (via Vitest)
cd src-tauri && cargo test    # backend
```

There is no test suite in our CI. The only automated check is a weekly and per-PR supply-chain audit (`.github/workflows/audit.yml`). Run all tests locally before you push.

## Reporting bugs

**Do not open a public issue for security vulnerabilities.** Read the [security policy](SECURITY.md) for how to report those privately.

For anything else, open an issue and include:

- What you expected to happen, and what happened instead.
- Minimal steps to reproduce.
- Your RedString version, operating system, and any relevant configuration.
- Relevant logs or stack traces, in a code block rather than a screenshot.

Search existing issues first. A comment on an open issue is more useful than a duplicate.

## Proposing changes

For anything larger than a bug fix or a typo, open an issue to discuss the approach with maintainers before you write code. This avoids work being rejected on direction after it is already finished.

Small, self-contained fixes can go straight to a pull request.

RedString follows a hard design rule that it never scans, exploits, or automates attacks, and uses no AI or LLM software integration. RedString's focus is to be a supplementary assistant tool for offensive security learning, as well as a way for people working with manual testing methodologies to organise cases and notes and generate commands. Anything that reaches out to a target is out of scope by design. See [docs/design.md](docs/design.md).

## Branching

Branch off `main` and keep one branch per logical change.

```sh
git switch -c <type>/<short-description>
```

Use the same types as commit messages, for example:

- `feat/scan-import-gnmap`
- `fix/activity-log-timezone`
- `docs/clarify-setup-steps`

Keep your branch current by rebasing rather than merging `main` into it, so history stays linear:

```sh
git fetch origin
git rebase origin/main
```

## Before you commit

Run the following checks:

```sh
npm run build     # TypeScript type-check + Vite build
npm test          # frontend tests

cd src-tauri
cargo fmt --check # formatting
cargo clippy      # lints
cargo test        # backend tests
```

The TypeScript build runs under `strict` with `noUncheckedIndexedAccess` and `noUnusedLocals` Any type error fails the build.

## Commit message format

This project follows Conventional Commits. See [docs/commit-messages.md](docs/commit-messages.md) for the full format, the type list, and examples.

## Pull requests

Before requesting review:

- [ ] `npm run build` passes.
- [ ] `npm test` and `cargo test` pass.
- [ ] `cargo fmt --check` and `cargo clippy` are clean.
- [ ] New behaviour has tests.
- [ ] Documentation is updated if behaviour changed.
- [ ] Commits follow the [commit format](docs/commit-messages.md).
- [ ] The branch is rebased on current `main`.

In the description, explain what the change does and why, and link the issue it addresses. If there is a visible behaviour change, show it with output, a screenshot, or a before/after.

Open the PR as a draft if you want early feedback on an unfinished change.

### Review and merging

RedString is maintained by one person, so expect to wait some time before a review. Respond to comments rather than silently force-pushing over them. Push fixes as new commits during review. Pull requests are merged with a linear history. The final commit message must follow the commit format above.

## Documentation

Documentation lives alongside the code it describes, under [`docs/`](docs/). If your change alters setup, configuration, or user-visible behaviour, update the relevant docs in the same pull request. Pull requests of this kind without a `docs:` commit will probably not pass a review.
