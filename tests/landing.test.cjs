const test = require("node:test");
const assert = require("node:assert/strict");
const examples = require("../apps/landing/examples.json");
const { routeInput, parse } = require("../dist/packages/commands");
const { chatTools } = require("../dist/packages/inference");
const { parsePriority } = require("../dist/packages/priority");

test("landing examples resolve to supported local commands, never free text", () => {
  const seen = new Set();
  for (const [line, description] of Object.values(examples).flat()) {
    assert.ok(description && !seen.has(line), line);
    seen.add(line);
    const route = routeInput(line);
    if (route.action) {
      assert.ok(["chat", "new"].includes(route.action), line);
      continue;
    }
    const { name, args } = parse(route.words);
    assert.ok(name, line);
    if (name === "connect") assert.ok(chatTools.includes(args[0]), line);
    if (name === "priority" && args.length)
      assert.deepEqual(parsePriority(args), chatTools);
    if (name === "help") assert.deepEqual(args, ["all"]);
  }
  for (const tool of chatTools) assert.ok(seen.has("/connect " + tool));
  assert.ok(seen.has("/next"));
});
