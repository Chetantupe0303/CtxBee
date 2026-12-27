import { paint } from "./colors";

export const introMs = 6000;

// Five cells at every phase, so the prompt and caret never move with the wings.
const marks = ["⢀⣴◆⣦⡀", "⣠⠞◆⠳⣄", "⠴⠋◆⠙⠦", "⠙⢦◆⡴⠋", "⠈⠳◆⠞⠁"];
export function beeMark(ms: number) {
  const beat = Math.floor(ms / 140) % 18;
  return marks[beat < 8 ? Math.abs(4 - beat) : 4];
}

const { PI, sin, cos, min, max, round, abs } = Math;
const bits = [1, 8, 2, 16, 4, 32, 64, 128];
function ease(t: number) {
  const p = min(1, max(0, t));
  return p * p * (3 - 2 * p);
}

export function frame(
  ms: number,
  width: number,
  height = 22,
  theme = "Hive",
  depth = 1,
) {
  const w = max(1, min(105, width - 1));
  const h = max(1, min(27, height - 1));
  const cx = Math.floor(w / 2);
  const art = max(1, h - (h >= 17 ? 6 : 5));
  const cells = Array.from({ length: h }, () => Array<string>(w).fill(" "));
  const ink = cells.map((row) => row.map(() => ""));
  const t = ms / 1000;
  const open = ease((ms - 280) / 1250);
  const fold = ease((ms - 4620) / 940);
  const size = min(1.35, (w - 1) / 55, (art * 4 - 2) / 66);
  const scale = max(
    0.02,
    size * (0.08 + 0.92 * ease((ms - 140) / 620)) * (1 - 0.92 * fold),
  );
  const cy = art * 2 + scale * (1.7 * sin(t * 3.6) + 2);
  const shine = (t - 1.55) * 43 - 68;
  const skip = h >= 9;
  const accent = theme === "Hive" ? "Amber" : theme;

  // A terminal cell has two columns and four rows of Braille dots. Draw both
  // sides from the same sample so even the smallest wings remain symmetric.
  function dot(x: number, y: number, color: string) {
    const px = cx * 2 + round(x * scale);
    const py = round(cy + y * scale);
    if (px < 0 || px >= w * 2 || py < 0 || py >= art * 4) return;
    const col = px >> 1,
      row = py >> 2;
    const mask = bits[(py & 3) * 2 + (px & 1)];
    const old = cells[row][col].charCodeAt(0);
    cells[row][col] = String.fromCharCode((old === 32 ? 0x2800 : old) | mask);
    if (color !== "Shadow" || !ink[row][col])
      ink[row][col] = abs(x + 0.6 * y - shine) < 4 ? "Glint" : color;
  }
  function center(row: number, text: string, tone = theme) {
    if (!cells[row]) return;
    const start = cx - Math.floor(text.length / 2);
    for (let i = 0; i < text.length; i++) {
      const x = start + i;
      if (x < 0 || x >= w) continue;
      cells[row][x] = text[i];
      ink[row][x] = tone;
    }
  }

  // Two streams of light trace a figure eight, then settle into the wing roots.
  if (ms < 2050) {
    const radius =
      (size / scale) *
      (1 - ease((ms - 470) / 1580)) *
      (0.04 + 0.96 * ease(ms / 510));
    for (const side of [-1, 1]) {
      for (let i = 0; i < 52; i++) {
        const a = 4.7 * t - i * 0.041;
        dot(
          side * 50 * radius * sin(a),
          21 * radius * sin(2 * a),
          i < 6 ? "Glint" : i < 28 ? theme : "Shadow",
        );
      }
    }
  }

  if (ms >= 280 && fold < 1) {
    const extension = open * (1 - fold);
    const flutter = sin(7 * t) * 1.9 + sin(14 * t) * 0.6;
    for (const side of [-1, 1]) {
      // Veins and membranes share a tapered, gently beating wing surface.
      for (const lower of [false, true]) {
        const span = (lower ? 29 : 44) * extension;
        const slices = max(1, Math.ceil(span * scale * 1.7));
        for (let i = 0; i <= slices; i++) {
          const u = i / slices;
          const chord =
            (lower ? 6 : 10.5) * sin(PI * u) ** 0.6 * (0.48 + u) * extension;
          const axis = lower ? 12 * u : -4 - 15 * u - 4 * sin(PI * u);
          const y = axis * extension + flutter * u * extension;
          function vein(v: number, tone: string) {
            dot(
              side * (5 + u * span + v * chord * (lower ? -0.3 : 0.35)),
              y + v * chord,
              tone,
            );
          }
          vein(-1, "Silk");
          vein(1, "Silk");
          vein(0, accent);
          if (u > 0.3) vein(-0.48 * sin((u - 0.3) * PI), "Shadow");
          const branch = (u * 4.2) % 1;
          if (branch < 0.6) vein(-branch / 0.6, "Shadow");
          if (u > 0.2 && branch < 0.75) vein(branch / 0.75, "Shadow");
        }
      }
      for (let j = 0; j <= 20; j++) {
        const u = j / 20;
        dot(
          side * (2 + (8 + sin(t * 4)) * u),
          -14 - 10 * sin(u * PI * 0.57),
          accent,
        );
        for (const leg of [-1, 0, 1]) {
          const bend = sin(PI * u);
          dot(
            side * (4 + (10 - 3 * leg) * u + 3 * bend),
            1 + 6 * leg + (6 + leg * 7) * u - 2 * bend,
            accent,
          );
        }
      }
    }
    // Head, thorax and striped abdomen with a directional rim light.
    for (let y = -18; y <= 23; y++) {
      const head = y < -9,
        tail = y > 5;
      const r = head ? 4.7 : tail ? 6.2 : 7;
      const v = head ? (y + 13.5) / 5 : tail ? (y - 11) / 13 : (y + 2) / 8;
      const radius = r * Math.sqrt(max(0, 1 - v * v));
      for (let x = -Math.floor(radius); x <= radius; x++) {
        const edge = radius - abs(x) < 1.1;
        if (head && abs(x) >= 2 && abs(y + 14) <= 1) continue;
        if (tail && !edge && (y + round((x * x) / 18)) % 6 >= 3) continue;
        if (!head && !tail && !edge && (x - y) % 4 === 0) continue;
        dot(x, y, edge && x < 0 ? "Glint" : x > 2 ? accent : theme);
      }
    }
  }
  const mid = Math.floor(cy / 4);
  if (ms < 280) center(mid, "◆", "Glint");
  if (fold === 1) center(mid, beeMark(ms));
  const stinger = min(
    art - 1,
    fold === 1 ? mid + 1 : Math.floor(round(cy + 23 * scale) / 4) + 1,
  );
  if (ms >= 280) center(stinger, "▼");
  const title = max(
    stinger + 1,
    art + (h >= 17 ? 1 : 0) - round(fold * max(0, art / 2 - 2)),
  );
  if (ms >= 850) {
    const length = round(
      min(11, max(0, (w - 12) / 2)) * ease((ms - 850) / 1050) * (1 - fold),
    );
    const line = "─".repeat(length);
    center(title, line + "  CtxBee  " + line, "Shadow");
    center(title, "CtxBee", ms < 1400 ? "Glint" : theme);
  }
  if (ms >= 1500) center(title + 1, "One context. Every AI.", "Silk");
  if (skip) center(h - 1, "Press any key to skip", "Muted");

  // Combine neighboring cells into runs instead of emitting color per dot.
  const pad = " ".repeat(max(0, Math.floor((width - w) / 2)));
  const lines = cells.map((row, y) => {
    if (depth < 4 || theme === "Monochrome") return pad + row.join("");
    let line = pad,
      start = 0;
    for (let i = 1; i <= w; i++) {
      if (i !== w && ink[y][i] === ink[y][start]) continue;
      const text = row.slice(start, i).join("");
      line += ink[y][start] ? paint(text, ink[y][start], depth) : text;
      start = i;
    }
    return line;
  });
  return (
    "\r\n".repeat(max(0, Math.floor((height - h) / 2))) + lines.join("\r\n")
  );
}
