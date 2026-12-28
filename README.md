<h1 align="center">
  <img src="apps/landing/public/social.png" width="720" alt="CtxBee — One context. Every AI." />
</h1>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#try-a-switch">Try a switch</a> ·
  <a href="#commands">Commands</a> ·
  <a href="#vs-code">VS Code</a> ·
  <a href="#privacy">Privacy</a>
</p>

**CtxBee keeps one chat per project in your terminal.** Ask Codex for a plan, type `/next`, then ask Copilot to find the gaps. CtxBee includes the plan with your next approved prompt.

## Try a switch

**Can Copilot repeat a sentence you only told Codex?**

With [CtxBee installed](#install) and both tools signed in, run `ctxbee` in a trusted project. Enter one line at a time and wait for each reply.

| Step                | Type in CtxBee                                       |
| ------------------- | ---------------------------------------------------- |
| Pick the first tool | `/connect codex`                                     |
| Set the order       | `/priority codex copilot`                            |
| Tell Codex          | `Our empty cart says "No honey yet." Reply with OK.` |
| Switch to Copilot   | `/next`                                              |
| Ask Copilot         | `What exact text should an empty cart show?`         |

On the first request to each tool, review the destination and choose **Allow for session**. Switching with `/next` sends nothing. Before approving Copilot, choose **Preview conversation** to see what it will receive.

Look for **“No honey yet.”** in Copilot’s reply. Then try one more prompt.

```text
Write a test that checks for that message when I remove the last item.
```

## Install

You’ll need **Node.js 22.15+** and **pnpm 12**. Run these in your shell to build the CLI from source.

```sh
git clone https://github.com/Chetantupe0303/CtxBee.git
cd CtxBee
pnpm install --frozen-lockfile
pnpm build
npm pack
npm install -g ./ctxbee-0.1.0.tgz
```

Open a terminal in the project you want to work on and run `ctxbee`. Type `/ai` to see which tools CtxBee found.

| Tool           | Select it           | What it can do                               |
| -------------- | ------------------- | -------------------------------------------- |
| Codex          | `/connect codex`    | Chat and edit workspace files                |
| GitHub Copilot | `/connect copilot`  | Chat and edit files                          |
| OpenCode       | `/connect opencode` | Chat using your OpenCode permissions         |
| Ollama         | `/connect ollama`   | Chat with an installed model using text only |

**Missing a tool?** Type `/install` and review the global install command before approving it. Each tool manages its own sign-in, pricing and limits. Ollama needs a separate model download.

**Only have one tool?** Connect it and try `Suggest three edge cases for a shopping cart.` Then ask `Which one would you test first?`

## Commands

| I want to…                                    | Type in CtxBee |
| --------------------------------------------- | -------------- |
| Change project folders                        | `/open`        |
| Pick a specific tool                          | `/switch`      |
| Check the order and current selection         | `/priority`    |
| See recent prompts and replies                | `/chat`        |
| Clear this project’s chat after confirmation  | `/new`         |
| See what changed in Git                       | `/diff`        |
| Check tool paths and versions of Node and Git | `/doctor`      |
| Browse every command                          | `/help all`    |

<details>
<summary><strong>Switch between models or change the order</strong></summary>

```text
/priority codex copilot opencode ollama
```

The order applies to all projects. Each project remembers its own selection. `/next` skips tools it can’t launch and wraps around. A failed request or quota limit leaves the selection in place.

- To switch models within one tool, try `/priority codex:MODEL_A codex:MODEL_B` with your model IDs.
- For a tagged Ollama model, use `ollama:NAME:TAG`.
- Use `/priority edit` to reorder or `/priority clear` to remove the order.

</details>

<details>
<summary><strong>Save your work before a refactor</strong></summary>

1. Run `/save before-refactor` before making changes.
2. Use `/saves` to list checkpoints and `/undo` to preview a changed file.
3. Run `/restore` and confirm the file. CtxBee makes a recovery checkpoint first and leaves the Git index alone.

Restore covers eligible text files up to 128 KB that still exist. Use Git and separate backups for deleted files, binaries, ignored paths and larger files.

</details>

<details>
<summary><strong>Take project notes into Gemini CLI or Antigravity</strong></summary>

1. Run `/start`, then `/memory`. Edit the Markdown file above **Observed by CtxBee**.
2. Run `/sync` to refresh the notes and `/context` to preview the files. Use `/optimize Eco` for a smaller selection.
3. Run `/handoff gemini` or `/handoff antigravity`. Review the prompt, approve the export and paste the Markdown into the other tool.

Use `/resume` to export and optionally launch a connected tool, or `/launch` to open it directly. Messages in that separate session stay in the tool.

</details>

<details>
<summary><strong>Use the keyboard and customize your terminal</strong></summary>

- <kbd>Ctrl</kbd> + <kbd>K</kbd> opens the command menu. Type to filter, then press <kbd>Enter</kbd>.
- <kbd>Tab</kbd> completes a command. <kbd>Ctrl</kbd> + <kbd>R</kbd> shows command history.
- <kbd>Ctrl</kbd> + <kbd>C</kbd> cancels a running request. Check for partial edits with `/diff`.
- Use `/ask` before a prompt that looks like a command.
- Try `/theme` to change colors or `/intro` to replay the bee. Use `/settings reduced` to pause animations and `/settings normal` to bring them back.
- From your shell, run `ctxbee --no-animation` for one quiet session or `ctxbee shortcut set cb` to create a shortcut. Follow the printed PATH instructions.

</details>

## VS Code

From the CtxBee source folder, run these commands after installing the CLI.

```sh
pnpm vsix
code --install-extension ctxbee.vsix
```

Open a trusted local project. Click the bee in the Activity Bar or run **CtxBee: Open Terminal** from the Command Palette. The extension uses the first workspace folder and shares project data with the CLI.

## Privacy

CtxBee requires no account and collects no telemetry.

- **On disk** — CtxBee saves up to 12 completed exchanges per project in plain text under `~/.ctxbee` or `CTXBEE_HOME`. It trims long conversations.
- **In a request** — Once you approve a tool and model for the session, later prompts to it include recent chat automatically. Keep secrets out of prompts.
- **In your project** — `.ctxbeeignore` excludes files from CtxBee scans. Coding tools can still read and edit those files.
- **To clear data** — Use `/new` to clear chat and reset approvals, or `/privacy` to inspect or delete local records. Provider copies remain subject to each provider’s policies.

[Security](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Project status](PROGRESS.md) · [MIT License](LICENSE)
