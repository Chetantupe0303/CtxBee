# Contributing

Use pnpm 12 and Node 22.15+. Register commands in packages/commands.ts and implement behavior in packages/run.ts. Keep UI-specific code in apps. Include regression tests and update PROGRESS.md.

Run pnpm build, pnpm typecheck, pnpm lint, pnpm test and pnpm vsix. Lint currently checks Prettier formatting. Exercise the terminal in a disposable trusted project with an isolated CTXBEE_HOME.
