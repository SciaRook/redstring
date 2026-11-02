# Security policy

## Reporting a vulnerability

**Do not open a public issue, pull request, or discussion for a security vulnerability.** A public report gives attackers details before users have a fix.

Report privately, by either route:
- <!-- TODO: enable private vulnerability reporting in GitHub and link it here --> Use the repository's [Report a vulnerability](security/advisories/new) form
- Email <!-- TODO: security contact e.g. security@redstring.org MUST be a shared inbox not a personal address -->

<!-- TODO: publish a PGP key for encrypted reports, link it, and give the fingerprint here -->

## What to include
The more of this you provide, the faster we can confirm and fix:
- The version, commit, or deployment affected
- The type of issue, as best you can characterise it
- Steps to reproduce, or a proof of concept
- Configuration needed to trigger it, if it is not the default
- What an attacker could achieve, and what access they would need first
- Any workaround you have found

Send what you have. An incomplete report is far better than no report.

## What to expect

<!-- TODO: adjust these timings to what we can actually honour -->

| Stage | Target |
|---|---|
| Acknowledgement of your report | Within 3 working days |
| Initial assessment, with severity | Within 10 working days |
| Progress updates | Every 2 weeks until resolved |

We will tell you whether we consider the report a vulnerability, and why if we do not. If we accept it, we will agree a disclosure timeline with you.

## Disclosure

We follow coordinated disclosure. We ask that you give us <!-- TODO: e.g. 90 --> days to release a fix before disclosing publicly, and we will keep you informed throughout. If a fix will take longer, we will say so rather than go quiet.

When the fix ships we publish an advisory describing the issue, the affected versions, and the fix. We will credit you by name or handle unless you prefer otherwise, tell us which when you report.

We do not pay bounties on reported vulnerabilities.

## Supported versions

<!-- TODO: replace with an actual support window. Only list versions we will actually patch -->

| Version | Supported |
|---|---|
| < 1.0 | Yes |

## Scope

This policy covers the code in this repository:

Out of scope:
- <!-- TODO: our hosted services, if they have a separate policy, it must be linked here -->
- Vulnerabilities in third-party dependencies. Report those upstream. Tell us too if this project is exploitable because of one.
- Findings from automated scanners with no demonstrated impact.
- Social engineering, physical attacks, and denial of service through sheer volume of traffic.

## Safe harbour

We will not pursue or support legal action against anyone who reports in good faith under this policy, provided you:
- Do not access, modify, or delete data belonging to anyone else.
- Do not degrade the service for other users.
- Stop as soon as you have confirmed the vulnerability, and do not go further than needed to demonstrate it.
- Give us reasonable time to fix the issue before disclosing it.

<!-- TODO: Confirm this section against the NIS2 and CRA obligations that apply to this project (as well as the Belgian safe harbour laws for pentesters) and have it reviewed properly since safe harbour is a legal commitment -->
