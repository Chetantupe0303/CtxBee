const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ctxbee-chat-"));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
process.env.CTXBEE_HOME = path.join(tmp, "profile");
const { Chat } = require("../dist/packages/chat");
const { chatArgs, respond } = require("../dist/packages/inference");
const { routeInput } = require("../dist/packages/commands");
const { load } = require("../dist/packages/store");
const { folder } = require("../dist/packages/memory");
const { run } = require("../dist/packages/run");

function fixture(t) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(tmp, "project ")));
  const bin = fs.mkdtempSync(path.join(tmp, "tools-"));
  const original = process.env.PATH;
  process.env.PATH = bin;
  t.after(() => {
    process.env.PATH = original;
  });
  for (const [tool, entry] of [
    ["codex", "@openai/codex/bin/codex.js"],
    ["copilot", "@github/copilot/npm-loader.js"],
  ]) {
    const win = process.platform === "win32";
    if (win) fs.writeFileSync(path.join(bin, tool + ".cmd"), "");
    const file = win
      ? path.join(bin, "node_modules", entry)
      : path.join(bin, tool);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(
      file,
      `#!${process.execPath}
      const fs = require("node:fs");
      const args = process.argv.slice(2);
      // Copilot uses an explicit prompt instead of reading a piped task.
      const prompt = args.findIndex(arg => arg === "-p" || arg === "--prompt");
      const input = "${tool}" === "copilot" && prompt !== -1
        ? args[prompt + 1]
        : fs.readFileSync(0,"utf8");
      fs.writeFileSync("${tool}.json", JSON.stringify({input,args}));
      console.error("diagnostic-only");
      if(input.endsWith("simulate failure\\n")) process.exit(1);
      console.log("\\x1b[31m${tool} completed\\x1b[0m");`,
      { mode: 0o700 },
    );
  }
  const messages = [],
    approvals = [];
  const io = {
    root,
    show: (s) => messages.push(s),
    pick: async (title) => {
      approvals.push(title);
      return "Allow for session";
    },
    reply: (request) =>
      respond(
        request,
        (line) => messages.push(line),
        new AbortController().signal,
      ),
  };
  return {
    root,
    io,
    messages,
    approvals,
    chat: new Chat(),
    transcript: path.join(folder(root), "conversation.json"),
    received: (tool) =>
      JSON.parse(fs.readFileSync(path.join(root, tool + ".json"), "utf8")),
  };
}

test("free text becomes a request while slash commands and existing shortcuts stay local", () => {
  for (const text of [
    "write",
    "write a new page",
    "add a navbar",
    "use TypeScript to fix this",
    "explain the test",
    "help me design this",
  ])
    assert.deepEqual(routeInput(text), { action: "ask", message: text });
  assert.deepEqual(routeInput("/ask open   a file"), {
    action: "ask",
    message: "open   a file",
  });
  for (const cmd of [
    "next",
    "connect codex",
    "install agy",
    "connect agy",
    "install antigravity",
    "priority codex copilot",
    "help all",
    "launch",
  ]) {
    assert.deepEqual(routeInput(cmd), { words: cmd.split(" ") });
    assert.deepEqual(routeInput("/" + cmd), routeInput(cmd));
  }
  assert.deepEqual(routeInput("/nexxt"), { words: ["nexxt"] });
  assert.equal(routeInput("/new").action, "new");
  assert.equal(routeInput("/chat").action, "chat");
});

test("Copilot receives the full first task on stdin without a competing prompt", async (t) => {
  const { io, chat, received } = fixture(t);
  await run(io, ["connect", "copilot"]);
  const task = 'Create jayHO.py in this folder.\nUse print("Hello, World!").';
  await chat.run(io, "ask", task);
  const { input, args } = received("copilot");
  assert.ok(input.endsWith("Current user request:\n" + task + "\n"));
  assert.ok(!args.some((arg) => /^(-p|--prompt)(=|$)/.test(arg)));
  assert.ok(!args.join(" ").includes("jayHO.py"));
  assert.ok(args.includes("--allow-tool=write"));
});

test("two real child processes receive one project chat on stdin across next", async (t) => {
  const { root, io, messages, approvals, chat, received, transcript } =
    fixture(t);
  await run(io, ["priority", "codex:demo", "copilot"]);
  await run(io, ["next"]);
  const task = "Write file 'hello' & echo example";
  await chat.run(io, "ask", task);
  assert.match(received("codex").input, /Write file 'hello' & echo example/);
  assert.ok(received("codex").args.includes("demo"));
  assert.ok(!received("codex").args.join(" ").includes("hello"));
  assert.ok(messages.includes("codex completed"));
  await chat.run(io, "ask", "Change it to blue");
  assert.equal(approvals.length, 1);
  await run(io, ["next"]);
  assert.equal(fs.existsSync(path.join(root, "copilot.json")), false);
  await chat.run(io, "ask", "Continue and test");
  assert.equal(approvals.length, 2);
  const { input, args } = received("copilot");
  assert.match(
    input,
    /Write file[\s\S]+codex completed[\s\S]+Change it to blue[\s\S]+Continue and test/,
  );
  assert.doesNotMatch(input, /diagnostic-only|\x1b/);
  assert.ok(!args.join(" ").includes("Continue"));
  assert.equal(JSON.parse(fs.readFileSync(transcript, "utf8")).length, 3);
  assert.equal(load(root).state.history.includes(task), false);
  await new Chat().run(io, "chat");
  assert.match(messages.at(-1), /copilot completed/);
  io.root = fs.mkdtempSync(path.join(tmp, "other-"));
  await chat.run(io, "chat");
  assert.match(messages.at(-1), /No saved/);
});

test("connect, switch and model changes reuse only the approved project conversation across restarts", async (t) => {
  const { io, chat, messages, approvals, received, transcript } = fixture(t);
  await run(io, ["connect", "codex"]);
  await chat.run(io, "ask", "Plan a search box for the product list.");
  const saved = fs.readFileSync(transcript, "utf8");
  await run(io, ["connect", "copilot"]);
  assert.match(messages.at(-1), /1 recent exchange.*\/chat/);
  assert.equal(fs.readFileSync(transcript, "utf8"), saved);
  const restarted = new Chat();
  await restarted.run(io, "ask", "How would you test that?");
  assert.match(
    received("copilot").input,
    /search box[\s\S]*codex completed[\s\S]*How would you test/,
  );
  await run(io, ["switch", "codex"]);
  assert.match(messages.at(-1), /2 recent exchanges/);
  await restarted.run(io, "ask", "Now cover empty queries.");
  assert.match(
    received("codex").input,
    /search box[\s\S]*copilot completed[\s\S]*empty queries/,
  );
  await run(io, ["priority", "codex", "codex:alternate"]);
  await run(io, ["next"]);
  assert.match(messages.at(-1), /3 recent exchanges/);
  await restarted.run(io, "ask", "Review the plan.");
  assert.ok(received("codex").args.includes("alternate"));
  assert.match(
    received("codex").input,
    /search box[\s\S]*empty queries[\s\S]*Review the plan/,
  );
  assert.equal(approvals.length, 4);
  await run(io, ["priority", "clear"]);
  await run(io, ["disconnect", "copilot"]);
  await run(io, ["disconnect", "codex"]);
});

test("declined access, offline mode, missing tools and failed replies never add turns", async (t) => {
  const { io, root, chat, transcript } = fixture(t);
  await run(io, ["connect", "codex"]);
  io.pick = async () => "Cancel";
  await chat.run(io, "ask", "hold this");
  assert.ok(!fs.existsSync(path.join(root, "codex.json")));
  io.pick = async () => "Allow for session";
  await assert.rejects(
    chat.run(io, "ask", "simulate failure"),
    /No completed reply/,
  );
  assert.ok(!fs.existsSync(transcript));
  await run(io, ["offline", "on"]);
  await assert.rejects(chat.run(io, "ask", "one"), /Offline/);
  await run(io, ["offline", "off"]);
  process.env.PATH = "";
  await assert.rejects(chat.run(io, "ask", "two"), /cannot be started/);
  assert.ok(!fs.existsSync(transcript));
});

test("bounded history, redaction, restart preview and confirmed clearing", async (t) => {
  const { io, chat, transcript, messages } = fixture(t);
  await run(io, ["connect", "codex"]);
  io.reply = async () => "reply\nAPI_KEY=sensitive";
  for (let i = 0; i < 14; i++) await chat.run(io, "ask", "turn " + i);
  const stored = fs.readFileSync(transcript, "utf8");
  assert.doesNotMatch(stored, /sensitive|turn 0"/);
  assert.equal(JSON.parse(stored).length, 12);
  const actions = ["Preview conversation", "Cancel", "Cancel", "Clear chat"];
  io.pick = async () => actions.shift();
  await new Chat().run(io, "ask", "stop");
  assert.match(messages.at(-1), /turn 13/);
  await chat.run(io, "new");
  assert.ok(fs.existsSync(transcript));
  await chat.run(io, "new");
  assert.ok(!fs.existsSync(transcript));
});

test("privacy deletion includes chat and a stale approval cannot send old history", async (t) => {
  const { io, transcript, chat } = fixture(t);
  await run(io, ["connect", "codex"]);
  let sent = 0;
  io.reply = async () => {
    sent++;
    return "result";
  };
  await chat.run(io, "ask", "First turn");
  io.pick = async () => {
    await run({ ...io, pick: async () => "Approve" }, ["privacy", "Delete"]);
    return "Allow for session";
  };
  await assert.rejects(new Chat().run(io, "ask", "Continue"), /Nothing sent/);
  assert.equal(sent, 1);
  assert.ok(!fs.existsSync(transcript));
});

test("provider plans and interruption keep command execution bounded", async () => {
  assert.deepEqual(chatArgs("ollama", "mini:1b"), ["run", "mini:1b"]);
  assert.deepEqual(chatArgs("opencode", "local/test"), [
    "run",
    "--model",
    "local/test",
  ]);
  assert.throws(() => chatArgs("unknown", ""));
  const controller = new AbortController();
  const reply = respond(
    {
      root: tmp,
      executable: process.execPath,
      args: ["-e", "setTimeout(()=>{},30000)"],
      input: "test",
    },
    () => {},
    controller.signal,
  );
  controller.abort();
  await assert.rejects(reply, /cancelled/);
});
