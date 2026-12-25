# CtxBee
**One context. Every AI.**

Carry editable project notes, checkpoints and a reviewed context prompt between coding tools. Free MIT-licensed CLI and native VS Code extension. No account, telemetry or hosted service.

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

## First session

Press **Enter** to follow the suggestion at the prompt. From your home folder, CtxBee suggests your last project. Type **open** to pick a different folder. Type **menu** for more options or press **/** to browse all commands.

Your last AI tool carries over to projects without a saved choice. **launch** asks before opening the tool in your project. Sign in there if prompted. Use **resume** when you want to preview and export notes for manual import instead.

Typed commands appear in cyan, hints in gray, and responses in your terminal's default color. Use Ctrl+K for the complete command list.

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

Edit the Markdown path shown by memory. Keep your objective above the generated observations. Run sync after changes. Resume shows a preview for approval and exports a local Markdown prompt. Review the file and paste it into your chosen tool. No conversation history is imported. Launching a native executable requires separate approval. Windows script wrappers and VS Code use manual launch.

Use **Ctrl+K** or **/** to search commands, Tab to complete, Ctrl+R for command history, F1 for help and Escape to cancel. Type `theme` or `c theme`. Use `--plain`, `--no-color`, `--no-animation` or `settings reduced` for accessibility.

For external shortcuts, check your shell first with Get-Command, type or doskey /macros. Run `ctxbee shortcut enable` or `ctxbee shortcut set cb`. Append the printed bin folder to PATH or use the displayed session alias. Run `ctxbee shortcut disable` to remove the wrapper. No profile edits. Open selects a project for the current session only.

## Providers

Type **install** in CtxBee. Pick a tool, review the global install command, then choose **Install**. You can also run `ctxbee install copilot` or `ctxbee install opencode`. Missing tools in **connect** use the same confirmation. CtxBee uses npm for Copilot, OpenCode and Codex. Ollama uses WinGet on Windows and Homebrew on macOS. Other combinations require separate setup.

The installer downloads third-party code that may run installation scripts. It checks PATH before saving your selection. Sign in separately if prompted. Disconnect removes a selection without uninstalling software.

- [GitHub Copilot Free](https://docs.github.com/en/copilot/get-started/plans) offers a limited allowance for eligible accounts.
- [OpenCode](https://opencode.ai/) offers free models alongside paid options. Check model pricing before sending code.
- [Ollama](https://docs.ollama.com/faq) can run downloaded local models using your hardware. The installer does not download a model.

Install and authenticate separately using [Codex](https://developers.openai.com/codex/cli/), [Gemini CLI](https://geminicli.com/docs/), [Antigravity](https://antigravity.google/docs/getting-started/?app=antigravity&tab=cli) or [Ollama](https://docs.ollama.com/quickstart). Connect registers the executable. Check login, pricing and quotas directly in the provider. Offline mode blocks provider launch and update checks.

## Recovery and privacy

Run saves, undo to preview, then restore to choose one changed existing text file. Confirm to make a recovery checkpoint and replace that file. The Git index stays unchanged. Deleted files, ignored paths, binaries and files over 128 KB are outside restore coverage. Use Git and independent backups too.

See [security](SECURITY.md), [progress](PROGRESS.md) and [contributing](CONTRIBUTING.md).
