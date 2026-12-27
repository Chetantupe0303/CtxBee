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
export function modelArgs(name: string, model: string) {
  if (!model && name !== "ollama") return [];
  if (!/^[a-z0-9][\w./:+@-]{0,127}$/i.test(model))
    throw Error("Invalid model ID for " + name);
  return name === "ollama" ? ["run", model] : ["--model", model];
}
export function locate(name: string, env = process.env.PATH ?? "") {
  if (!/^[a-z][a-z0-9_-]*$/i.test(name)) return;
  for (const raw of env.split(path.delimiter)) {
    const dir = raw.replace(/^"(.+)"$/, "$1");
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
  if (name === "agy") name = "antigravity";
  const binary = providers.get(name);
  const file =
    binary &&
    (locate(binary) ||
      (name === "antigravity" &&
      process.platform === "win32" &&
      process.env.LOCALAPPDATA
        ? locate(binary, path.join(process.env.LOCALAPPDATA, "agy", "bin"))
        : undefined) ||
      (name === "ollama" &&
      process.platform === "win32" &&
      process.env.LOCALAPPDATA
        ? locate(
            binary,
            path.join(process.env.LOCALAPPDATA, "Programs", "Ollama"),
          )
        : undefined));
  // Invoke the installed Node entry directly. Never evaluate a Windows shim.
  const relative = new Map([
    ["codex", "@openai/codex/bin/codex.js"],
    ["gemini", "@google/gemini-cli/bundle/gemini.js"],
    ["copilot", "@github/copilot/npm-loader.js"],
    ["opencode", "@opencode/cli/bin/opencode.exe"],
  ]).get(name);
  const entry =
    file && relative && /\.(cmd|ps1)$/i.test(file)
      ? path.join(path.dirname(file), "node_modules", relative)
      : undefined;
  const script =
    entry && fs.statSync(entry, { throwIfNoEntry: false })?.isFile()
      ? entry
      : undefined;
  const launchable = !!file && (!!script || !/\.(cmd|bat|ps1)$/i.test(file));
  function invocation(args: string[]) {
    if (!file || !launchable) throw Error("Use manual launch");
    if (script && !script.endsWith(".exe"))
      return { executable: process.execPath, args: [script, ...args] };
    return { executable: script ?? file, args };
  }
  return {
    file,
    target: script ?? file,
    launchable,
    invocation,
    capabilities:
      "manual import · provider-managed login and usage" +
      (launchable ? " · native launch" : "") +
      " · model selection",
    launch(root: string, model: string) {
      const command = invocation(modelArgs(name, model));
      const result = spawnSync(command.executable, command.args, {
        cwd: root,
        stdio: "inherit",
        shell: false,
      });
      if (result.error) throw result.error;
      if (result.status !== 0)
        throw Error("Provider exited unsuccessfully. Selection unchanged.");
    },
  };
}
