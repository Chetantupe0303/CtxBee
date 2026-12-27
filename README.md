# CtxBee
**One context. Every AI.**

Write development prompts in one terminal. Choose an order for your AI coding tools and models, then type `/next` to continue the same CtxBee conversation with another tool. Free MIT-licensed CLI and native VS Code extension. No CtxBee account, telemetry or hosted service.

## Install from source

Use Node 22.15+ and pnpm 12. From this checkout run

```sh
pnpm install --frozen-lockfile
pnpm build
npm pack
npm install -g ./ctxbee-0.1.0.tgz
pnpm vsix
code --install-extension ctxbee.vsix
```

Open a trusted project in your terminal and run `ctxbee`. In VS Code open the bee in the Activity Bar or use **CtxBee: Commands**. The extension uses the first local folder and shares data with the CLI.

## Develop from one terminal

Run `ctxbee` in a trusted project. Use `/open` to pick another folder. With both tools installed and signed in, enter the following lines one at a time inside CtxBee. Wait for each reply before continuing.

```text
/connect codex
/priority codex copilot
Inspect this project and propose a plan for a search box. Wait for my approval.
/next
Review that plan against the existing code. What tests would you add?
```

Use plain text for development requests. For a request that begins like a CtxBee command, type `/ask` followed by the request. Slash commands stay local. The first request to each tool or model in a project asks for session approval. Review the destination and recent chat before choosing **Allow for session**. Each tool runs one turn at a time in the project directory. Press Ctrl+C to interrupt an active turn. Check for partial edits afterwards.

- Direct chat supports Codex, Copilot, OpenCode and Ollama. Codex runs with workspace-write access. Copilot has file editing permission. Other tools follow their own configuration. Ollama receives text only and cannot directly edit files. Tool sign-in, available models and quotas remain provider-managed.
- `/chat` shows the project's recent conversation. Each new request automatically includes up to 12 completed turns, trimmed for length. These messages persist locally across restarts. Failed or cancelled turns are excluded. `/new` clears the saved chat after confirmation. See [security](SECURITY.md) for privacy details.
- `priority` shows your shared order and the current project's selection. Use `priority edit` to change the order or `priority clear` to remove it. Saving an order leaves the current selection in place.
- `next` advances once, skipping missing executables and manual-only wrappers. It starts at the first available entry if the current selection is outside the list and wraps at the end. Each project remembers its selection. CtxBee never advances on its own, including on a failed launch or quota error.
- `/launch` opens a separate native session after confirmation. Use this for native controls. CtxBee cannot capture that session or import conversations from other apps.
- To choose models, use `tool:model` entries, for example `priority codex:MODEL_A codex:MODEL_B gemini`. Replace the placeholders with model IDs available to your account. Omit the suffix to use the tool's default. Ollama asks for an installed model if omitted and accepts tagged names like `ollama:NAME:TAG`. For [OpenCode](https://opencode.ai/docs/models/) and [Antigravity](https://antigravity.google/docs/cli/reference/), use the model ID accepted by the tool's `--model` flag.

You can also run individual commands such as `ctxbee next` from your shell. Existing commands such as `connect` and `switch` still allow direct selection. Free-text requests are accepted only in the interactive CtxBee terminal.

## Terminal controls

- At an empty prompt, press **↓** to open the first menu item or **↑** to open the last. Move with the arrows, type to search, press **Enter** to choose or **Esc** to cancel. **/** followed by **Enter**, **Ctrl+K** and `menu` open the same list. Use `help all` for every command.
- While editing a command, **↑** and **↓** browse command history. Moving back to your draft restores the cursor too. **Ctrl+R** opens history directly. History stores command names only.
- Press any key to skip the six-second opening animation, or type `intro` to replay it. The small bee beside the prompt rests while you type. Use `ctxbee --no-animation` for one session or `settings reduced` to disable both animations until you run `settings normal`.

## Optional project memory and session controls

Press **Ctrl+C** once to clear your input or cancel a menu. Press it again within two seconds to exit. **Ctrl+D** exits immediately. When text is selected, Windows Terminal handles Ctrl+C as Copy. Enable **Settings → Interaction → Automatically copy selection to clipboard** in Windows Terminal to copy by dragging. This affects all tabs. For VS Code terminals, use the terminal.integrated.copyOnSelection setting.

```text
start
memory
connect codex
save before-refactor
optimize Eco
context
resume antigravity
```

Edit the Markdown path shown by memory. Keep your objective above the generated observations. Run sync after changes. Resume shows a preview for approval and exports a local Markdown prompt. Review the file and paste it into your chosen tool. No conversation history is imported. Launching a native executable requires separate approval. On Windows, CtxBee can use known npm entry points directly. Unsupported wrappers and the VS Code command panel use manual launch.

Use Tab to complete and F1 for help. Type `theme` or `c theme` to change colors. Use `--plain` or `--no-color` for a simpler display.

For external shortcuts, check your shell first with Get-Command, type or doskey /macros. Run `ctxbee shortcut enable` or `ctxbee shortcut set cb`. Append the printed bin folder to PATH or use the displayed session alias. Run `ctxbee shortcut disable` to remove the wrapper. No profile edits. Open selects a project for the current session only.

## Providers

Type **install** in CtxBee. Pick a tool, review the global install command, then choose **Install**. You can also run `ctxbee install copilot` or `ctxbee install opencode`. Missing tools in **connect** use the same confirmation. CtxBee uses npm for Copilot, OpenCode, Gemini and Codex. Ollama uses WinGet on Windows and Homebrew on macOS. On Windows x64 and ARM64, use ctxbee install agy or ctxbee install antigravity. CtxBee downloads the Google CLI, checks its SHA-512 digest against Google’s release manifest, and runs gy.exe install. Other combinations require separate setup.

The installer downloads third-party code that may run installation scripts. After installation, CtxBee runs the tool with --version before saving your selection. If a tool is already installed, install checks it and offers to reinstall it if the check fails. For custom npm prefixes outside PATH, CtxBee adds the executable directory for this session only. Add it to PATH for future sessions. Sign in separately if prompted. Disconnect removes a selection without uninstalling software.

- [GitHub Copilot Free](https://docs.github.com/en/copilot/get-started/plans) offers a limited allowance for eligible accounts.
- [OpenCode](https://opencode.ai/) offers free models alongside paid options. Check model pricing before sending code.
- [Ollama](https://docs.ollama.com/faq) can run downloaded local models using your hardware. The installer does not download a model.

Install and authenticate separately using [Codex](https://developers.openai.com/codex/cli/), [Gemini CLI](https://geminicli.com/docs/), [Antigravity](https://antigravity.google/docs/getting-started/?app=antigravity&tab=cli) or [Ollama](https://docs.ollama.com/quickstart). Connect registers the executable. Check login, pricing and quotas directly in the provider. Offline mode blocks provider launch and update checks.

## Recovery and privacy

Run saves, undo to preview, then restore to choose one changed existing text file. Confirm to make a recovery checkpoint and replace that file. The Git index stays unchanged. Deleted files, ignored paths, binaries and files over 128 KB are outside restore coverage. Use Git and independent backups too.

See [security](SECURITY.md), [progress](PROGRESS.md) and [contributing](CONTRIBUTING.md).
