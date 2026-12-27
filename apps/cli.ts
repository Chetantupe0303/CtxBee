#!/usr/bin/env node
import readline from "node:readline";
import { stdin as input, stdout as out } from "node:process";
import { run, IO } from "../packages/run";
import {
  quickCommands,
  complete,
  fuzzy,
  routeInput,
} from "../packages/commands";
import { Chat } from "../packages/chat";
import { respond, type Request } from "../packages/inference";
import { selection } from "../packages/priority";
import { clean } from "../packages/files";
import { load } from "../packages/store";
import {
  paint,
  frame,
  introMs,
  nextAction,
  beeMark,
  chatHint,
} from "../packages/ui";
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
function motion(quiet?: boolean) {
  return (
    !plain &&
    !quiet &&
    !process.env.CI &&
    !flags.includes("--no-animation") &&
    !process.env.REDUCE_MOTION
  );
}
const lines = tty
  ? null
  : readline.createInterface({ input })[Symbol.asyncIterator]();
// Node's key decoder reads escapeCodeTimeout from its optional interface.
// Leave time for split arrow sequences without swallowing typing after Esc.
if (tty)
  readline.emitKeypressEvents(input, {
    escapeCodeTimeout: 90,
  } as readline.Interface & { escapeCodeTimeout: number });

// A Windows console can lose key repeats when toggling line mode between
// screens. Keep one decoder for the session and hand it back to child CLIs.
type KeyHandler = (s: string, key: readline.Key) => void;
let active: KeyHandler | undefined;
let raw = false;
const arrows: readline.Key[] = [];
function dispatch(s: string, key: readline.Key) {
  if (active) active(s, key);
  // Enter and text must never carry over into a new confirmation prompt.
  else if ((key.name === "up" || key.name === "down") && arrows.length < 32)
    arrows.push(key);
}
function releaseTerminal() {
  if (!raw) return;
  active = undefined;
  arrows.length = 0;
  input.pause();
  input.off("keypress", dispatch);
  input.setRawMode(false);
  raw = false;
}
// The terminal handles copy when a selection exists. Only unconsumed
// interrupts reach this listener, including two keys in one input chunk.
let exitUntil = 0;
function interact(
  draw: () => string,
  handle: (key: readline.Key, s: string) => string | undefined,
  delay = 0,
  clearLine?: () => void,
  idle?: () => string,
) {
  return new Promise<string>((resolve, reject) => {
    let timer: NodeJS.Timeout, refresh: NodeJS.Timeout;
    let reminder: NodeJS.Timeout;
    let previous: string[] = [];
    const render = () => {
      if (out.writableNeedDrain) return;
      const rows = draw().split(/\r?\n/);
      // Anchor at column one. Reserve rows once, then repaint only changed lines.
      let body = "\r",
        y = 0;
      if (previous.length !== rows.length) {
        body += "\x1b[0J" + rows.join("\r\n");
        y = rows.length - 1;
      } else {
        for (let i = 0; i < rows.length; i++) {
          if (rows[i] === previous[i]) continue;
          if (i > y) body += "\x1b[" + (i - y) + "B";
          body += rows[i] + "\x1b[K\r";
          y = i;
        }
      }
      previous = rows;
      out.write(body + "\r" + (y ? "\x1b[" + y + "A" : ""));
    };
    const resize = () => {
      previous = [];
      render();
    };
    const drained = () => {
      if (!delay) render();
    };
    const finish = (v: string, error = false) => {
      clearTimeout(timer);
      clearTimeout(reminder);
      clearInterval(refresh);
      active = undefined;
      out.off("resize", resize);
      out.off("drain", drained);
      out.write((clearLine ? "\x1b[?2004l" : "") + "\r\x1b[0J\x1b[?25h");
      if (error) reject(Error(v));
      else resolve(v);
    };
    let paste: string | undefined;
    function press(s: string, k: readline.Key) {
      // A bracketed paste is one edit. Embedded newlines cannot submit a turn.
      if (clearLine && k.name === "paste-start") {
        paste = "";
        return;
      }
      if (paste !== undefined) {
        if (k.name === "paste-end") {
          const text = paste.replace(/\r\n?/g, "\n").replace(/\t/g, "  ");
          paste = undefined;
          handle({ name: "paste" }, text);
          render();
        } else if (s && (s >= " " || /^(\r|\n|\t)$/.test(s))) paste += s;
        return;
      }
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
      if (delay) {
        finish("");
        if (k.name === "up" || k.name === "down") arrows.push(k);
        return;
      }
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
    active = press;
    if (!raw) {
      input.setRawMode(true);
      raw = true;
      input.on("keypress", dispatch);
      input.resume();
    }
    out.on("resize", resize);
    out.on("drain", drained);
    out.write("\x1b[?25l" + (clearLine ? "\x1b[?2004h" : ""));
    render();
    scheduleReminder();
    if (delay) {
      refresh = setInterval(render, 40);
      timer = setTimeout(() => finish(""), delay);
    } else if (idle) {
      let last = "";
      refresh = setInterval(() => {
        if (out.writableNeedDrain) return;
        const mark = idle();
        if (mark && mark !== last) out.write("\r" + mark + "\r");
        last = mark;
      }, 140);
    }
    for (const key of arrows.splice(0)) dispatch("", key);
  });
}
function picker(title: string, items: string[], startAt = 0) {
  if (!items.length) throw Error("Nothing available");
  let index = startAt,
    start = 0,
    q = "",
    sorted = items;
  return {
    draw() {
      const count = Math.min(7, Math.max(1, out.rows - 3), items.length);
      start = Math.max(
        index - count + 1,
        Math.min(start, index, items.length - count),
      );
      const width = Math.max(1, out.columns - 1);
      const rows = sorted.slice(start, start + count).map((x, i) => {
        const active = i + start === index;
        const line = ((active ? "> " : "  ") + clean(x)).slice(0, width);
        return active ? tone(line, title === "Theme" ? x : "Input") : line;
      });
      if (out.rows >= 3)
        rows.unshift(
          tone(
            clean(
              `${index + 1}/${items.length}  ${title}` + (q ? " / " + q : ""),
            ).slice(0, width),
            loadTheme,
          ),
        );
      if (out.rows >= 4)
        rows.push(
          tone(
            "Up/Down  Move   Enter  Choose   Esc  Back   Type to search".slice(
              0,
              width,
            ),
            "Muted",
          ),
        );
      return rows.join("\n");
    },
    handle(k: readline.Key, s: string) {
      if (k.name === "return" || k.name === "enter") return sorted[index];
      if (k.name === "up" || k.name === "down" || k.name === "tab")
        index =
          (index +
            (k.name === "up" || (k.shift && k.name === "tab") ? -1 : 1) +
            items.length) %
          items.length;
      else if (k.name === "home") index = 0;
      else if (k.name === "end") index = items.length - 1;
      else {
        if (k.name === "backspace") q = q.slice(0, -1);
        else if (!k.ctrl && !k.meta && s && s >= " ") q += s;
        else return;
        sorted = q ? fuzzy(q, items) : items;
        index = 0;
      }
    },
  };
}

function commandPicker(last: boolean) {
  const actions = [
    ...quickCommands.map(({ name, label }) => ({
      line: name.padEnd(12) + label,
      command: name === "priority" ? "priority edit" : name,
    })),
    { line: "help all    Browse every command", command: "help all" },
  ];
  const menu = picker(
    "CtxBee · Project chat",
    actions.map((x) => x.line),
    last ? actions.length - 1 : 0,
  );
  return {
    draw: menu.draw,
    handle(k: readline.Key, s: string) {
      const line = menu.handle(k, s);
      if (line) return actions.find((x) => x.line === line)!.command;
    },
  };
}

async function prompt(label: string, shell = false, suggestion = "") {
  if (!tty) {
    const line = await lines!.next();
    if (line.done) throw Error("exit");
    return line.value;
  }
  const { history, quiet } = load(io.root).state;
  const animate = shell && motion(quiet);
  let menu: ReturnType<typeof commandPicker> | undefined;
  let buf = "",
    pos = 0,
    draft = "",
    draftPos = 0,
    h = -1;
  const mark = () =>
    !menu && performance.now() >= exitUntil && out.columns >= 44
      ? tone(beeMark(buf ? 0 : performance.now()), loadTheme)
      : "";
  return interact(
    () => {
      if (menu) return menu.draw();
      const hint = shell
        ? buf
          ? buf === "/"
            ? "next · /chat · /new · Enter for menu"
            : complete(buf).slice(buf.length)
          : performance.now() < exitUntil
            ? "Press Ctrl+C again to exit"
            : suggestion
        : "";
      const badge = animate ? mark() : "";
      const columns = out.columns - (badge ? 7 : 0);
      const room = Math.max(1, Math.floor(columns * 0.65));
      const left = buf
        .slice(0, pos)
        .slice(-room)
        .replace(/\n/g, plain ? "|" : "↵");
      const prefix =
        shell && performance.now() < exitUntil
          ? ""
          : label.slice(Math.max(0, label.length + left.length - room));
      const right = buf
        .slice(pos, pos + Math.floor(columns * 0.3))
        .replace(/\n/g, plain ? "|" : "↵");
      return (
        (badge ? badge + "  " : "") +
        tone(prefix, loadTheme) +
        tone(left + (plain ? "|" : "▏") + right, "Input") +
        tone(
          hint.slice(
            0,
            Math.max(
              0,
              columns - prefix.length - left.length - right.length - 2,
            ),
          ),
          shell && performance.now() < exitUntil ? "Action" : "Muted",
        )
      );
    },
    (k, s) => {
      if (menu) return menu.handle(k, s);
      const enter = k.name === "return" || k.name === "enter";
      const arrow = k.name === "up" || k.name === "down";
      // Keep the first arrow and subsequent key repeats in the same input handler.
      if (
        shell &&
        ((k.ctrl && k.name === "k") ||
          (!buf && arrow) ||
          (enter && ["menu", "/menu", "/"].includes(buf.trim())))
      ) {
        menu = commandPicker(k.name === "up");
        return;
      }
      if (enter) return buf;
      if (shell && k.ctrl && k.name === "r") return "@history";
      if (shell && k.name === "f1") return "help";
      if (shell && arrow) {
        if (h === -1) {
          draft = buf;
          draftPos = pos;
        }
        h = Math.max(
          -1,
          Math.min(history.length - 1, h + (k.name === "up" ? 1 : -1)),
        );
        buf = h < 0 ? draft : history[h];
        pos = h < 0 ? draftPos : buf.length;
      } else if (k.name === "tab" && shell) {
        h = -1;
        buf = complete(buf);
        pos = buf.length;
      } else if (k.name === "left") pos = Math.max(0, pos - 1);
      else if (k.name === "right") pos = Math.min(buf.length, pos + 1);
      else if (k.name === "backspace" && pos) {
        h = -1;
        buf = buf.slice(0, pos - 1) + buf.slice(pos);
        pos--;
      } else if (s && !k.ctrl && !k.meta && (s >= " " || k.name === "paste")) {
        h = -1;
        buf = buf.slice(0, pos) + s + buf.slice(pos);
        pos += s.length;
      }
    },
    0,
    shell
      ? () => {
          menu = undefined;
          buf = "";
          pos = 0;
          h = -1;
        }
      : undefined,
    animate ? () => (buf ? "" : mark()) : undefined,
  );
}
let loadTheme = "Hive";
const chat = new Chat();
const io: IO & { reply(request: Request): Promise<string> } = {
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
              line.startsWith("Enter ")
                ? "\n" + tone("◆ " + line, "Action")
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
    const menu = picker(title, items);
    return interact(menu.draw, menu.handle);
  },
  async intro() {
    const d = load(io.root);
    if (!motion(d.state.quiet)) {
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
  launch(n, r, m) {
    releaseTerminal();
    adapter(n).launch(r, m);
  },
  install(n) {
    releaseTerminal();
    installTool(n);
  },
  async reply(request) {
    const controller = new AbortController();
    const start = performance.now();
    let waiting = true;
    const timer = motion(load(io.root).state.quiet)
      ? setInterval(() => {
          if (waiting)
            out.write(
              "\r" +
                tone(
                  beeMark(performance.now()) +
                    "  Working  " +
                    Math.floor((performance.now() - start) / 1000) +
                    "s",
                  "Muted",
                ),
            );
        }, 420)
      : undefined;
    function clearStatus() {
      if (timer && waiting) out.write("\r\x1b[K");
      clearInterval(timer);
      waiting = false;
    }
    active = (_, key) => {
      if (key.ctrl && key.name === "c") controller.abort();
    };
    try {
      return await respond(
        request,
        (line) => {
          clearStatus();
          console.log(line);
        },
        controller.signal,
      );
    } finally {
      clearStatus();
      active = undefined;
    }
  },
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
      const hint = chatHint(data);
      loadTheme = state.theme;
      words = [];
      const line = (
        await prompt(
          clean(p.title + " · " + (selection(p) || "no tool") + " › "),
          true,
          clean(hint ?? "Enter to " + next.label + "   ·   menu"),
        )
      ).trim();
      if (tty && !line) words = hint ? [] : next.words;
      else if (line === "@history")
        words = [await io.pick("History", state.history)];
      else if (line && tty) {
        const route = routeInput(line);
        if (route.action) {
          if (route.action === "ask")
            console.log(tone("You › " + clean(route.message), "Input"));
          await chat.run(io, route.action, route.message);
          continue;
        }
        words = route.words;
      } else if (line) words = line.split(/\s+/);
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
main()
  .finally(releaseTerminal)
  .catch((e) => {
    console.error(clean(e.message));
    process.exitCode = 1;
  });
