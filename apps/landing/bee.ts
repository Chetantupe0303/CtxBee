import { artwork, dot, star, glow, random } from "./model";
const { sin, cos, PI, min, max } = Math;
export function mount(button: HTMLButtonElement) {
  const canvas = button.querySelector("canvas")!,
    ctx = canvas.getContext("2d");
  if (!ctx) return;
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
    scale = min(canvas.width / 835, canvas.height / 660);
    const d = scale > 1.2 ? 2 : 1.5;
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
    x += (panX - x) * 0.15;
    y += (panY - y) * 0.15;
    const progress = min(1, (t - burst) / 1.4);
    const pulse = sin(progress * PI);
    const gold = light ? "#b46a0c" : "#ffc443",
      hot = light ? "#905116" : "#fff5bf";
    g.resetTransform();
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    sprites.sky(g);
    for (const p of sparks) {
      const d = 90 + p.r * 262 + (1 - progress) * 105;
      const a = p.a + t * (0.04 + p.size * 0.009);
      g.globalAlpha =
        (0.65 + 0.35 * cos(t * 1.3 + p.a * 17)) *
        max(0, min(1, (363 - d) / 35 + 0.2));
      dot(g, d * cos(a), 0.88 * d * sin(a), p.size, gold);
    }
    g.globalAlpha = 1;
    for (const [i, angle, w, h] of [
      [0, -0.53, 375, 119],
      [1, 0.34, 337, 167],
      [2, -0.53, 375, 119],
    ]) {
      const a = [0.62, 2.51, 3.36][i] + t * 0.055;
      g.save();
      g.rotate(angle);
      for (let j = 1; j <= 35; j++) {
        const s = a - j * 0.014;
        g.globalAlpha = 1 - j / 35;
        dot(g, w * cos(s), h * sin(s), 1.3 - j * 0.02, gold);
      }
      g.globalAlpha = 1;
      g.translate(w * cos(a), h * sin(a));
      g.rotate(-angle);
      glow(g, 0, 0, 27, "#ffab2280");
      star(g, 0, 0, 12 + 3 * cos(t * 2 + i), hot);
      dot(g, 0, 0, 2, hot);
      g.restore();
    }
    g.save();
    g.translate(3 + x * 9, 12 + y * 8 + sin(t * 1.85) * 6);
    g.rotate(-0.255 + 0.028 * sin(t * 1.22) + x * 0.05);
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
    button.disabled = paused;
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
  button.onclick = pulse;
  button.onpointermove = (e) => {
    if (paused) return;
    const b = button.getBoundingClientRect();
    panX = (2 * (e.clientX - b.left)) / b.width - 1;
    panY = (2 * (e.clientY - b.top)) / b.height - 1;
  };
  button.onpointerleave = () => {
    panX = panY = 0;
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
