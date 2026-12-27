Plan: shared commands and storage → interactive terminal → project continuity → native extension → verification and release.

## MVP delivered

- Shared strict TypeScript registry, CLI and native VS Code views with workspace trust gating.
- Persistent command-only history, searchable keyboard menus, eight themes, procedural intro and optional private shortcut wrappers.
- Local JSON records, editable Markdown, Git observations, bounded text selection, recovery snapshots and consent-based portable handoff.
- Provider discovery, optional native executable launch, offline learning prompts and hackathon task lists.
- MIT documentation, workflow matrix, npm tarball and VSIX packaging.

## Windows verification

The landing page now includes light and dark procedural bee artwork, a source-install guide, 27 searchable command examples and a scripted tool-switching demonstration. The CLI reports recent project chat on supported tool and model changes. Separate native sessions keep their own history.

The current suite passed 42 tests, including command routing from the page and conversation continuity using local provider fixtures. Type checking, formatting and the production landing build passed. Playwright checks in Chromium, Firefox and WebKit covered widths from 320 to 1920 pixels, theme changes, navigation, motion controls, search and the demonstration. Clipboard and static fallback checks ran in Chromium. No live provider prompts or public deployment were involved.

Provider installation update: 18 tests passed. Copilot and OpenCode package metadata and the Ollama WinGet listing were checked. Installation tests used controlled PATH entries and a substitute installer. Live third-party installation and sign-in remain untested.

Guided setup update: 14 tests passed, including provider states, terminal colors and home-folder guards. Verified keyboard navigation from the blank prompt through Add an AI tool and Codex selection in an isolated terminal session. Sign-in remains provider-managed.

The redesigned six-second intro runs on every interactive launch with motion enabled. The bee appears at 400 ms. Windows terminal checks covered first-run onboarding, replay, early return to the prompt and exit. The current suite passes 11 tests including onboarding and frame bounds.

Node 22.23.2 and pnpm 12.29.0. Install, build, typecheck, formatting lint and 10 Node tests passed. Tested piped shell and interactive Tab, arrow selection, Enter and exit. Added regression coverage for prefixed Tab completion. Tested dashboard line bounds at 60, 80, 100, 120 and 160 columns.

Created ctxbee-0.1.0.tgz with npm pack using a workspace cache. Built ctxbee.vsix with vsce and ran the bundled CLI doctor from an isolated extraction after correcting the missing ignore module. Codex CMD wrapper detected. No remote publication.

## Remaining release work

- Exercise VS Code activation, real provider sign-in and launch, macOS and Linux CI. No live quota or authentication checks. The prompt is manually imported. Native launch is CLI-only.
- Add incremental indexing and deeper dependency analysis. Current bounded scans use simple import ranking and character estimates. Git subprocess failures can leave observations empty.
- Harden concurrent access, secret filtering and untrusted Git configuration handling. State is plaintext. Restore supports existing eligible files only. Read SECURITY.md before use.
- Expand animation states, live dashboard resizing, multiline editing and interactive learning. Current student features use deterministic prompts. Countdown updates when invoked.
- Shortcuts require PATH or shell setup. Parent shell aliases cannot be inspected directly. Lint currently covers formatting only. No automated VS Code host or terminal emulator suite.
