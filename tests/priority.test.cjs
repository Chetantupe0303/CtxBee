const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const cp = require("node:child_process");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ctxbee-order-"));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
process.env.CTXBEE_HOME = path.join(tmp, "data");
const { load } = require("../dist/packages/store");
const { run } = require("../dist/packages/run");
const { modelArgs, adapter } = require("../dist/packages/providers");
const { selection, parsePriority } = require("../dist/packages/priority");
const { nextAction } = require("../dist/packages/ui");
const {
  commands,
  quickCommands,
  help,
  complete,
} = require("../dist/packages/commands");

function fixture(t, tools) {
  const root = fs.mkdtempSync(path.join(tmp, "repo-"));
  const bin = fs.mkdtempSync(path.join(tmp, "bin-"));
  const before = process.env.PATH;
  process.env.PATH = bin;
  t.after(() => {
    process.env.PATH = before;
  });
  for (const tool of tools) {
    const file = tool + (process.platform === "win32" ? ".exe" : "");
    fs.writeFileSync(path.join(bin, file), "", { mode: 0o700 });
  }
  const output = [];
  const launches = [];
  const io = {
    root,
    show: (s) => output.push(s),
    pick: async (_, items) => items[1],
    launch: (...args) => launches.push(args),
  };
  return { io, bin, output, launches, current: () => selection(load(root).p) };
}

test("compact help keeps every command discoverable through help all", () => {
  assert.equal(quickCommands.length, 8);
  assert.match(help(false), /help all/);
  assert.doesNotMatch(help(false), /hackathon|quiz|checkpoint/);
  assert.equal(complete("l"), "launch");
  assert.equal(complete("m"), "menu");
  assert.equal(complete("mem"), "memory");
  assert.equal(complete("help a"), "help all");
  for (const { name } of commands)
    assert.match(help(true), new RegExp("^" + name + " ", "m"));
});

test("priority accepts pasted commands, commas, and displayed arrows without losing model tags", () => {
  for (const input of [
    "codex copilot",
    "priority codex copilot",
    "ctxbee priority Codex, Copilot",
    "codex -> copilot",
    "codex → copilot",
  ])
    assert.deepEqual(parsePriority([input]), ["codex", "copilot"]);
  assert.deepEqual(parsePriority(["codex", "ollama:local:7b"]), [
    "codex",
    "ollama:local:7b",
  ]);
  for (const input of [
    "priority",
    ",",
    "priority ->",
    "priority codex unknown",
  ])
    assert.throws(() => parsePriority([input]));
});

test("only next advances, skips missing tools, wraps and retains per-project models", async (t) => {
  const { io, launches, current } = fixture(t, ["codex", "gemini"]);
  await run(io, [
    "priority",
    "copilot",
    "codex:First",
    "codex:Second",
    "gemini",
  ]);
  assert.equal(current(), undefined);
  assert.deepEqual(nextAction(load(io.root)).words, ["priority"]);
  await run(io, ["next"]);
  assert.equal(current(), "codex:First");
  const other = fs.mkdtempSync(path.join(tmp, "other-"));
  assert.equal(selection(load(other).p), undefined);
  assert.deepEqual(load(other).state.priority, load(io.root).state.priority);
  await run(io, ["next"]);
  assert.equal(current(), "codex:Second");
  assert.deepEqual(launches, []);
  assert.deepEqual(nextAction(load(io.root)).words, ["launch"]);
  await run(io, ["launch"]);
  assert.deepEqual(launches, [["codex", io.root, "Second"]]);
  assert.equal(current(), "codex:Second");
  await run(io, ["next"]);
  assert.equal(current(), "gemini");
  await run(io, ["next"]);
  assert.equal(current(), "codex:First");
  await run(io, ["priority", "gemini", "codex:First"]);
  assert.equal(current(), "codex:First");
  assert.equal(launches.length, 1);
});

test("missing tools, invalid orders and failed launches leave the active selection alone", async (t) => {
  const { io, current, launches } = fixture(t, ["gemini", "codex"]);
  io.ask = async () => "gemini:demo codex";
  await run(io, ["priority", "edit"]);
  await run(io, ["next"]);
  assert.equal(current(), "gemini:demo");
  for (const entries of [
    ["codex", "Codex"],
    ["unknown"],
    ["gemini:--help"],
    ["codex:"],
    ["codex:a;b"],
  ])
    await assert.rejects(run(io, ["priority", ...entries]));
  assert.deepEqual(load(io.root).state.priority, ["gemini:demo", "codex"]);
  io.pick = async () => "Go back";
  await run(io, ["launch"]);
  await run(io, ["offline", "on"]);
  await assert.rejects(run(io, ["launch"]), /Offline/);
  await run(io, ["offline", "off"]);
  assert.equal(launches.length, 0);
  io.pick = async () => "Open gemini";
  io.launch = (...args) => {
    launches.push(args);
    throw Error("Failed to start");
  };
  await assert.rejects(run(io, ["launch"]), /Failed to start/);
  assert.deepEqual(launches, [["gemini", io.root, "demo"]]);
  assert.equal(current(), "gemini:demo");
  await run(io, ["priority", "ollama:local:7b", "gemini:demo"]);
  await assert.rejects(run(io, ["next"]), /No other launchable/);
  assert.equal(current(), "gemini:demo");
  await run(io, ["priority", "clear"]);
  await assert.rejects(run(io, ["next"]), /Set an order/);
  assert.equal(current(), "gemini:demo");
});

test("legacy selections drop stale model IDs and disconnect removes every matching entry", async (t) => {
  const { io, current } = fixture(t, ["codex", "gemini"]);
  await run(io, ["priority", "gemini:one", "gemini:two", "codex"]);
  await run(io, ["next"]);
  assert.equal(current(), "gemini:one");
  await run(io, ["connect", "codex"]);
  assert.equal(current(), "codex");
  await run(io, ["disconnect", "gemini"]);
  assert.deepEqual(load(io.root).state.priority, ["codex"]);
});

test("model IDs are separate arguments, including Windows npm entry points", (t) => {
  const { io, bin } = fixture(
    t,
    process.platform === "win32" ? [] : ["gemini"],
  );
  const entry = path.join(
    bin,
    "node_modules/@google/gemini-cli/bundle/gemini.js",
  );
  if (process.platform === "win32") {
    fs.writeFileSync(path.join(bin, "gemini.cmd"), "");
    assert.equal(adapter("gemini").launchable, false);
    fs.mkdirSync(path.dirname(entry), { recursive: true });
    fs.writeFileSync(entry, "");
  }
  const spawn = t.mock.method(cp, "spawnSync", () => ({ status: 0 }));
  adapter("gemini").launch(io.root, "demo");
  const [exe, args, options] = spawn.mock.calls[0].arguments;
  const windows = process.platform === "win32";
  assert.equal(exe, windows ? process.execPath : path.join(bin, "gemini"));
  assert.deepEqual(args, [...(windows ? [entry] : []), "--model", "demo"]);
  assert.equal(options.shell, false);
  assert.deepEqual(modelArgs("codex", ""), []);
  assert.deepEqual(modelArgs("ollama", "local:7b"), ["run", "local:7b"]);
  assert.throws(() => modelArgs("ollama", "--help"));
});

test("priority editor retries without changing Gemini, and warns before launch", async (t) => {
  const { io, output, current, launches } = fixture(t, [
    "gemini",
    "codex",
    "copilot",
  ]);
  await run(io, ["connect", "gemini"]);
  const previous = load(io.root).state.priority;
  const answers = ["invalid", "", "priority codex copilot"];
  io.ask = async () => answers.shift();
  await run(io, ["priority", "edit"]);
  assert.match(output.at(-1), /Order not saved[\s\S]*opens gemini/);
  assert.deepEqual(load(io.root).state.priority, previous);
  await run(io, ["priority", "edit"]);
  assert.deepEqual(load(io.root).state.priority, ["codex", "copilot"]);
  assert.match(output.at(-1), /opens gemini.*next to select codex/);
  assert.equal(current(), "gemini");
  io.pick = async () => "Go back";
  await run(io, ["launch"]);
  assert.match(
    output.at(-1),
    /no longer supports Google sign-in for personal accounts/,
  );
  assert.deepEqual(launches, []);
  assert.equal(current(), "gemini");
});
