const fs = require("node:fs"),
  { createVSIX } = require("@vscode/vsce");
const dir = ".stage";
fs.mkdirSync(dir, { recursive: true });
for (const f of [
  "dist",
  "README.md",
  "LICENSE",
  "apps/bee.svg",
  "node_modules/ignore",
])
  fs.cpSync(f, dir + "/" + f, { recursive: true, dereference: true });
const manifest = {
  name: "ctxbee",
  displayName: "CtxBee",
  publisher: "chetantupe0303",
  version: "0.1.0",
  description: "One context. Every AI.",
  license: "MIT",
  repository: "https://github.com/Chetantupe0303/CtxBee.git",
  engines: { vscode: "^1.96.0" },
  main: "./dist/apps/extension.js",
  activationEvents: ["onStartupFinished"],
  capabilities: { untrustedWorkspaces: { supported: false } },
  contributes: {
    commands: Object.entries({
      menu: "Commands",
      terminal: "Open Terminal",
      explain: "Explain Selection",
    }).map(([id, title]) => ({
      command: "ctxbee." + id,
      title: "CtxBee: " + title,
    })),
    viewsContainers: {
      activitybar: [{ id: "ctxbee", title: "CtxBee", icon: "apps/bee.svg" }],
    },
    views: {
      ctxbee: ["Projects", "Providers", "Saves"].map((name) => ({
        id: "ctxbee." + name.toLowerCase(),
        name,
      })),
    },
  },
};
fs.writeFileSync(dir + "/package.json", JSON.stringify(manifest, null, 2));
createVSIX({
  cwd: dir,
  packagePath: require("node:path").resolve("ctxbee.vsix"),
  dependencies: false,
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
