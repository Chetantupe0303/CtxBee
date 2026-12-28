const particleDuration = 7000;

export function setupMotion(dialog: HTMLDialogElement, logo: HTMLImageElement) {
  const panel = dialog.querySelector<HTMLElement>(".setup-panel")!;
  const sparks = dialog.querySelector<HTMLElement>(".setup-sparks")!;
  const mark = dialog.querySelector<HTMLCanvasElement>("#setup-mark")!;
  const ctx = mark.getContext("2d");
  const dots: { x: number; y: number; angle: number; distance: number }[] = [];
  let frame = 0;
  let entrance: Animation | undefined;

  // Sample the existing brand mark once. Each pixel gets its own curved path.
  function sample() {
    if (!ctx || !logo.naturalWidth || dots.length) return;
    const size = 28;
    ctx.drawImage(logo, 0, 0, size, size);
    const pixels = ctx.getImageData(0, 0, size, size).data;
    for (let i = 0; i < size * size; i++) {
      if (pixels[4 * i + 3] < 100) continue;
      dots.push({
        x: 220 + (i % size) * 5.5,
        y: 23 + Math.floor(i / size) * 5.5,
        angle: Math.random() * Math.PI * 2,
        distance: 65 + Math.random() * 220,
      });
    }
  }

  function paint(progress: number) {
    if (!ctx) return;
    ctx.clearRect(0, 0, mark.width, mark.height);
    for (const p of dots) {
      const t = Math.min(1, progress * 1.08 - (p.distance / 285) * 0.08);
      if (t <= 0) continue;
      const remaining = (1 - t) ** 2;
      const angle = p.angle + 4 * (1 - t);
      const r = p.distance * remaining;
      ctx.globalAlpha = Math.min(1, t * 12);
      ctx.fillRect(
        p.x + r * Math.cos(angle),
        p.y + r * Math.sin(angle),
        4.5,
        4.5,
      );
    }
  }

  function stop() {
    cancelAnimationFrame(frame);
    entrance?.cancel();
    sparks.replaceChildren();
  }
  function finish() {
    stop();
    paint(1);
  }

  dialog.addEventListener("close", () => {
    if (!dialog.open) stop();
  });

  function open(paused: boolean) {
    stop();
    panel.scrollTop = 0;
    sample();
    if (ctx)
      ctx.fillStyle = getComputedStyle(panel).getPropertyValue("--gold").trim();
    if (paused) return paint(1);

    entrance = panel.animate(
      [
        { opacity: 0, transform: "translateY(16px) scale(.975)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 390, easing: "cubic-bezier(.18,.78,.2,1)" },
    );
    const space = (innerWidth - dialog.offsetWidth) / 2;
    if (space > 32) {
      const count = 72;
      for (let i = 0; i < count; i++) {
        const lifetime = particleDuration * (0.28 + Math.random() * 0.15);
        const spark = document.createElement("i");
        const side = i % 2 ? 1 : -1;
        spark.style.left = side === 1 ? "100%" : "0";
        spark.style.top = 12 + Math.random() * 82 + "%";
        sparks.append(spark);
        const dx = side * Math.min(space, 250) * (0.14 + Math.random() * 0.84);
        const dy = -(32 + Math.random() * 105);
        spark.animate(
          [
            { opacity: 0, transform: "translate(0,0) scale(.3)" },
            {
              opacity: 0.92,
              transform: `translate(${dx * 0.55}px, ${dy * 0.22}px)`,
              offset: 0.32,
            },
            { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(.35)` },
          ],
          {
            duration: lifetime,
            delay: (particleDuration - lifetime) * (i / (count - 1)) ** 1.45,
            fill: "both",
            easing: "ease-out",
          },
        ).onfinish = () => spark.remove();
      }
    }
    if (!dots.length) return;
    const start = performance.now();
    function draw(now: number) {
      const progress = Math.min(1, (now - start) / particleDuration);
      paint(progress);
      if (progress < 1) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }
  return { open, finish };
}
