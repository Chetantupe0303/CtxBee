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

The ASCII bee uses cached Canvas 2D layers. Hover, tap or focus the bee and press Enter to open the 4× magnifier. The glass measures 2.5 CSS cm across. Drag on the bee after tapping or use the arrow keys to explore. Escape dismisses the lens. Press M with the bee focused to toggle motion. Both animations respect the system reduced-motion setting and stop when out of view. The two still images are transparent snapshots of the dark and light canvases for browsers without Canvas 2D.

The theme button reveals the new palette in a honeycomb wave using the View Transition API. The bee keeps its cached glyphs and changes color with a CSS filter. Reduced motion skips the wave. Scrolling, clicking or pressing a key ends it immediately.

The setup dialog assembles the brand SVG from particles over seven seconds. The controls work immediately, and closing the dialog stops the animation.

As you scroll, the opening stays pinned and fades behind the demo and commands. Both sections ease into focus on their first appearance. Reduced motion skips the scroll effects and displays the finished setup logo immediately.

The particle field uses the simplex dithering shader from [Paper Shaders](https://shaders.paper.design) with a static CSS fallback for browsers without WebGL 2. The package license and notice ship in public/paper-shaders.

The four tool icons come from [Lobe Icons](https://github.com/lobehub/lobe-icons) 1.107.0, distributed under the MIT license in public/tools/LICENSE.txt.
