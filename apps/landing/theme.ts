const duration = 1450;
const intervals = 20;

// A single animated clip path avoids creating hundreds of elements over the page.
function honeycomb(x: number, y: number) {
  const width = innerWidth;
  const height = innerHeight;
  const radius = Math.max(30, Math.hypot(width, height) / 25);
  const pitch = Math.sqrt(3) * radius;
  const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  const cells: { cx: number; cy: number; delay: number }[] = [];
  const rowPitch = 1.5 * radius;
  const lastRow = (height + radius - y) / rowPitch;
  for (let row = Math.floor(-y / rowPitch); row <= lastRow; row++) {
    const cy = y + row * rowPitch;
    const origin = x + ((row % 2) * pitch) / 2;
    for (
      let cx = origin - Math.ceil(origin / pitch) * pitch;
      cx < width + pitch;
      cx += pitch
    ) {
      const delay = Math.min(1, Math.hypot(cx - x, cy - y) / reach);
      cells.push({ cx, cy, delay });
    }
  }

  // Keep the same path commands in every frame for continuous interpolation.
  return Array.from({ length: intervals + 1 }, (_, i) => {
    const progress = i / intervals;
    const path = cells
      .map(({ cx, cy, delay }) => {
        const t = Math.min(1, Math.max(0, (progress - delay * 0.56) / 0.44));
        // Ease each cell independently as the wave passes through it.
        const growth = t * t * (3 - 2 * t);
        // A slight overlap seals antialiasing seams once the cells meet.
        const r = (radius + 1.5) * growth;
        const dx = ((Math.sqrt(3) * r) / 2).toFixed(2);
        const dy = (r / 2).toFixed(2);
        const side = r.toFixed(2);
        return `M${cx.toFixed(2)} ${(cy - r).toFixed(2)}l${dx} ${dy}v${side}l-${dx} ${dy}l-${dx} -${dy}v-${side}Z`;
      })
      .join("");
    return { clipPath: "path('" + path + "')" };
  });
}

export function revealTheme(
  button: HTMLElement,
  apply: () => void,
  paused: boolean,
) {
  if (paused || !document.startViewTransition) {
    apply();
    return;
  }

  const rect = button.getBoundingClientRect();
  const transition = document.startViewTransition(apply);
  // Release the captured frame as soon as the user interacts with the page.
  const events = new AbortController();
  const interrupt = () => transition.skipTransition();
  for (const type of ["scroll", "pointerdown", "keydown"]) {
    window.addEventListener(type, interrupt, {
      passive: true,
      signal: events.signal,
    });
  }
  let wave: Animation | undefined;
  const cleanup = () => {
    events.abort();
    wave?.cancel();
  };
  transition.finished.then(cleanup, cleanup);

  transition.ready
    .then(() => {
      const frames = honeycomb(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
      );
      wave = document.documentElement.animate(frames, {
        duration,
        easing: "cubic-bezier(.33, .18, .62, 1)",
        pseudoElement: "::view-transition-new(root)",
      });
    })
    .catch(() => {
      // A second toggle or a tab change can interrupt the previous snapshot.
      transition.skipTransition();
    });
}
