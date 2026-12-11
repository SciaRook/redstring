# Security policy

RedString is a local-first, offline desktop app for ethical-hacking engagement notes. It stores sensitive data on the user's own machine, encrypts credentials at rest with a key held in the operating system keychain, and runs its web UI under a strict content security policy. Security reports are taken seriously.

## Reporting a vulnerability

**Do not open a public issue, pull request, or discussion for a security vulnerability.** A public report gives attackers details before users have a fix.

Report privately through GitHub's private vulnerability reporting:

1. Go to the repository's **Security** tab.
2. Choose **Report a vulnerability** ([direct link](https://github.com/SciaRook/RedString/security/advisories/new)).
3. Fill in the advisory form.

This opens a private channel visible only to you and the maintainer.

## What to include

The more of this you provide, the faster the issue can be confirmed and fixed:

- The version, commit, or build affected.
- The type of issue, as best you can characterise it.
- Steps to reproduce, or a proof of concept.
- Configuration needed to trigger it, if it is not the default.
- What an attacker could achieve, and what access they would need first.
- Any workaround you have found.

An incomplete report is far better than no report.

## What to expect

This is a single-maintainer project, so timelines are best-effort:

| Stage | Target |
|---|---|
| Acknowledgement of your report | Within 5 working days |
| Initial assessment, with severity | Within 2 weeks |
| Progress updates | Every 2 weeks until resolved |

You will be told whether the report is considered a vulnerability, and why if not. If it is accepted, a disclosure timeline will be agreed with you.

## Disclosure

Coordinated disclosure is preferred. Please allow up to 90 days for a fix before disclosing publicly. If a fix will take longer, that will be communicated. When the fix is shipped, a GitHub security advisory is published describing the issue, the affected versions, and the fix. You will be credited by name or handle unless you prefer otherwise, say so when you report.

No bounties are paid on reported vulnerabilities.

## Supported versions

RedString is pre-1.0. Only the latest released version receives security fixes.

| Version | Supported |
|---|---|
| Latest release | Yes |
| Older releases | No |

## Scope

This policy covers the code in this repository.

Out of scope:

- Vulnerabilities in third-party dependencies, report those upstream. Do mention it here if RedString is exploitable because of one.
- Findings from automated scanners with no demonstrated impact.
- Social engineering and physical attacks.

## Safe harbour

No legal action will be pursued against anyone who reports in good faith under this policy, provided you:

- Do not access, modify, or delete data belonging to anyone else.
- Stop as soon as you have confirmed the vulnerability, and go no further than needed to demonstrate it.
- Give reasonable time to fix the issue before disclosing it.
