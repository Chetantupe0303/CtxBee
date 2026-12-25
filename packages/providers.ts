import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
export const providers = new Map([
  ["codex", "codex"],
  ["gemini", "gemini"],
  ["ollama", "ollama"],
  ["antigravity", "agy"],
  ["copilot", "copilot"],
  ["opencode", "opencode"],
]);
export function locate(name: string, env = process.env.PATH ?? "") {
  if (!/^[a-z][a-z0-9_-]*$/i.test(name)) return;
  for (const dir of env.split(path.delimiter)) {
    if (!path.isAbsolute(dir) || path.resolve(dir) === process.cwd()) continue;
    for (const ext of process.platform === "win32"
      ? [".exe", ".cmd", ".bat", ".ps1"]
      : [""]) {
      const file = path.join(dir, name + ext);
      try {
        fs.accessSync(file, fs.constants.X_OK);
        if (fs.statSync(file).isFile()) return file;
      } catch {}
    }
  }
}
export function adapter(name: string) {
  const binary = providers.get(name);
  const file = binary && locate(binary);
  // Invoke the installed Node entry directly. Never evaluate a Windows shim.
  const relative = new Map([
    ["codex", "@openai/codex/bin/codex.js"],
    ["copilot", "@github/copilot/npm-loader.js"],
    ["opencode", "@opencode/cli/bin/opencode.exe"],
  ]).get(name);
  const entry =
    file && relative && /\.cmd$/i.test(file)
      ? path.join(path.dirname(file), "node_modules", relative)
      : undefined;
  const script =
    entry && fs.statSync(entry, { throwIfNoEntry: false })?.isFile()
      ? entry
      : undefined;
  const launchable = !!file && (!!script || !/\.(cmd|bat|ps1)$/i.test(file));
  return {
    file,
    target: script ?? file,
    launchable,
    capabilities:
      "manual import · provider-managed login and usage" +
      (launchable ? " · native launch" : "") +
      (name === "ollama" ? " · model selection" : ""),
    launch(root: string, model: string) {
      if (
        !file ||
        !launchable ||
        (name === "ollama" && !/^[a-z0-9][\w./:-]*$/i.test(model))
      )
        throw Error("Use manual launch or check model name");
      const result = spawnSync(
        script ? (script.endsWith(".exe") ? script : process.execPath) : file,
        script
          ? script.endsWith(".exe")
            ? []
            : [script]
          : name === "ollama"
            ? ["run", model]
            : [],
        {
          cwd: root,
          stdio: "inherit",
        },
      );
      if (result.status !== 0) throw Error("Provider exited unsuccessfully");
    },
  };
}
