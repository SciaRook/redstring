# Contributing

Thanks for taking the time to contribute. This document covers how to set up the project, how to report problems, and the conventions we expect in commits and pull requests.

Before continuing, please read through our [code of conduct](CODE_OF_CONDUCT.md) on general rules to follow during your time here.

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

<!-- TODO: list exact versions of dependencies here -->

- <!-- TODO -->

### Setup

```sh
git clone <!-- TODO: repo url -->
cd redstring
<!-- TODO: install commands>
```

### Running the project

```sh
<!-- TODO: run command -->
```

### Running the tests

```sh
<!-- TODO: test command -->
```

Tests must pass locally before you open a pull request. CI runs the same suite, so a local failure is a guaranteed CI failure.

## Reporting bugs

**Do not open a public issue for security vulnerabilities.**

Read through our [security policy](SECURITY.md) for information on submitting reports.

For anything else, open an issue and include:
- What you expected to happen, and what happened instead.
- Minimal steps to reproduce
- Version, operating system, and any relevant configuration
- Relevant logs or stack traces, in a code block rather than a screenshot

Search existing issues first. A comment on an open issue is more useful than a duplicate.

## Proposing changes

For anything larger than a bug fix or a typo, open an issue to discuss the approach before you write code. This avoids work being rejected on direction after it is already finished.

Small, self-contained fixes can go straight to a pull request.

## Branching

Branch off `main` and keep one branch per logical change.

```sh
git switch -c <type/<short-description>
```

Use the same types as commit messages, for example:
- `feat/oauth-device-flow`
- `fix/null-pointer-on-import`
- `docs/clarify-setup-steps`

Keep your branch current by rebasing rather than merging `main` into it, so history stays linear:

```sh
git fetch origin
git rebase origin/main
```

## Before you commit

<!-- TODO: adjust to toolchain later -->
```sh
<!-- TODO: lint command -->
<!-- TODO: format command -->
<!-- TODO: test command -->
```

We use [pre-commit](https://pre-commit.com/) to run these automatically:

```sh
pre-commit install
```

## Commit message format

Refer to [the commit message docs](docs/commit-messages.md) for more information.

## Pull reqeusts

Before requesting review:
- [ ] Tests pass locally
- [ ] Linter and formatter pass
- [ ] New behaviour has tests
- [ ] Documentation is updated if behaviour changed
- [ ] Commits follow the format linked [here](docs/commit-messages.md)
- [ ] The branch is rebased on current `main`

In the description, explain what the change does and why, and link the issue it addresses. If there is visible behaviour change, show it either through output, a screenshot, or a before/after.

Open the PR as a draft if you want early feedback on an unfinished change.

### Review

<!-- TODO: adjust to a proper process with required approvals, CODEOWNERS, who merges -->

Expect at least one approving review before merge. Respond to comments rather than silently force-pushing over them. Reviews lose their place otherwise. Push fixes as new commits during review and squash at the end, or use `--fixup` as described above.

### Merging

<!-- TODO: state a merge strategy and delete any options here that won't apply in the project -->
We merge with <!-- squash/rebase/merge commit -->. The final commit message must follow the format above, so check it at the merge step. The PR title is often what ends up in history.

## Documentation

Documentation lives alongside the code it describes. If your change alters setup, configuration, or public behaviour, update the relevant docs in the same pull request. A `docs:` commit landing a week later rarely happens.