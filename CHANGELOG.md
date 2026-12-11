# Changelog

All notable changes to RedString are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- PDF reports now use the Eisvogel template's modern bundled layout by default. You can still override it with your own `eisvogel.latex` under `RedString/templates/`.
- With the cover on, a report now opens with a proper title page, followed by the contents on their own page, then the body. Previously the contents came before the cover.

### Fixed
- Exporting a report to PDF, HTML or DOCX no longer fails when a note or finding contains a backslash, such as a Windows path or a domain account.
- Long commands and code blocks in a PDF report now wrap instead of running off the page and being cut off.
- Screenshots in a PDF report are now centred, and no longer carry an ugly-looking caption.
- A long account name in the report's credentials table now wraps inside its column instead of overflowing into the next one.

## [0.10.0] - 2026-12-10

### Added
- A modernized README and a complete `docs/` guide covering every feature, the data model, and the architecture.
- Every generated report now ends with RedString's watermark.
- You can now drag header tabs to reorder them.
- An overflowing tab bar now gets a special red positional indicator, and has sideways scrolling.
- You can change a node's type from its inspector. Useful for machines that have not been enumerated yet.
- The workspace now fits the engagement. Each methodology shows only the tools that suit it, in a sensible order.
- Forensics cases get a dedicated Timeline view for reconstructing an incident. Add each event with the system and the source artefact it came from, read oldest-first, and it drops straight into the forensic report.
- Forensics cases get a chain-of-custody register for logging each exhibit: where it was acquired, by whom, its integrity hash, and where it is stored.
- Red team cases get an Objectives board for tracking the operation's goals by status, flagging the crown jewels, and recording how each was achieved, with an achieved/primary summary and outcome table fed into the red-team report.
- A new case now opens on its methodology's most useful view, for example a Forensics case will open on its evidence register, a Red Team case will open on its objectives menu, and Exam/Lab cases open on the dashboard.
- Network, web app, red team, and forensics cases get a per-methodology checklist. This includes the standard coverage stages for those engagement types.
- Each kind of node has its own details in the inspector: a domain user's SID, groups, SPNs and whether it is AS-REP roastable, a router's interfaces and routes, a container's mounts and whether it is privileged, a Kubernetes cluster's API server and service account, and more. Every field shows an example of what goes in it, and secrets like SNMP communities and service account tokens are masked by default.
- Node details now work across the app. Each node shows its key details and raised flags on the canvas.
- Commands can now use defined node details, like `{{dc.netbios}}` or `{{target.url}}`.
- Search can now find nodes by any of their details, such as a SID or a route.
- The report generator now has a new Host Details section.
- A new Edges toolbox lets you drop and drag waypoint pins on node connections.
- Drag a connection's label along its line to reposition it, and double-click to re-centre it.
- The findings library picker is now fully keyboard-navigable, with arrow keys to move and Enter to insert, and its search matches finding descriptions as well as titles and identifiers.
- Wiki-links in notes now open that note in a new tab, and a link to a note that doesn't exist is shown dimmed.
- Note previews now render task lists as checkboxes and Obsidian callouts as coloured boxes.
- Embedding a note with a wikilink now shows that note's content inline in the preview, including nested embeds. A circular embed is shown as a placeholder instead of looping.
- The note editor's find/replace panel now matches the app's styling.
- Each credential's username or secret has a button that lets you copy it directly to the clipboard.

### Changed
- The credential vault's "Works on" column now lists only the hosts a credential works on as compact chips, with a "+ host" dropdown menu to add more.
- Long host names in the credentials vault are now truncated. The full name shows on hover.
- The findings and credentials vault headers now stay pinned at the top while you scroll the list.
- The node inspector only shows what applies to each kind of node. Network devices skip the OS and domain, your own attacker machine skips status and credentials, and a domain user shows just its account details.
- Credentials now stay exclusively inside the credentials vault.
- A node's inspector can list the saved credentials that work on it, link to them from the vault or add them, and lets you pick the credential that the command generator inserts for username and password values.
- The vault's "Works on" column, the report's credentials appendix and the exports section names hosts by hostname or label, and can now include domain accounts and hosts without an IP address.
- The canvas now stays encrypted on your disk, since node details can hold secrets as well.
- Note and command nodes now have only a single fixed connection point on each side.
- The built-in report templates have been rewritten to a professional standard. The OSCP exam report now follows the exam's methodology-and-proof structure and omits the CVSS tables that don't appl. The internal, web-app, red-team and generic reports have sharper sections and their detailed findings are turned on by default.
- Findings now have an Impact field, shown in the report between the description and remediation.
- The professional report executive summaries now carry an automatic findings-by-severity count.
- The target note template now follows a proper OSCP walkthrough.
- The note markdown preview has been restyled from the ground up, with readable typography and spacing, a clear heading scale, inline-code chips, styled code blocks, lists, blockquotes, and tables with shaded headers, zebra rows and horizontal scrolling, for both light and dark modes.

### Fixed
- A node's hostname now shows on the canvas.
- Report tables no longer break when a value contains a `|` or a line break.
- A generated block used twice in one report section is now filled in both places.
- A `$` in a value, such as a password, no longer garbles the credentials appendix.
- A damaged case file is no longer replaced with an empty one. The case shows an error, leaves the file untouched, and doesn't save over that part until it is fixed.
- The dashboards show "Loading…" instead of a generic text key while they load.
- A failed save is no longer silent. A message names what couldn't be saved, and the status bar lists it until a later save works.
- An edit made while a case is still opening can no longer replace a file that hasn't finished loading.
- Restoring a snapshot over the open case now refreshes every view, including open notes, instead of only the canvas, credentials, findings and activity log.
- Pasting an image into a note, adding a screenshot to a finding or picking a report logo now says so when the image can't be saved.
- A corrupt master key in the system keychain is reported as a clear error instead of crashing the app.
- Long operations such as generating a report, taking or restoring a snapshot, exporting a case, importing a scan and syncing a reference source no longer freeze the window while they run.
- External links in notes, reports and references now open in your system web browser instead of taking over the app window.
- In dark mode, markdown links are no longer dark purple, and selected text is now clearly highlighted in both the editor and the preview.
- The note preview no longer jumps to the top as you type.
- The activity log now shows entry times in your local timezone.
- A host node with a long list of ports now displays them on multiple lines instead of one long line.
- Hosts entered when creating a case now appear as nodes on the canvas, instead of creating a separate note for each one. A button in a host's inspector creates (or opens) that host's note from the target template when you want it.
- Images embedded in Obsidian vault notes now show in the note preview. The webview is allowed to read the vault, and attachments resolve against the vault root.

## [0.9.0] - 2026-11-24

### Added
- Expanded the built-in findings library from 5 to ~40 templates covering the OWASP Top 10, Active Directory, and network issues.
- Added 16 Active Directory attack commands: LLMNR/NBT-NS poisoning and NTLM relay, mitm6, authentication coercion, AD CS abuse (ESC1 and shadow credentials), DCSync, ACL abuse, delegation (RBCD and constrained), LAPS read, and machine-account creation.
- Added a LOLBins payload group for Windows: download-and-run via mshta, regsvr32, msiexec, wmic, bitsadmin, cmstp and PowerShell.
- Service next-steps now cover Redis, MongoDB, VNC, Oracle, Elasticsearch, IMAP, POP3, IPMI and alternate HTTP ports, with matching enumeration commands.
- More privilege-escalation commands: Windows (AlwaysInstallElevated, autologon and stored credentials, SeBackupPrivilege SAM dump, DLL-hijack PATH scan) and Linux (kernel exploit search, NFS no_root_squash, docker group, sudo LD_PRELOAD, PATH hijack, SSH key hunt).
- Added a Cloud command category for Azure/Entra ID, AWS and GCP enumeration (az, roadrecon, ScoutSuite, aws and gcloud).
- The Ctrl/Cmd + K palette is now a launcher: jump to any view, case, host, finding or credential, or run New case and Settings, alongside the note search.
- Log activity at a custom date or time, not just now: toggle a date picker, a time picker, or both when adding an entry.
- Keyboard shortcuts: Ctrl/Cmd + 1-9 to jump to an item on the sidebar, Ctrl/Cmd + W to close the current tab, Ctrl/Cmd + Tab to cycle open tabs.
- Add screenshots to a finding by pasting from the clipboard while editing it, or dragging an image onto the evidence area.
- Rename or delete a note from the Explorer.
- First-run screen now offers to create your first case, or load a ready-made sample case with a populated canvas, findings, credentials and a note to explore.
- Add image nodes to the canvas: pick from the node library, paste a screenshot, or drag an image file onto the canvas. Image nodes are resizable.
- Export the canvas as a PNG or JPG image from the canvas toolbar.
- Restore a case from one of its snapshots, either in place (the current state is backed up first) or into a new case so the current one is kept.
- A node's note can be shown directly on the canvas or kept hidden, with a toggle in the inspector.
- The activity log now fills itself from real events. A host reaching user or root access, an imported scan, and a cracked hash are filled in automatically from their respective views.
- Import credentials in bulk: paste secretsdump output or user:password lines straight into the vault instead of typing each row.
- Paste a hashcat potfile into the vault import to fill in the cracked password on every matching captured hash.
- The vault import now cracks hashes pasted in the same block as their potfile, and says when a potfile line matches no captured hash instead of doing nothing silently.
- Select several canvas nodes (Ctrl/Shift-click each, or Shift-drag a box) and set their status or colour, or delete them, all at once.
- Find on the canvas: type in the toolbar search to light up hosts matching a search query.
- A toggleable canvas legend shows what each host status colour means.
- The start-up screen shows a spinner while the app loads.
- Three new canvas node types for virtualised targets: Container, Kubernetes, and ESXi host.

### Changed
- New-case targets now accept CIDR ranges and URLs, not just hostnames and IPs. Each still seeds a scope note, with a path-safe filename.
- Internal: added the missing 40px spacing token and put the note editor's font on the type scale. No visible change beyond a hair more editor text size.
- Copying a command or payload no longer adds an activity-log entry. Inserting one into a note still logs it.
- The findings, credentials and activity views now show a designed empty state with an icon and a next step instead of a bare line.
- Canvas nodes now have a subtle shadow and lift slightly when you hover them, so they read as cards above the grid.
- Search and indexing no longer need an Obsidian vault. Your case notes are always indexed and searchable; vault notes are added on top when a vault is set.
- The findings library picker is now searchable. Type to filter the built-in templates by title or CWE instead of scrolling the whole list.
- Credential secrets are now masked by default in the vault, with a show/hide toggle.
- The password field in the canvas node inspector is now masked by default, with a show/hide toggle.
- New cases seed a short scratch note for rough observations instead of a 00-overview note that duplicated the report. The report already covers scope, credentials and timeline.
- Domain user nodes show account fields (user, password, NT hash, domain) in the inspector instead of machine fields like address, OS and ports.
- The Engagement view now sits near the top of the rail, just under Dashboard, since it is set early in a case.
- Credential "Works on" chips show the hostname alongside the IP when a host has one.
- The Commands filter and the Payloads group and scroll position are remembered across tab switches, so you return to where you were.
- Note and command nodes no longer show a redundant second notes field in the inspector, or interface and ingress/egress markers on their connection points. They stay connectable.
- Fixed the Intel, Commands, and Payloads views starting too short and clipping their content.
- Toasts now show success, warning, and error states with a matching colour and icon, slide-in animation, and can be dismissed.
- Copying commands no longer logs them as "ran command [x]".
- Secondary text that was too faint to read now meets the accessibility contrast standard.
- Internal: font sizes use the type-scale tokens instead of hard values.
- Internal: moved repeated Settings panel inline styles onto design-system classes.
- Reverse shell and file-transfer commands are now only in the Payload Generator instead of being duplicated in the command catalog.

### Fixed
- The note preview no longer jumps to the top as you type, and now follows the editor's scroll position in split view.
- Image nodes on the canvas are no longer counted as machines on the dashboard, in the status bar or in the report.
- Credentials, findings and the activity log are now strictly per case. Switching cases could briefly show, and let you edit into, the previous case's data before the new case finished loading.
- A case folder added to or removed from the data directory outside the app now updates the sidebar straight away, without a restart.
- Corrected three reverse-shell payloads (bash read-line, Ruby, socat) that were malformed and failed when run.
- The node inspector's open-ports field no longer eats the comma as you type, so you can enter several ports in one go, and the suggested next steps update live as you add them.
- A node added from the node library now shows the selection border right away, matching a clicked node.
- The node inspector's user and password fields now stack instead of sitting side by side, so the password no longer overflows and forces a horizontal scrollbar.
- Dashboard report-completeness checkboxes now line up with their labels.
- The Overflow tool no longer gives each section its own scrollbar on small windows; the whole view scrolls as one.

## [0.8.0] - 2026-11-17

### Added
- Canvas connections can be routed as curved, straight, bent or 'microchip' paths, per connection.
- Set a default edge routing globally, and per-connection type in Settings. Individual connection routing overrides both of these settings.
- Nodes grow connection points as they are wires. Parallel connections can attach to their own dot instead of overlapping.
- Drag either end of a connection onto another dot to reroute it without redrawing.
- Name a connection dot with an interface and mark it ingress or egress.
- The canvas zoom and fit controls now follow the app theme.
- Add resizable subnet group containers to the canvas from the toolbar.
- Drop a host node inside a subnet node to make it part of that group. It moves and gets deleted with the subnet, dragging it out of a subnet detaches it.
- The canvas remembers each case's pan and zoom and restores it when the case is reopened.
- A searchable node library with more new node types: Switches, VPN gateways, jump hosts, cloud resources, wireless APs, file shares, mail servers, AD Certificate Services and domain users.
- Add a node by clicking it in the node library or dragging it onto the canvas.
- Commands can reference captured credentials from the vault with cred tokens, for example {{cred.administrator.hash}}. The command panel lists the available credential tokens.
- Copying or inserting a command, or copying or inserting a payload, is recorded in the activity log automatically.
- Credentials carry more depth: a hash format, a link to the hash a password was cracked from, and capture metadata (how and when). Hash credentials expose their NT and LM halves as cred tokens ({{cred.user.ntlm}}) for pass-the-hash.
- A startup loading screen that shows what the app is loading, and shows a retry if startup fails.
- Scan import reads Nessus .nessus files, adding their hosts to the canvas and their vulnerabilities to the findings vault.
- A Cracking menu turns password patterns like !{{PASS}}$1234 into a hashcat rule file, previews each rule against a sample word, and builds the hashcat command with the mode set from a captured hash.
- More payloads: OpenSSL, awk, telnet, busybox reverse shells. Also added language-native binds and extra msfvenom formats, as well as new Webshell and File transfer groups.
- A hex encoder is available in the payload generator.
- An Overflow menu for stack buffer-overflow work, with cyclic pattern creation and offset finder, bad-character arrays, a fuzzer and exploit skeleton, and the msfvenom shellcode command, sharing offset and bad-char state across stages.

### Changed
- Double-clicking the canvas no longer adds a host.
- The notes index now builds on a background thread at startup.
- The OSCP dashboard reflects OffSec's new scaled scoring system. Points will track completion toward a total rather than a fixed 70-point pass line.
- The frontend now talks to the backend through generated, type-checked bindings, hardening the IPC boundary.

### Fixed
- Subnet containers are legible in dark mode and no longer hide the hosts inside them on the minimap.

## [0.7.0] - 2026-11-15

### Added
- Findings can record a CWE, a CVE, references and remediation guidance, and the report can include a detailed findings section.
- Findings can carry a CVSS v3.1 base vector with its score computed in the app.
- Findings link to one or more host nodes from the canvas instead of a free-text host name.
- Attach captioned screenshots to a finding and render them in the report under that finding.
- Insert a finding from a library of common templates.
- Optional report cover page with a logo, classification label and subtitle.
- Export the report as HTML or DOCX in addition to Markdown and PDF.
- Export case data as structured JSON or per-table CSV files.
- Redact credential secrets in every export with a per-case toggle.
- The dashboard shows a severity breakdown bar with a count per severity above the findings list.
- Report templates for Hack The Box, labs, internal network pentests, web app tests, forensics cases, and red team ops are now available.

### Fixed
- Report section edits, reordering, and show/hide choices now persist with the case instead of being discarded when the report is reopened.


## [0.6.0] - 2026-11-13

### Added
- Interface localization. Every screen now draws its text from a translation catalogue, with a language picker in Settings. English only, for now. More languages will be added as catalogues.

### Changed
- Interface has been restyled onto a shared design-token system. The UI now appears much more dense.

### Fixed
- Pills and chips that rendered with a broken corner radius now display correctly.


## [0.5.0] - 2026-11-12

### Added
- Engagement types are now a built-in methodology registry: OSCP, HTB, lab, internal network, web app, forensics, red team, generic. These are shown when creating a new case.
- A neutral dashboard for non-OSCP engagement types.
- The report boilerplate, title and filename now follow an engagement's methodology.
- Per-case engagement metadata can be added.

### Changed
- The scoring dashboard's content and report checklist now come from the engagement's methodology.


## [0.4.0] - 2026-11-11

### Added
- Light theme and a system/light/dark switcher in Settings.
- Visible keyboard-focus rings throughout the UI.
- Reduced-motion support.
- Full keyboard operability of the sidebar and tabs, landmark roles, and accessible names on icon-only buttons.
- New-case and search dialogs are now proper modal dialogs: Escape closes them, focus stays within while open and returns to where it was on close.
- The Engagement view now sits right after Dashboard in the sidebar.
- The report's Host Details section now groups hosts by category instead of one flat list.

### Fixed
- Undo in a freshly opened note no longer erases the note.
- Rendered markdown code blocks now follow the light/dark theme instead of staying dark.
- New-case targets entered one per line are parsed correctly, and the validation message is properly styled.

## [0.3.0] - 2026-11-10

### Added
- Export all cases to a single zip file via Settings.
- Delete all cases via Settings.

### Removed
- The unused stored email field.

### Fixed
- In-note images now render when cases are stored outside an Obsidian vault.
- The report export directory now defaults to the cases folder under the data root.

### Security
- Enforce a strict Content Security Policy that restricts the webview to the application's own resources.
- Confined the asset protocol to the active data root. The webview can no longer read arbitrary files under the home or documents directory.
- Validate reference reads and report export filenames with a path-guard that rejects traversal and absolute paths.
- Encrypt recorded credentials at rest with XChaCha20-Poly1305. Existing credential files migrate to encrypted form on the next save.
- Only run a user-configured pandoc path when it is an absolute, existing file, otherwise fall back to system pandoc.


## [0.2.0] - 2026-11-09

### Added
- Apache 2.0 license.
- Package metadata: description, license, repository, homepage and bugs fields.
- Product name "RedString".Delete a case from the sidebar.

- - Optional data directory to store cases independently of an obsidian vault

### Fixed
- New cases now seed a valid `canvas.json`. The old seed contained malformed JSON that fell back to an empty canvas.
- Removed the hardcoded personal default vault path. Fresh installs now store cases in the app data directory.


[Unreleased]: https://github.com/SciaRook/redstring/compare/v0.10.0...HEAD
[0.10.0]: https://github.com/SciaRook/redstring/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/SciaRook/redstring/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/SciaRook/redstring/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/SciaRook/redstring/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/SciaRook/redstring/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/SciaRook/redstring/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/SciaRook/redstring/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/SciaRook/redstring/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/SciaRook/redstring/releases/tag/v0.2.0
