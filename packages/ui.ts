import { load } from "./store";
import { git, clean } from "./files";
import { saves } from "./checkpoints";
import { read } from "./memory";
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
export function paint(s: string, theme: string, depth: number) {
  if (depth < 4 || theme === "Monochrome") return s;
  const rgb = (themes.get(theme) ?? "ffbf38")
    .match(/../g)!
    .map((n) => parseInt(n, 16));
  const code =
    depth >= 24
      ? "38;2;" + rgb.join(";")
      : depth >= 8
        ? "38;5;" +
          (16 + rgb.map((x) => Math.round(x / 51)).reduce((a, b) => a * 6 + b))
        : rgb[0] > 200
          ? "93"
          : "96";
  return "\x1b[" + code + "m" + s + "\x1b[0m";
}
export function frame(t: number, width: number) {
  const w = Math.max(16, Math.min(width - 1, 52)),
    x = Math.floor(w / 2);
  const rows = Array.from({ length: 7 }, () => Array(w).fill(" "));
  function put(a: number, b: number, s: string) {
    [...s].forEach((c, i) => {
      if (rows[b] && a + i >= 0 && a + i < w) rows[b][a + i] = c;
    });
  }
  for (let i = 0; i < 20; i++) {
    const a = i * 2.4 + t * 0.24,
      r = Math.min(1, t / 8) * Math.max(0.15, 1 - Math.abs(t - 10) / 14);
    put(
      x + Math.round(Math.cos(a) * r * (w / 2 - 2)),
      3 + Math.round(Math.sin(a) * r * 3),
      "·⠂⠒⠶"[i % 4],
    );
  }
  if (t > 7) put(x - 4, 3, "⬡ ⬡ ⬡ ⬡");
  if (t > 13) {
    put(x - 2, 0, "╲   ╱");
    put(x - 2, 1, " ╲◉╱ ");
    put(x - 7, 2, t % 6 < 3 ? "⢀⣤⣶⣄  ▟█▙  ⣠⣶⣤⡀" : " ⣀⣀⣀⣀ ▟█▙ ⣀⣀⣀⣀ ");
    put(x - 6, 3, "⠈⠛⠋  ▀▄▀  ⠙⠛⠁");
    put(x, 4, "▼");
    put(x - 3, 5, "CtxBee".slice(0, Math.max(0, t - 16)));
    if (t >= 24) put(x - 11, 6, "One context. Every AI.");
  }
  return rows.map((a) => a.join("")).join("\n");
}
export function dashboard(
  { p, state }: ReturnType<typeof load>,
  width: number,
  ascii = false,
) {
  const memory = read(p.root);
  const list = [
    (ascii ? "[B]" : "⠶◆⠶") +
      "  CtxBee  0.1.0    " +
      p.title +
      " / " +
      (git(p.root, "branch", "--show-current") || "no branch"),
    "",
    "Active      " +
      (p.provider || "none") +
      (state.offline ? " (offline)" : ""),
    "Connected   " +
      (state.connected.join(", ") || "none") +
      " | usage in provider",
    "Memory      " + (memory ? "ready" : "uninitialized"),
    "Objective   " +
      (memory.match(/^Objective: *(.*)$/m)?.[1] || "edit memory.md"),
    "Checkpoint  " + (saves(p.root)[0] || "none"),
    "Recent      " +
      state.projects
        .slice(0, width >= 100 ? 6 : 2)
        .map((x) => x.title)
        .join(" / "),
    "",
    "Next        " + (!memory ? "start" : !p.provider ? "connect" : "resume"),
    "Ctrl+K commands   Ctrl+R history   Tab complete   F1 help",
  ];
  return list.map((s) => clean(s).slice(0, width - 1)).join("\n");
}
