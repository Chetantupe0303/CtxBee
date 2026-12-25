#!/usr/bin/env node
import readline from "node:readline";
import { stdin as input, stdout as out } from "node:process";
import { run, IO } from "../packages/run";
import { commands, complete, fuzzy } from "../packages/commands";
import { clean } from "../packages/files";
import { load } from "../packages/store";
import { paint, frame, introMs } from "../packages/ui";
import { adapter, locate } from "../packages/providers";
const flags = process.argv.slice(2),
  args = flags.filter(
    (a) => !["--plain", "--no-animation", "--no-color"].includes(a),
  );
const tty = input.isTTY && out.isTTY;
const plain =
  !tty ||
  flags.includes("--plain") ||
  (process.env.TERM === "dumb" && process.platform !== "win32");
const depth =
  plain || flags.includes("--no-color") || "NO_COLOR" in process.env
    ? 1
    : out.getColorDepth();
const lines = tty
  ? null
  : readline.createInterface({ input })[Symbol.asyncIterator]();
if (tty) readline.emitKeypressEvents(input);
function interact(
  draw: () => string,
  handle: (key: readline.Key, s: string) => string | undefined,
  delay = 0,
) {
  return new Promise<string>((resolve, reject) => {
    let timer: NodeJS.Timeout, refresh: NodeJS.Timeout;
    const render = () => {
      if (out.writableNeedDrain) return;
      const body = draw();
      if (!delay) return void out.write("\x1b[0J" + body);
      // Keep the cursor at the frame origin without swapping console buffers.
      const up = body.split("\n").length - 1;
      out.write(body + "\r" + (up ? "\x1b[" + up + "A" : ""));
    };
    const finish = (v: string, error = false) => {
      clearTimeout(timer);
      clearInterval(refresh);
      input.off("keypress", press);
      out.off("resize", render);
      input.setRawMode(false);
      input.pause();
      out.write("\x1b[0J\x1b[?25h");
      if (error) reject(Error(v));
      else resolve(v);
    };
    function press(s: string, k: readline.Key) {
      if (k.ctrl && k.name === "d") return finish("exit", true);
      if (delay) return finish("");
      if (k.name === "escape" || (k.ctrl && k.name === "c"))
        return finish("Cancelled", true);
      const v = handle(k, s);
      if (v !== undefined) finish(v);
      else render();
    }
    input.setRawMode(true);
    input.resume();
    input.on("keypress", press);
    out.on("resize", render);
    out.write("\x1b[?25l");
    render();
    if (delay) {
      refresh = setInterval(render, 50);
      timer = setTimeout(() => finish(""), delay);
    }
  });
}
async function prompt(label: string, shell = false) {
  if (!tty) {
    const line = await lines!.next();
    if (line.done) throw Error("exit");
    return line.value;
  }
  const history = load(io.root).state.history;
  let buf = "",
    pos = 0,
    h = -1;
  return interact(
    () => {
      const hint = shell && buf ? complete(buf).slice(buf.length) : "";
      const left = (label + buf.slice(0, pos)).slice(
        -Math.floor(out.columns * 0.65),
      );
      return (
        paint(left, loadTheme, depth) +
        (plain ? "|" : "▏") +
        (buf.slice(pos) + hint).slice(0, Math.floor(out.columns * 0.3)) +
        "\r"
      );
    },
    (k, s) => {
      if (k.name === "return") return buf;
      if (shell && ((k.ctrl && k.name === "k") || (s === "/" && !buf)))
        return "@palette";
      if (shell && k.ctrl && k.name === "r") return "@history";
      if (shell && k.name === "f1") return "help";
      if (shell && ["up", "down"].includes(k.name || "")) {
        h = Math.max(
          -1,
          Math.min(history.length - 1, h + (k.name === "up" ? 1 : -1)),
        );
        buf = history[h] || "";
        pos = buf.length;
      } else if (k.name === "tab" && shell) {
        buf = complete(buf);
        pos = buf.length;
      } else if (k.name === "left") pos = Math.max(0, pos - 1);
      else if (k.name === "right") pos = Math.min(buf.length, pos + 1);
      else if (k.name === "backspace" && pos) {
        buf = buf.slice(0, pos - 1) + buf.slice(pos);
        pos--;
      } else if (s && !k.ctrl && !k.meta && s >= " ") {
        buf = buf.slice(0, pos) + s + buf.slice(pos);
        pos += s.length;
      }
    },
  );
}
let loadTheme = "Hive";
const io: IO = {
  root: process.cwd(),
  get width() {
    return out.columns || 80;
  },
  ascii: plain,
  show(s, isDashboard) {
    const value = clean(s);
    if (isDashboard && !plain) {
      const accent = (s: string) => paint(s, loadTheme, depth);
      const muted = (s: string) =>
        paint(s, "Muted", loadTheme === "Monochrome" ? 1 : depth);
      const lines = value.split("\n");
      const head = lines.shift()!;
      const keys = lines.pop()!;
      const rule = muted("─".repeat(Math.min(68, io.width - 1)));
      console.log(
        [
          "",
          accent(head),
          rule,
          ...lines
            .filter(Boolean)
            .map((line) =>
              line.startsWith("Next ")
                ? "\n" + accent("◆ Next      " + line.slice(12))
                : muted(line.slice(0, 12)) + line.slice(12),
            ),
          rule,
          muted(keys),
          "",
        ].join("\n"),
      );
      return;
    }
    console.log(
      paint(
        plain ? value.replace(/[^\x00-\x7f]/g, "-") : value,
        loadTheme,
        depth,
      ),
    );
  },
  ask: (title) => prompt(title + " > "),
  async pick(title, items) {
    if (!items.length) throw Error("Nothing available");
    if (!tty) throw Error(title + " · " + items.join(", "));
    let index = 0,
      q = "",
      sorted = items;
    return interact(
      () => {
        const start = Math.max(0, index - 4),
          rows = [
            title + " / " + q,
            ...sorted
              .slice(start, start + 6)
              .map((x, i) => (i + start === index ? "> " : "  ") + x),
          ];
        return (
          rows
            .map((x) =>
              paint(
                clean(x).slice(0, out.columns - 2),
                title === "Theme" ? sorted[index] : loadTheme,
                depth,
              ),
            )
            .join("\n") +
          "\r\x1b[" +
          (rows.length - 1) +
          "A"
        );
      },
      (k, s) => {
        if (k.name === "return") return sorted[index];
        if (k.name === "up" || k.name === "down" || k.name === "tab")
          index =
            (index + (k.name === "up" ? -1 : 1) + items.length) % items.length;
        else {
          if (k.name === "backspace") q = q.slice(0, -1);
          else if (s && s >= " ") q += s;
          sorted = fuzzy(q, items);
          index = 0;
        }
      },
    );
  },
  async intro() {
    const d = load(io.root);
    if (
      plain ||
      process.env.CI ||
      d.state.quiet ||
      flags.includes("--no-animation") ||
      process.env.REDUCE_MOTION
    ) {
      io.show("CtxBee · One context. Every AI.");
      return;
    }
    const start = performance.now();
    await interact(
      () =>
        frame(performance.now() - start, io.width, out.rows, loadTheme, depth),
      () => "",
      introMs,
    );
    if (!d.state.seen) {
      io.show(
        locate("c")
          ? "c is taken. Try shortcut set cb"
          : "Check aliases with shortcut enable",
      );
      d.state.seen = true;
      d.save();
    }
  },
  launch: (n, r, m) => adapter(n).launch(r, m),
};
async function main() {
  let words = args.length ? args : ["home"];
  loadTheme = load(io.root).state.theme;
  if (!args.length && tty) await io.intro();
  while (true) {
    try {
      if (words.length) {
        const result = await run(io, words);
        if (result === "exit") break;
        if (result === "clear" && tty) console.clear();
      }
      if (args.length) break;
      const { state, p } = load(io.root);
      loadTheme = state.theme;
      words = [];
      const line = (
        await prompt(
          clean(p.title + " · " + (p.provider || "local files") + " › "),
          true,
        )
      ).trim();
      if (line === "@palette")
        words = [
          (
            await io.pick(
              "Commands",
              commands.map((c) => c.name + "   " + c.label),
            )
          ).split(" ")[0],
        ];
      else if (line === "@history")
        words = [await io.pick("History", state.history)];
      else if (line) words = line.split(/\s+/);
    } catch (e) {
      words = [];
      if ((e as Error).message === "exit") break;
      io.show((e as Error).message);
      if (args.length) {
        process.exitCode = 1;
        break;
      }
    }
  }
  input.pause();
}
main().catch((e) => {
  console.error(clean(e.message));
  process.exitCode = 1;
});
