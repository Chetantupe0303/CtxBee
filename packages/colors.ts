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
  ["Silk", "c3d1de"],
  ["Glint", "fff5d8"],
  ["Shadow", "617283"],
  ["Amber", "ca812c"],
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
        : theme === "Silk" || theme === "Glint"
          ? "97"
          : theme === "Muted" || theme === "Shadow"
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
