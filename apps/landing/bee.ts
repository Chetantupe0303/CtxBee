import { artwork, glow } from "./model";
const { sin, PI, min } = Math;
const magnification = 4;
export function mount(button: HTMLButtonElement, paused: boolean) {
  const canvas = button.querySelector("canvas")!,
    ctx = canvas.getContext("2d");
  if (!ctx) return;
  const lens = button.querySelector<HTMLElement>(".lens")!;
  const zoom = lens
    .querySelector("canvas")!
    .getContext("2d", { willReadFrequently: true })!;
  let focusX = 0.5,
    focusY = 0.5;
  let pinned = false;
  let dragging = false;
  const g = ctx;
  let sprites: ReturnType<typeof artwork>,
    scale = 1,
    density = 0;
  let visible = true,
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
      sprites = artwork(density);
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
    if (zoom.canvas.width !== size)
      zoom.canvas.width = zoom.canvas.height = size;
    zoom.resetTransform();
    zoom.clearRect(0, 0, size, size);
    zoom.translate(size / 2, size / 2);
    zoom.scale(magnification, magnification);
    zoom.translate(
      (0.5 - focusX) * canvas.width,
      (0.5 - focusY) * canvas.height,
    );
    zoom.scale(scale, scale);
    paint(zoom);
    // Test only the tiny lens, ignoring the faint glow in the gaps between wings.
    const inset = Math.floor(size * 0.16);
    const inner = size - 2 * inset;
    const { data } = zoom.getImageData(inset, inset, inner, inner);
    let ink = false;
    for (let alpha = 3; alpha < data.length; alpha += 4) {
      if (data[alpha] > 60) {
        ink = true;
        break;
      }
    }
    lens.classList.toggle("empty", !ink);
  }
  function paint(g: CanvasRenderingContext2D) {
    const progress = min(1, (t - burst) / 1.4);
    const pulse = sin(progress * PI);
    g.save();
    g.translate(3 + x * 9, 12 + y * 8 + sin(t * 1.85) * 6);
    g.rotate(0.028 * sin(t * 1.22) + x * 0.05);
    g.scale(1 + pulse * 0.025, 1 + pulse * 0.025);
    glow(g, 0, -14, 204, "#ff9a0024");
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
      g.strokeStyle = "#ffc443";
      g.beginPath();
      g.arc(0, -18, 38 + progress * 218, 0, PI * 2);
      g.stroke();
    }
    g.restore();
  }
  function pulse() {
    if (!paused) {
      burst = t;
      request();
    }
  }
  function inspect(u: number, v: number) {
    focusX = u;
    focusY = v;
    if (lens.hidden) lens.classList.add("empty");
    lens.hidden = false;
    lens.style.setProperty("--x", u * 100 + "%");
    lens.style.setProperty("--y", v * 100 + "%");
    if (paused) request();
  }
  function dismiss() {
    pinned = false;
    lens.hidden = true;
    panX = panY = 0;
  }
  button.onpointerdown = () => {
    dragging = false;
  };
  button.onclick = (e) => {
    if (dragging && e.detail) return;
    const b = button.getBoundingClientRect();
    const u = e.detail ? (e.clientX - b.left) / b.width : 0.5;
    const v = e.detail ? (e.clientY - b.top) / b.height : 0.5;
    const distance = Math.hypot(
      (u - focusX) * b.width,
      (v - focusY) * b.height,
    );
    if (pinned && (!e.detail || distance < 16)) return dismiss();
    pinned = true;
    inspect(u, v);
    pulse();
  };
  button.onpointermove = (e) => {
    const b = button.getBoundingClientRect();
    const u = (e.clientX - b.left) / b.width;
    const v = (e.clientY - b.top) / b.height;
    if (e.pointerType === "touch") {
      if (!pinned) return;
      dragging = true;
      inspect(Math.max(0, min(u, 1)), Math.max(0, min(v, 1)));
      return;
    }
    pinned = false;
    if (Math.abs(u - 0.5) * b.width > b.height * 0.68 || v < 0.04 || v > 0.96)
      return dismiss();
    panX = 2 * u - 1;
    panY = 2 * v - 1;
    inspect(u, v);
  };
  button.onpointerleave = (e) => {
    if (e.pointerType !== "touch") dismiss();
  };
  button.onkeydown = (e) => {
    if (lens.hidden || e.altKey || e.ctrlKey || e.metaKey) return;
    const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
    const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
    if (!dx && !dy) return;
    e.preventDefault();
    const step = e.shiftKey ? 4 : 16;
    inspect(
      Math.max(0, min(1, focusX + (dx * step) / button.clientWidth)),
      Math.max(0, min(1, focusY + (dy * step) / button.clientHeight)),
    );
  };
  button.onblur = dismiss;
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !lens.hidden) dismiss();
  });
  document.addEventListener("visibilitychange", request);
  new ResizeObserver(resize).observe(button);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    request();
  }).observe(button);
  resize();
  return {
    pulse,
    setPaused(value: boolean) {
      paused = value;
      request();
    },
  };
}
