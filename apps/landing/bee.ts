import { artwork, dot, glow, random } from "./model";
const { sin, cos, PI, min, max } = Math;
export function mount(button: HTMLButtonElement) {
  const canvas = button.querySelector("canvas")!,
    ctx = canvas.getContext("2d");
  if (!ctx) return;
  const lens = button.querySelector<HTMLElement>(".lens")!;
  const zoom = lens.querySelector("canvas")!.getContext("2d")!;
  let focusX = 0.5, focusY = 0.5;
  let pinned = false;
  const g = ctx;
  const pause = document.querySelector<HTMLButtonElement>("#motion")!;
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  const rand = random(132);
  const sparks = Array.from({ length: 155 }, () => ({
    a: rand() * PI * 2,
    r: rand(),
    size: 0.3 + rand() * 1.3,
  }));
  let light = document.documentElement.classList.contains("light");
  let sprites: ReturnType<typeof artwork>,
    scale = 1,
    density = 0;
  let paused = media.matches,
    visible = true,
    frame = 0,
    then = 0,
    t = 0,
    burst = -2,
    panX = 0,
    panY = 0,
    x = 0,
    y = 0;
  function request() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function resize() {
    const res = min(devicePixelRatio, 2);
    const w = Math.round(button.clientWidth * res);
    const h = Math.round(button.clientHeight * res);
    if (density && canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    scale = min(canvas.width / 835, canvas.height / 575);
    const d = scale > 0.8 ? 3 : 2.5;
    if (density !== d) {
      density = d;
      sprites = artwork(light, density);
    }
    // Setting the canvas size clears its pixels. Repaint before the next
    // browser paint, even when motion is paused.
    cancelAnimationFrame(frame);
    if (visible && !document.hidden) draw(performance.now(), true);
  }
  function draw(now: number, resized = false) {
    if (!paused) frame = requestAnimationFrame(draw);
    if (!resized && !paused && now - then < 32) return;
    if (!paused) t += min(0.05, (now - then) * 0.001);
    then = now;
    if (!paused) x += (panX - x) * 0.15;
    if (!paused) y += (panY - y) * 0.15;
    g.resetTransform();
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    paint(g);
    if (lens.hidden) return;

    // Recompose the same sprites around the pointer at native lens resolution.
    const size = Math.round(lens.clientWidth * min(devicePixelRatio, 2));
    if (zoom.canvas.width !== size) zoom.canvas.width = zoom.canvas.height = size;
    zoom.resetTransform();
    zoom.clearRect(0, 0, size, size);
    zoom.translate(size / 2, size / 2);
    zoom.scale(4, 4);
    zoom.translate((0.5 - focusX) * canvas.width, (0.5 - focusY) * canvas.height);
    zoom.scale(scale, scale);
    paint(zoom);
  }
  function paint(g: CanvasRenderingContext2D) {
    const progress = min(1, (t - burst) / 1.4);
    const pulse = sin(progress * PI);
    const gold = light ? "#b46a0c" : "#ffc443";
    for (const p of sparks) {
      const d = 90 + p.r * 262 + (1 - progress) * 105;
      const a = p.a + t * (0.04 + p.size * 0.009);
      g.globalAlpha =
        (0.65 + 0.35 * cos(t * 1.3 + p.a * 17)) *
        max(0, min(1, (363 - d) / 35 + 0.2));
      dot(g, d * cos(a), 0.88 * d * sin(a), p.size, gold);
    }
    g.globalAlpha = 1;
    g.save();
    g.translate(3 + x * 9, 12 + y * 8 + sin(t * 1.85) * 6);
    g.rotate(0.028 * sin(t * 1.22) + x * 0.05);
    g.scale(1 + pulse * 0.025, 1 + pulse * 0.025);
    glow(g, 0, -14, 204, light ? "#ffbf392b" : "#ff9a0024");
    sprites.legs(g);
    const flap =
      0.043 * sin(t * 4) + 0.014 * sin(t * 8) + pulse * 0.118 * sin(t * 24);
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side * (1 - side * x * 0.035), 1);
      for (const rear of [true, false]) {
        g.save();
        g.translate(40, -16);
        g.rotate(flap * (rear ? 0.68 : 1) + side * y * 0.04);
        g.translate(-40, 16);
        if (rear) sprites.hind(g);
        else sprites.fore(g);
        g.restore();
      }
      g.restore();
    }
    sprites.body(g);
    if (pulse > 0.001) {
      g.globalAlpha = pulse;
      glow(g, 0, -18, 121, "#ffce5577");
      g.lineWidth = 1.4;
      g.strokeStyle = gold;
      g.beginPath();
      g.arc(0, -18, 38 + progress * 218, 0, PI * 2);
      g.stroke();
    }
    g.restore();
  }
  function sync() {
    pause.title = paused ? "Play animation" : "Pause animation";
    pause.setAttribute("aria-label", pause.title);
    pause
      .querySelector("path")!
      .setAttribute("d", paused ? "M8 5l10 7-10 7Z" : "M9 6v12m6-12v12");

    request();
  }
  function pulse() {
    if (!paused) {
      burst = t;
      request();
    }
  }
  pause.onclick = () => {
    paused = !paused;
    sync();
  };
  function inspect(u: number, v: number) {
    focusX = u;
    focusY = v;
    lens.hidden = false;
    lens.style.left = u * 100 + "%";
    lens.style.top = v * 100 + "%";
    if (paused) request();
  }
  function dismiss() {
    pinned = false;
    lens.hidden = true;
    panX = panY = 0;
  }
  button.onclick = (e) => {
    if (pinned) return dismiss();
    pinned = true;
    const b = button.getBoundingClientRect();
    if (!e.detail || e.clientY > b.bottom - 55 && e.clientX < b.left + 155)
      inspect(0.5, 0.5);
    else inspect((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
    pulse();
  };
  button.onpointermove = (e) => {
    if (e.pointerType === "touch") return;
    pinned = false;
    const b = button.getBoundingClientRect();
    const u = (e.clientX - b.left) / b.width;
    const v = (e.clientY - b.top) / b.height;
    if (Math.abs(u - 0.5) * b.width > b.height * 0.68 || v < 0.04 || v > 0.96)
      return dismiss();
    panX = 2 * u - 1;
    panY = 2 * v - 1;
    inspect(u, v);
  };
  button.onpointerleave = (e) => {
    if (e.pointerType !== "touch") dismiss();
  };
  button.onblur = dismiss;
  button.onkeydown = (e) => {
    if (e.key === "Escape") dismiss();
  };
  media.addEventListener("change", () => {
    paused = media.matches;
    sync();
  });
  document.addEventListener("visibilitychange", request);
  new ResizeObserver(resize).observe(button);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    request();
  }).observe(button);
  resize();
  sync();
  return {
    pulse,
    refresh() {
      light = document.documentElement.classList.contains("light");
      sprites = artwork(light, density);
      request();
    },
  };
}
