import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
export const providers = new Map([
  ["codex", "codex"],
  ["gemini", "gemini"],
  ["ollama", "ollama"],
  ["antigravity", "agy"],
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
  const launchable = !!file && !/\.(cmd|bat|ps1)$/i.test(file);
  return {
    file,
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
      const result = spawnSync(file, name === "ollama" ? ["run", model] : [], {
        cwd: root,
        stdio: "inherit",
      });
      if (result.status !== 0) throw Error("Provider exited unsuccessfully");
    },
  };
}
