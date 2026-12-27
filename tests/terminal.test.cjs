const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { beeMark, frame, introMs } = require("../dist/packages/ui");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ctxbee-terminal-"));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const up = "\x1b[A",
  down = "\x1b[B";

// Drive Node's actual key decoder, including multiple keypresses per chunk.
async function terminalDriver() {
  console.error = console.log;
  const steps = JSON.parse(process.argv.splice(2, 1)[0]);
  const { stdin, stdout } = process;
  Object.assign(stdin, { isTTY: true, setRawMode() {} });
  Object.assign(stdout, { isTTY: true, columns: 80, rows: 24 });
  require(process.argv[1]);
  for (const step of steps) {
    await new Promise((done) => setImmediate(done));
    if (typeof step === "number") {
      await new Promise((done) => setTimeout(done, step));
    } else if (typeof step === "string") {
      stdin.emit("data", Buffer.from(step));
    } else {
      Object.assign(stdout, step);
      stdout.emit("resize");
    }
  }
}

function terminal(steps, flags = ["--plain"]) {
  return execFileSync(
    process.execPath,
    [
      "-e",
      "(" + terminalDriver.toString() + ")()",
      path.resolve("dist/apps/cli.js"),
      JSON.stringify([...steps, "\x04"]),
      ...flags,
    ],
    {
      encoding: "utf8",
      cwd: tmp,
      timeout: 8000,
      env: {
        ...process.env,
        CI: "",
        TERM: "xterm-256color",
        REDUCE_MOTION: "",
        CTXBEE_HOME: fs.mkdtempSync(path.join(tmp, "profile-")),
      },
    },
  );
}

test("empty prompt handles repeated arrows, wraparound and a resized menu", () => {
  const out = terminal([
    down + down + up + up,
    { rows: 5, columns: 32 },
    down,
    "help all\r",
  ]);
  assert.match(out, /1\/9[\s\S]+> priority[\s\S]+2\/9[\s\S]+> next/);
  assert.match(out, /9\/9[\s\S]+> help all[\s\S]+1\/9[\s\S]+> priority/);
  assert.match(out, /All 48 commands/);
  assert.ok(out.endsWith("\x1b[?25h"));
});

test("Up opens the last item, Esc releases input and history restores the draft and cursor", () => {
  const out = terminal([up, "\x1b", 200, "hepl\x1b[D\x1b[D" + up + down]);
  assert.match(out, /9\/9[\s\S]+> help all/);
  assert.match(out, /he\|pl[\s\S]+home\|[\s\S]+he\|pl/);
});

test("ordinary option pickers still accept arrows and Enter", () => {
  const out = terminal(["theme\r" + down, down + up + "\r"]);
  assert.match(
    out,
    /> Midnight[\s\S]+> Aurora[\s\S]+> Midnight[\s\S]+Midnight/,
  );
});

test("direct chat and multiline paste stay in the shell, and slash typos are local", () => {
  const out = terminal([
    "write\r",
    "\x1b[200~Build a page\r\nnext\x1b[201~\r",
    "/chat\r",
    "/nexxt\r",
  ]);
  assert.match(out, /You › write/);
  assert.match(out, /You › Build a page\nnext/);
  assert.equal(out.match(/Select a tool with \/connect/g)?.length, 2);
  assert.match(out, /No saved conversation/);
  assert.match(out, /Unknown command.*next/);
  assert.doesNotMatch(out, /Set an order first/);
});

test("an arrow skipping the intro also navigates, without carrying Enter into the menu", () => {
  const out = terminal([down + down + "\r", up], ["--no-color"]);
  assert.match(out, /Press any key to skip[\s\S]+> next[\s\S]+> priority/);
  assert.doesNotMatch(out, /Set an order first/);
});

test("the six-second flight resolves into a fixed-width animated prompt mark", () => {
  assert.equal(introMs, 6000);
  const marks = new Set(Array.from({ length: 18 }, (_, i) => beeMark(i * 140)));
  assert.ok(marks.size >= 4);
  for (const mark of marks) assert.equal(mark.length, 5);
  for (const [w, h] of [
    [32, 12],
    [80, 24],
    [160, 45],
  ]) {
    const last = frame(introMs - 1, w, h);
    assert.ok(last.includes(beeMark(introMs - 1)));
    assert.ok(frame(3000, w, h).match(/[\u2800-\u28ff]/g).length > 30);
    for (let ms = 0; ms < introMs; ms += 120) {
      const rows = frame(ms, w, h, "Hive", 24)
        .replace(/\x1b\[[0-9;]+m/g, "")
        .split("\r\n");
      assert.ok(rows.length < h && rows.every((row) => row.length < w));
    }
  }
});

test("skip intro, animate only while idle, and honor motion controls", () => {
  const out = terminal([" ", 350, "draft", 350], ["--no-color"]);
  assert.match(out, /Press any key to skip/);
  const prompt = out.slice(out.lastIndexOf("Ctrl+R  History"));
  assert.match(prompt, /[\u2800-\u28ff]{2}◆[\u2800-\u28ff]{2}  .*▏Enter/);
  assert.match(prompt, /\r[\u2800-\u28ff]{2}◆[\u2800-\u28ff]{2}\r/);
  assert.ok(prompt.includes("draft▏"));
  assert.doesNotMatch(
    prompt.slice(prompt.indexOf("draft▏")),
    /[\u2800-\u28ff]/,
  );
  const quiet = terminal(["intro\r"], ["--no-animation", "--no-color"]);
  assert.doesNotMatch(
    quiet,
    /Press any key to skip|[\u2800-\u28ff]{2}◆[\u2800-\u28ff]{2}  .*▏Enter/,
  );
  const reduced = terminal(
    [" ", "settings reduced\r", "intro\r"],
    ["--no-color"],
  );
  assert.doesNotMatch(
    reduced.slice(reduced.indexOf("Motion saved")),
    /Press any key to skip|[\u2800-\u28ff]/,
  );
});
