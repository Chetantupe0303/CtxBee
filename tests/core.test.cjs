const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  cp = require("node:child_process");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bee-")),
  r = path.join(tmp, "sample");
process.env.CTXBEE_HOME = path.join(tmp, "data");
fs.mkdirSync(r);
const mod = (n) => require("../dist/packages/" + n);
test("installer accepts only supported packages and platforms", () => {
  const { installPlan } = mod("install");
  assert.deepEqual(
    installPlan("agy", "win32"),
    installPlan("antigravity", "win32"),
  );
  assert.match(installPlan("agy", "win32").manager, /Antigravity/);
  assert.equal(installPlan("agy; echo bad", "win32"), undefined);
  assert.equal(installPlan("copilot; echo unsafe"), undefined);
  assert.deepEqual(installPlan("copilot").args, [
    "install",
    "--global",
    "@github/copilot",
  ]);
  assert.equal(installPlan("opencode").args.at(-1), "@opencode/cli");
  assert.equal(installPlan("gemini").args.at(-1), "@google/gemini-cli");
  assert.equal(installPlan("ollama", "win32").manager, "winget");
  assert.equal(installPlan("ollama", "linux"), undefined);
});
test(
  "agy uses Google's CLI location before PATH refresh",
  { skip: process.platform !== "win32" },
  async (t) => {
    const before = process.env.PATH,
      local = process.env.LOCALAPPDATA;
    const bin = path.join(tmp, "agy", "bin");
    fs.mkdirSync(bin, { recursive: true });
    process.env.PATH = tmp;
    process.env.LOCALAPPDATA = tmp;
    t.after(() => {
      process.env.PATH = before;
      process.env.LOCALAPPDATA = local;
    });
    const { run } = mod("run");
    const root = fs.mkdtempSync(path.join(tmp, "agy-project-"));
    const io = {
      root,
      show: () => {},
      pick: async () => "Install antigravity",
      install(name) {
        assert.equal(name, "antigravity");
        fs.copyFileSync(process.execPath, path.join(bin, "agy.exe"));
      },
    };
    await run(io, ["install", "agy"]);
    assert.equal(mod("store").load(root).p.provider, "antigravity");
    await run(io, ["disconnect", "agy"]);
  },
);
test("installation requires approval, honors offline mode and verifies PATH", async () => {
  const { run } = mod("run");
  const bin = fs.mkdtempSync(path.join(tmp, "installer-"));
  const previous = process.env.PATH;
  const output = [];
  let calls = 0;
  const io = {
    root: r,
    show: (s) => output.push(s),
    pick: async () => "Cancel",
    install: () => {
      calls++;
    },
  };
  try {
    process.env.PATH = bin;
    await run(io, ["connect", "copilot"]);
    assert.match(output[0], /npm install --global @github\/copilot/);
    assert.equal(calls, 0);
    await run(io, ["offline", "on"]);
    io.pick = async () => "Install copilot";
    await assert.rejects(run(io, ["install", "copilot"]), /Offline/);
    assert.equal(calls, 0);
    await run(io, ["offline", "off"]);
    await assert.rejects(run(io, ["install", "copilot"]), /not on PATH/);
    assert.equal(load(r).state.connected.includes("copilot"), false);
    io.install = () => {
      calls++;
      fs.writeFileSync(
        path.join(
          bin,
          process.platform === "win32" ? "copilot.cmd" : "copilot",
        ),
        "",
        { mode: 0o700 },
      );
    };
    await assert.rejects(
      run(io, ["connect", "copilot"]),
      /cannot be launched|--version failed/,
    );
    assert.equal(load(r).state.connected.includes("copilot"), false);
    const win = process.platform === "win32";
    const entry = path.join(
      bin,
      win ? "node_modules/@github/copilot/npm-loader.js" : "copilot",
    );
    fs.mkdirSync(path.dirname(entry), { recursive: true });
    io.install = () => {
      calls++;
      fs.writeFileSync(
        entry,
        win ? "console.log('1.2.3')" : "#!/bin/sh\necho 1.2.3\n",
        { mode: 0o700 },
      );
    };
    await run(io, ["install", "copilot"]);
    assert.equal(load(r).p.provider, "copilot");
    await run(io, ["install", "copilot"]);
    assert.equal(calls, 3);
    await run(io, ["disconnect", "copilot"]);
  } finally {
    process.env.PATH = previous;
  }
});
test("Ctrl+C clears the line, resets on typing, and exits on a rapid pair", () => {
  const cli = path.resolve("dist/apps/cli.js");
  const driver = [
    "Object.assign(process.stdin,{isTTY:true,setRawMode(){}})",
    "Object.assign(process.stdout,{isTTY:true,columns:80,rows:24})",
    "process.argv.push('--plain')",
    "require(process.argv[1])",
    "setImmediate(()=>process.stdin.emit('data',Buffer.from('partial\\x03a\\x03\\x03')))",
  ].join(";");
  const out = cp.execFileSync(process.execPath, ["-e", driver, cli], {
    cwd: r,
    encoding: "utf8",
    timeout: 8000,
  });
  assert.equal(out.match(/Press Ctrl\+C again to exit/g)?.length, 2);
  assert.ok(out.endsWith("\x1b[?25h"));
});
test("Enter reopens a project with the preferred tool and asks before launch", async () => {
  const { run } = mod("run"),
    { nextAction } = mod("ui");
  const bin = path.join(tmp, "tools");
  fs.mkdirSync(bin);
  fs.writeFileSync(
    path.join(bin, process.platform === "win32" ? "codex.exe" : "codex"),
    "",
    { mode: 0o700 },
  );
  const before = process.env.PATH;
  const home = os.homedir(),
    project = path.join(tmp, "demo app");
  fs.mkdirSync(project);
  let launches = 0;
  const io = {
    root: home,
    show: () => {},
    pick: async () => "Go back",
    launch: () => launches++,
  };
  try {
    process.env.PATH = bin;
    await run(io, ["connect", "codex"]);
    await run(io, ["open", project]);
    assert.equal(load(io.root).p.provider, "codex");
    assert.deepEqual(nextAction(load(home)).words, ["open", "demo app"]);
    assert.deepEqual(nextAction(load(io.root)).words, ["start"]);
    await run(io, ["start"]);
    assert.deepEqual(nextAction(load(io.root)).words, ["launch"]);
    await run(io, ["launch"]);
    assert.equal(launches, 0);
    io.pick = async () => "Open codex";
    await run(io, ["launch"]);
    assert.equal(launches, 1);
    await run(io, ["disconnect", "codex"]);
    assert.equal(load(io.root).p.provider, undefined);
  } finally {
    process.env.PATH = before;
  }
});
test("guard home and drive roots and guide users to a project", async () => {
  const { run } = mod("run");
  assert.throws(() => scan(os.homedir()), /project folder/);
  assert.throws(() => scan(path.parse(r).root), /project folder/);
  const io = {
    root: os.homedir(),
    pick: async (_, items) => items.at(-1),
    ask: async () => '"' + r + '"',
    show: () => {},
  };
  await run(io, ["open"]);
  assert.equal(io.root, fs.realpathSync(r));
});
test("provider selection has readable states and makes no login claim", async () => {
  const bin = path.join(tmp, "bin");
  fs.mkdirSync(bin);
  fs.writeFileSync(
    path.join(bin, process.platform === "win32" ? "codex.cmd" : "codex"),
    "",
    { mode: 0o700 },
  );
  const before = process.env.PATH;
  const output = [];
  try {
    process.env.PATH = bin;
    const { run } = mod("run");
    const io = {
      root: r,
      show: (x) => output.push(x),
      pick: async (_, items) => {
        assert.match(items[0], /codex +Installed/);
        assert.match(items[1], /gemini +Not found/);
        return items[0];
      },
    };
    await run(io, ["connect"]);
    assert.match(output.pop(), /Sign-in is unverified/);
    await run(io, ["ai"]);
    assert.match(output.pop(), /codex +Selected/);
    await assert.rejects(
      run(io, ["connect", "gemini"]),
      /was not found.*install gemini/,
    );
    await run(io, ["disconnect", "codex"]);
  } finally {
    process.env.PATH = before;
  }
});
test("input and hints differ from Hive at each color depth", () => {
  const { paint } = mod("ui");
  for (const depth of [4, 8, 24])
    assert.equal(
      new Set(["Input", "Muted", "Hive"].map((role) => paint("a", role, depth)))
        .size,
      3,
    );
  assert.equal(paint("a", "Input", 1), "a");
});
const { parse, fuzzy, names } = mod("commands"),
  { safe, clean, scan } = mod("files"),
  { load } = mod("store"),
  { frame, dashboard } = mod("ui");
function write(f, s) {
  fs.writeFileSync(path.join(r, f), s);
}
write("app.ts", "const value=1");
write("copy.ts", "const value=1");
write(".gitignore", "skip.ts");
write("skip.ts", "ignored");
write(".ctxbeeignore", "privateDir/");
write(".env", "danger");
write("image.bin", "\0");
test("aliases, suggestions and completion", () => {
  assert.equal(parse(["c", "swap", "gemini"]).name, "switch");
  assert.equal(parse([";whoami"]).name, undefined);
  assert.equal(fuzzy("thme")[0], "theme");
  assert.equal(
    names.find((n) => n.startsWith("resu")),
    "resume",
  );
});
test("rejects unsafe paths and filters content", () => {
  for (const f of ["../app.ts", "C:\\Windows", "dir\\..\\x", "/x"])
    assert.throws(() => safe(r, f));
  assert.deepEqual([...scan(r).keys()].sort(), ["app.ts", "copy.ts"]);
  assert.equal(clean("API_KEY=abc"), "[redacted]");
});
test("sync retains objectives and removes duplicate context", () => {
  const { sync, read } = mod("memory");
  fs.writeFileSync(
    sync(r),
    read(r).replace("Objective:", "Objective: fix parser"),
  );
  sync(r);
  assert.match(read(r), /fix parser/);
  const { body } = mod("context").pack(r, "Eco");
  assert.equal(body.split("const value").length, 2);
  assert.ok(body.length <= 4000);
});
test("restore rechecks contents and creates recovery", () => {
  const { snapshot, changes, saves } = mod("checkpoints");
  const id = snapshot(r, "before");
  write("app.ts", "second");
  const old = changes(r, id)[0];
  write("app.ts", "third");
  assert.throws(() => old.restore());
  changes(r, id)[0].restore();
  assert.equal(saves(r).length, 2);
  assert.equal(scan(r).get("app.ts"), "const value=1");
});
test("managed shortcut removal and collisions", () => {
  const { shortcut } = mod("shortcut");
  const dir = path.join(process.env.CTXBEE_HOME, "bin");
  shortcut("beetest");
  assert.equal(fs.readdirSync(dir).length, 1);
  shortcut("beetest", true);
  assert.equal(fs.readdirSync(dir).length, 0);
  fs.writeFileSync(
    path.join(dir, process.platform === "win32" ? "beetest.cmd" : "beetest"),
    "existing",
  );
  assert.throws(() => shortcut("beetest"));
  assert.throws(() => shortcut("evil;"));
});
test("provider declarations and invalid binary rejection", () => {
  const { adapter, locate, providers } = mod("providers");
  assert.ok(providers.has("copilot") && providers.has("opencode"));
  assert.match(adapter("antigravity").capabilities, /manual/);
  assert.equal(locate("../cmd"), undefined);
});
test("dashboard bounds and animated wings", () => {
  for (const w of [60, 80, 100, 120, 160])
    for (const line of dashboard(load(r), w).split("\n"))
      assert.ok(line.length < w);
  const { introMs } = mod("ui");
  assert.ok(introMs - 400 >= 5000);
  assert.notEqual(frame(2000, 80), frame(2250, 80));
  for (const [width, height] of [
    [36, 13],
    [60, 17],
    [80, 24],
    [100, 30],
    [160, 42],
  ]) {
    for (const ms of [400, 2200, 3990, introMs - 1]) {
      const screen = frame(ms, width, height);
      assert.match(screen, /▼/);
      if (ms >= 1500) assert.match(screen, /One context\. Every AI\./);
      const rows = screen.split("\r\n");
      assert.ok(
        rows.length < height && rows.every((row) => row.length < width),
      );
    }
  }
  assert.doesNotMatch(frame(2400, 80, 24, "Monochrome", 24), /\x1b/);
  assert.match(frame(2400, 80, 24, "Hive", 24), /\x1b\[38;2;/);
});
test("persistent shell strips command arguments from history", () => {
  const cli = path.resolve("dist/apps/cli.js");
  const out = cp.execFileSync(process.execPath, [cli, "--plain"], {
    cwd: r,
    input: "theme Aurora\nc version\nq\n",
    encoding: "utf8",
  });
  assert.match(out, /Aurora[\s\S]+0\.1\.0/);
  assert.deepEqual(load(r).state.history.slice(0, 2), ["version", "theme"]);
});
test("cancelled handoff writes no prompt", async () => {
  const { folder } = mod("memory");
  await mod("run").run(
    { root: r, pick: async () => "Cancel", show: () => {} },
    ["resume", "codex"],
  );
  assert.ok(!fs.readdirSync(folder(r)).some((x) => x.startsWith("handoff")));
});
require("node:test")("complete prefixed commands", () => {
  const { complete } = require("../dist/packages/commands");
  require("node:assert/strict").equal(complete("c th"), "c theme");
});
require("node:test")(
  "first intro can persist onboarding without a stale second save",
  async () => {
    await mod("run").run(
      {
        root: r,
        async intro() {
          const d = load(r);
          d.state.seen = true;
          d.save();
        },
      },
      ["intro"],
    );
    assert.equal(load(r).state.seen, true);
  },
);
