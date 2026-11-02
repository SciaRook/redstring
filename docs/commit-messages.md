# Commit message format
If commit messages are new to you, read the [Conventional Commits specification](https://www.conventionalcommits.org/en/v1.0.0/). It is short, and this project follows it. For the reasoning behind it, [this article](https://medium.com/@iambonitheuri/the-art-of-writing-meaningful-git-commit-messages-a56887a4cb49) is a good companion read.

Commit messages saying "Misc tweaks" or "Added a few things" are not helpful. The person reading them is usually you, six months from now, trying to work out why a line exists.

<!-- TODO: Add commitlint to CI and mention it here, so people know these rules are enforced and will block merges -->

## Keep commits focused

One logical change per commit. Do not mix a refactor with a bug fix, or a formatting pass with a feature. If a commit needs the word "and" to describe it, it is probably two commits.

## Template

```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

## Types

Each concern has exactly one type. When two seem to fit, pick the more specific one.
| Type | Use for |
|---|---|
| `feat` | New features |
| `fix` | Bug fixes |
| `refactor` | Restructuring code without changing behaviour |
| `perf` | Changes made specifically to improve performance |
| `test` | Adding or correcting tests |
| `docs` | Documentation, including the README and code comments |
| `style` | Formatting only. For example, changes to whitespace, semicolons, import order |
| `build` | Build tooling, dependencies, and project version |
| `ci` | CI/CD pipeline configuration |
| `ops` | Infrastructure, deployment, backup, recovery |
| `chore` | Housekeeping that fits nowhere above, e.g. changes to `.gitignore` |
| `revert` | Reverting a previous commit |

Boundaries and clarifications needed for the above info:
- Dependency bumps are `build`, not `chore`
- Changes to pipeline *config* are `ci`. Changes to what the build *produces* are `build`
- Deploying or operating the running system is `ops`
- Adding tests for a new feature is `test`, even though the feature itself is `feat`

## Scopes

<!-- TODO: replace with real scopes for this repo later for `git log --grep` -->
Scope is the area of the codebase affected, not the type of change:
- `api`
- `auth`
- `cli`
- `db`

Omit the scope if a change spans several areas.

## Rules

- Limit the subject line to 72 characters, including the `type(scope):` prefix
- Use lowercase for the description
- Do not end the subject line with a period
- Use the imperative mood: the subject line should complete the sentence "If applied, this commit will ___"
- Separate the subject from the body with a blank line
- Wrap the body at 72 characters
- Use the body to explain what changed and why. The diff already shows how.

## Breaking changes

Mark a breaking change with a `!` before the colon, and explain the break in a `BREAKING CHANGE:` footer:

```
feat(api)!: drop support for v1 authentication token

v1 tokens have been deprecated since 2.3 and are no longer issued. Clients still presenting them received a silent downgrade, which masked integration bugs.

BREAKING CHANGE: v1 tokens are rejected with 401. Clients must migrate to v2 tokens. See docs/auth-migration.md
```

## Footers
- `Closes #123` or `Fixes #123`: close the issue when the PR merges
- `Refs #123`: references an issue without closing it
- `Co-authored by: Name <email>`: credit for pair or mob work
- `BREAKING CHANGE: <description>`: as above

## Examples

Good:

```
fix(db): retry connection on transient DNS failure

Pod restarts during a node drain occasionally resolved the primary before CoreDNS had updated, leaving the pool permanently empty. Retry three times with backoff before giving up.

Fixes #412
```

```
docs: clarify required Python version in setup steps
```

Not good, and why:

```
Fixed stuff                 <- no type, vague, past tense
feat: Added new endpoint.   <- past tense, capitalised, trailing '.'
chore: bump axios to 1.7.2  <- dependency bumps are `build`
feat(test): add unit tests  <- adding tests is `test`, not `feat`
```

## Cleaning up before you push

You are welcome to commit messily while you work:

```sh
git commit -m "wip"
```

Before pushing, tidy the history. To fix only the most recent commit:

```sh
git commit --amend
```

To reword, squash, reorder, or drop several commits:

```sh
git rebase -i origin/main
```

If you are fixing something in an earlier commit on your branch, mark the fix and let git squash it for you:

```sh
git commit --fixup <sha>
git rebase -i --autosquash origin/main
```

Only rewrite history on your own branches. Never rewrite `main`.