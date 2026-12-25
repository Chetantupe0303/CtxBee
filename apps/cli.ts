#!/usr/bin/env node
import readline from "node:readline";
import { stdin as input, stdout as out } from "node:process";
import { run, IO } from "../packages/run";
import { commands, complete, fuzzy } from "../packages/commands";
import { clean } from "../packages/files";
import { load } from "../packages/store";
import { paint, frame, introMs, nextAction } from "../packages/ui";
import { adapter, locate } from "../packages/providers";
import { installTool } from "../packages/install";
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
    : Math.max(process.platform === "win32" ? 4 : 1, out.getColorDepth());
function tone(text: string, role: string) {
  return paint(text, role, loadTheme === "Monochrome" ? 1 : depth);
}
const lines = tty
  ? null
  : readline.createInterface({ input })[Symbol.asyncIterator]();
if (tty) readline.emitKeypressEvents(input);
// The terminal handles copy when a selection exists. Only unconsumed
// interrupts reach this listener, including two keys in one input chunk.
let exitUntil = 0;
function interact(
  draw: () => string,
  handle: (key: readline.Key, s: string) => string | undefined,
  delay = 0,
  clearLine?: () => void,
) {
  return new Promise<string>((resolve, reject) => {
    let timer: NodeJS.Timeout, refresh: NodeJS.Timeout;
    let reminder: NodeJS.Timeout;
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
      clearTimeout(reminder);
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
      if (k.ctrl && k.name === "c") {
        if (performance.now() < exitUntil) return finish("exit", true);
        exitUntil = performance.now() + 2000;
        if (clearLine) {
          clearLine();
          render();
          scheduleReminder();
          return;
        }
        return delay ? finish("") : finish("Cancelled", true);
      }
      exitUntil = 0;
      clearTimeout(reminder);
      if (delay) return finish("");
      if (k.name === "escape") return finish("Cancelled", true);
      const v = handle(k, s);
      if (v !== undefined) finish(v);
      else render();
    }
    function scheduleReminder() {
      clearTimeout(reminder);
      const remaining = exitUntil - performance.now();
      if (clearLine && remaining > 0)
        reminder = setTimeout(render, Math.ceil(remaining));
    }
    input.setRawMode(true);
    input.resume();
    input.on("keypress", press);
    out.on("resize", render);
    out.write("\x1b[?25l");
    render();
    scheduleReminder();
    if (delay) {
      refresh = setInterval(render, 50);
      timer = setTimeout(() => finish(""), delay);
    }
  });
}
async function prompt(label: string, shell = false, suggestion = "") {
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
      const hint = shell
        ? buf
          ? complete(buf).slice(buf.length)
          : performance.now() < exitUntil
            ? "Press Ctrl+C again to exit"
            : suggestion
        : "";
      const room = Math.max(1, Math.floor(out.columns * 0.65));
      const left = buf.slice(0, pos).slice(-room);
      const prefix =
        shell && performance.now() < exitUntil
          ? ""
          : label.slice(Math.max(0, label.length + left.length - room));
      const right = buf.slice(pos, pos + Math.floor(out.columns * 0.3));
      return (
        tone(prefix, loadTheme) +
        tone(left + (plain ? "|" : "▏") + right, "Input") +
        tone(
          hint.slice(
            0,
            Math.max(
              0,
              out.columns - prefix.length - left.length - right.length - 2,
            ),
          ),
          shell && performance.now() < exitUntil ? "Action" : "Muted",
        ) +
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
    0,
    shell
      ? () => {
          buf = "";
          pos = 0;
          h = -1;
        }
      : undefined,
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
                ? "\n" + tone("◆ Next      " + line.slice(12), "Action")
                : muted(line.slice(0, 12)) + line.slice(12),
            ),
          rule,
          muted(keys),
          "",
        ].join("\n"),
      );
      return;
    }
    console.log(plain ? value.replace(/[^\x00-\x7f]/g, "-") : value);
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
            title + (q ? " / " + q : ""),
            ...sorted
              .slice(start, start + 6)
              .map((x, i) => (i + start === index ? "> " : "  ") + x),
            "Up/Down  Move   Enter  Choose   Esc  Back   Type to search",
          ];
        return (
          rows
            .map((x, i) => {
              const text = clean(x).slice(0, out.columns - 2);
              if (i === 0) return tone(text, loadTheme);
              if (i === rows.length - 1) return tone(text, "Muted");
              if (x.startsWith("> "))
                return title === "Theme"
                  ? paint(text, sorted[index], depth)
                  : tone(text, "Input");
              return text;
            })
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
        locate("c") ? "c is taken. Try shortcut set cb" : "Welcome to CtxBee.",
      );
      d.state.seen = true;
      d.save();
    }
  },
  launch: (n, r, m) => adapter(n).launch(r, m),
  install: installTool,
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
      const data = load(io.root);
      const { state, p } = data;
      const next = nextAction(data);
      loadTheme = state.theme;
      words = [];
      const line = (
        await prompt(
          clean(p.title + " · " + (p.provider || "local files") + " › "),
          true,
          clean("Enter to " + next.label + "   ·   menu"),
        )
      ).trim();
      if (tty && !line) words = next.words;
      else if (tty && line === "menu") {
        const first = next.words[0];
        const keys = [
          ...new Set([
            first,
            "launch",
            "open",
            "start",
            "connect",
            "install",
            "switch",
            "ai",
            "save",
            "resume",
            "theme",
            "home",
            "help",
            "exit",
          ]),
        ];
        const items = keys.map(
          (key, i) =>
            commands.find((c) => c.name === key)!.label +
            "   (" +
            key +
            ")" +
            (i === 0 ? "  Recommended" : ""),
        );
        const choice = await io.pick("What would you like to do?", items);
        words = [keys[items.indexOf(choice)]];
      } else if (line === "@palette")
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
      if (words.length && tty)
        console.log(
          tone(
            (plain ? "> " : "› ") +
              clean(words[0] === "c" ? words.slice(0, 2).join(" ") : words[0]),
            "Input",
          ),
        );
    } catch (e) {
      words = [];
      if ((e as Error).message === "exit") break;
      const message = clean((e as Error).message);
      if (message !== "Cancelled") console.error(tone("! ", "Error") + message);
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
