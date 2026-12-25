import { load } from "./store";
import { git, clean, needsProject } from "./files";
import { saves } from "./checkpoints";
import { read } from "./memory";
import { adapter } from "./providers";
import fs from "node:fs";
export const themes = new Map(
  Object.entries({
    Hive: "ffbf38",
    Midnight: "89aaff",
    Aurora: "60d9a3",
    Obsidian: "b4afca",
    Cyberpunk: "ff55cb",
    Monochrome: "bbbbbb",
    Nord: "88c0d0",
    "High Contrast": "ffff00",
  }),
);
const tones = new Map([
  ["Muted", "8892a4"],
  ["Input", "65d9e8"],
  ["Error", "ff6b7a"],
  ["Action", "60d9a3"],
]);
export function paint(s: string, theme: string, depth: number) {
  if (depth < 4 || theme === "Monochrome" || !s) return s;
  const rgb = (tones.get(theme) ?? themes.get(theme) ?? "ffbf38")
    .match(/../g)!
    .map((n) => parseInt(n, 16));
  const code =
    depth >= 24
      ? "38;2;" + rgb.join(";")
      : depth >= 8
        ? "38;5;" +
          (16 + rgb.map((x) => Math.round(x / 51)).reduce((a, b) => a * 6 + b))
        : theme === "Muted"
          ? "90"
          : theme === "Error"
            ? "91"
            : theme === "Action"
              ? "92"
              : rgb[0] > 200
                ? "93"
                : "96";
  return "\x1b[" + code + "m" + s + "\x1b[0m";
}
export const introMs = 6000;
export function frame(
  ms: number,
  width: number,
  height = 22,
  theme = "Hive",
  depth = 1,
) {
  const w = Math.max(1, Math.min(95, width - 1)),
    h = Math.max(1, Math.min(20, height - 1));
  const center = Math.floor(w / 2),
    small = h < 16 || w < 39;
  const rows = Array.from({ length: h }, () => Array<string>(w).fill(" "));
  const ink = rows.map((row) => row.map(() => ""));
  const wing =
    theme === "Monochrome" ? theme : theme === "Aurora" ? "Midnight" : "Aurora";
  function put(x: number, y: number, text: string, tone = theme) {
    if (!rows[y]) return;
    for (const c of text) {
      if (x >= 0 && x < w) {
        rows[y][x] = c;
        ink[y][x] = tone;
      }
      x++;
    }
  }
  const middle = (y: number, text: string, tone = theme) =>
    put(center - Math.floor(text.length / 2), y, text, tone);
  const time = ms / 1000,
    reveal = Math.min(1, time / 0.75);
  const cy = small
    ? Math.max(1, Math.floor((h - 5) / 2))
    : Math.max(6, Math.floor((h - 5) / 2));
  const hover = h < 18 ? 0 : Math.round(0.68 * Math.sin(time * 3));
  // Project a tilted orbit onto the terminal's rectangular character grid.
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4 + time * (i % 2 ? 1.2 : -0.85);
    const r = (1 - (1 - reveal) ** 3) * (0.76 + 0.21 * Math.sin(i * 4));
    const x = Math.round(Math.cos(a) * center * r);
    const y = Math.round(Math.sin(a) * cy * r + x * 0.045);
    put(center + x, cy + y, "·⠂⡀✦"[i % 4], i % 3 ? theme : wing);
  }
  if (!small && w >= 60) {
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const x = center + side * (21 + (i % 2) * 5),
          y = cy - 3 + i * 3;
        if (ms > 150 + i * 120) {
          put(x - 2, y, "╱   ╲", "Muted");
          put(x - 2, y + 1, "╲   ╱", "Muted");
          if ((Math.floor(time * 3) + i + side) % 5 === 0) put(x, y, "◆");
        }
      }
  }
  if (ms >= 400) {
    const beat = (1 + Math.sin(time * 13)) / 2;
    if (small) {
      middle(cy - 2, "╲ ╱");
      middle(cy - 1, beat > 0.5 ? "⣠⣶⣤  ▟█▙  ⣤⣶⣄" : "⢀⣀⣀  ▟█▙  ⣀⣀⡀", wing);
      middle(cy, "⠙⠛⠋ ▀███▀ ⠙⠛⠋");
      middle(cy + 1, "▀▄▀");
      middle(cy + 2, "▼");
    } else {
      const y = cy + hover;
      // Fan paired wings from fixed shoulder joints, mirroring the tips.
      for (const side of [-1, 1]) {
        for (let i = 0; i < 13; i++) {
          const u = i / 12;
          const x = center + side * (5 + i);
          const top =
            y - Math.round((1 + beat * 3) * u + 1.9 * Math.sin(Math.PI * u));
          const bottom = top + Math.round(3 * Math.sin(Math.PI * u) ** 0.6);
          for (let j = top; j <= bottom; j++)
            put(
              x,
              j,
              j === top ? "▄" : j === bottom ? "▀" : i % 4 === 0 ? "▓" : "░",
              wing,
            );
          if (i < 10) {
            const low = y + 1 + Math.round(u * 2);
            put(x, low, i < 8 ? "▀" : "⠒", wing);
            if (i > 2 && i < 8) put(x, low + 1, "⠉", wing);
          }
        }
      }
      middle(y - 5, "•╲     ╱•");
      middle(y - 4, "╲   ╱");
      middle(y - 3, "▄█████▄");
      middle(y - 2, "▐█     █▌");
      middle(y - 2, ms > 3850 && ms < 3980 ? "─   ─" : "◆   ◆", wing);
      middle(y - 1, "▝▀███▀▘");
      middle(y, "▟███████▙");
      middle(y + 1, "▐       ▌");
      middle(y + 2, "▀███████▀");
      middle(y + 3, "╲     ╱");
      middle(y + 4, "▀███▀");
      middle(y + 5, "▼");
    }
  }
  const title = h >= 19 ? h - 5 : h - 4;
  if (ms >= 800)
    middle(title, "──  CtxBee  ──".slice(0, Math.floor((ms - 800) / 45)));
  if (ms >= 1500) middle(title + 1, "One context. Every AI.", wing);
  if (h >= 10) middle(h - 1, "Press any key to skip", "Muted");
  // Group adjacent cells by color to limit terminal output.
  const pad = " ".repeat(Math.max(0, Math.floor((width - w) / 2)));
  const lines = rows.map((row, y) => {
    if (depth < 4 || theme === "Monochrome") return pad + row.join("");
    let s = "",
      start = 0;
    for (let i = 1; i <= w; i++)
      if (i === w || ink[y][i] !== ink[y][start]) {
        const chunk = row.slice(start, i).join("");
        s += ink[y][start] ? paint(chunk, ink[y][start], depth) : chunk;
        start = i;
      }
    return pad + s;
  });
  return (
    "\r\n".repeat(Math.max(0, Math.floor((height - h) / 2))) +
    lines.join("\r\n")
  );
}
export function nextAction({ p, state }: ReturnType<typeof load>) {
  if (needsProject(p.root)) {
    const recent = state.projects.find(
      (x) =>
        !needsProject(x.root) &&
        fs.statSync(x.root, { throwIfNoEntry: false })?.isDirectory(),
    );
    return recent
      ? { label: "open " + recent.title, words: ["open", recent.title] }
      : { label: "choose your project folder", words: ["open"] };
  }
  if (!read(p.root))
    return { label: "create project memory", words: ["start"] };
  if (state.offline)
    return { label: "review project memory", words: ["memory"] };
  if (!p.provider || !adapter(p.provider).file)
    return { label: "choose an AI tool", words: ["connect"] };
  if (adapter(p.provider).launchable)
    return { label: "open " + p.provider, words: ["launch"] };
  return { label: "prepare notes for " + p.provider, words: ["resume"] };
}
export function dashboard(
  data: ReturnType<typeof load>,
  width: number,
  ascii = false,
) {
  const { p, state } = data;
  const memory = read(p.root);
  const list = [
    (ascii ? "[B]" : "⣠⣶◆⣶⣄") +
      "  CtxBee  0.1.0    " +
      p.title +
      " / " +
      (git(p.root, "branch", "--show-current") || "no branch"),
    "",
    "Folder      " + p.root,
    "Selected    " +
      (p.provider || "none") +
      (state.offline ? " (offline)" : ""),
    ...(needsProject(p.root)
      ? []
      : ["Memory      " + (memory ? "ready" : "not set up")]),
    ...(memory && saves(p.root).length
      ? ["Checkpoint  " + saves(p.root)[0]]
      : []),
    "",
    "Next        Press Enter to " + nextAction(data).label,
    "menu  More options    /  All commands    Ctrl+D  Exit",
  ];
  return list.map((s) => clean(s).slice(0, width - 1)).join("\n");
}
