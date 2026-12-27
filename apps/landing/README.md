# CtxBee landing

From the repository root with Node 22.15+ and pnpm 12, run

```sh
pnpm install --frozen-lockfile
pnpm --filter @ctxbee/landing dev
pnpm --filter @ctxbee/landing build
pnpm --filter @ctxbee/landing preview
```

The static output is `apps/landing/dist`. Root CLI and VSIX builds use the separate root `dist`.

## Vercel

Import the existing repository. Set Root Directory to `apps/landing`, select Vite, and allow files outside the root directory for the workspace lockfile. Use pnpm 12, Node 22.15 or later, install with `pnpm install --frozen-lockfile`, build with `pnpm run build`, and set output to `dist`. No environment variables are required. Set an absolute social image URL in index.html once a canonical host exists.

## Maintenance

The quickstart uses the local package version from the root package.json. The first two blocks run in the shell from a source checkout. The separate command reference is for the interactive CtxBee prompt. Update examples.json when commands change. Run `pnpm test` at the root to check the examples against the CLI parser and exercise chat continuity.

Press / to search the reference. The switching example is a scripted conversation kept in the current page. It never connects to an AI tool. In CtxBee, switching changes the selected tool and the next approved request includes recent project chat. Separate native sessions do not share that transcript.

The hero uses cached Canvas 2D layers and theme-specific palettes. Press the bee to pulse its wings or pause with the motion control. Reduced motion starts paused. The two still images are transparent snapshots of the dark and light canvases for browsers without Canvas 2D.

The four tool icons come from [Lobe Icons](https://github.com/lobehub/lobe-icons) 1.107.0, distributed under the MIT license in public/tools/LICENSE.txt.
