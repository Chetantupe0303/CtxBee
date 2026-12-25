import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { locate } from "./providers";

export const offers = new Map([
  ["copilot", "Copilot Free · limited AI credits"],
  ["opencode", "Free models available · check model pricing"],
  ["ollama", "Local models · separate download"],
  ["codex", "Access depends on your plan"],
]);

// Arguments come exclusively from this catalog. Never run a project script,
// interpolate user input into a shell, or pipe a remote script to a shell.
export function installPlan(name: string, platform = process.platform) {
  const pkg = new Map([
    ["copilot", "@github/copilot"],
    ["opencode", "@opencode/cli"],
    ["codex", "@openai/codex"],
  ]).get(name);
  if (pkg) return { manager: "npm", args: ["install", "--global", pkg] };
  if (name === "ollama" && platform === "win32")
    return {
      manager: "winget",
      args: [
        "install",
        "--exact",
        "--id",
        "Ollama.Ollama",
        "--source",
        "winget",
      ],
    };
  if (name === "ollama" && platform === "darwin")
    return { manager: "brew", args: ["install", "ollama"] };
}

export function installTool(name: string) {
  const plan = installPlan(name);
  if (!plan) throw Error("No supported installer for this platform.");
  let executable = locate(plan.manager);
  const args = [...plan.args];
  if (plan.manager === "npm" && process.platform === "win32") {
    const cli = path.join(
      path.dirname(process.execPath),
      "node_modules",
      "npm",
      "bin",
      "npm-cli.js",
    );
    if (!fs.existsSync(cli))
      throw Error(
        "Could not find npm alongside Node. Check your Node installation.",
      );
    executable = process.execPath;
    args.unshift(cli);
  }
  if (!executable || /\.(cmd|ps1|bat)$/i.test(executable))
    throw Error(
      "Could not find " + plan.manager + ". Check your PATH and try again.",
    );
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "ctxbee-install-"));
  try {
    const result = spawnSync(executable, args, {
      cwd,
      stdio: "inherit",
      shell: false,
    });
    if (result.error) throw result.error;
    if (result.status !== 0)
      throw Error(
        "Installation did not finish. Check the " +
          plan.manager +
          " message above. Your AI selection is unchanged.",
      );
  } finally {
    try {
      fs.rmdirSync(cwd);
    } catch {
      /* Leave any installer-created files untouched. */
    }
  }
}
