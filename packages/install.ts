import fs from "node:fs";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { adapter, locate } from "./providers";

export const offers = new Map([
  ["antigravity", "Google Antigravity CLI (agy)"],
  ["copilot", "Copilot Free · limited AI credits"],
  ["opencode", "Free models available · check model pricing"],
  ["ollama", "Local models · separate download"],
  ["codex", "Access depends on your plan"],
  ["gemini", "Requires supported Google credentials or an API key"],
]);

// Arguments come exclusively from this catalog. Never run a project script,
// interpolate user input into a shell, or pipe a remote script to a shell.
export function installPlan(name: string, platform = process.platform) {
  if ((name === "antigravity" || name === "agy") && platform === "win32")
    return {
      manager: "Google Antigravity CLI",
      args: ["download, verify SHA-512, then run agy.exe install"],
    };
  const pkg = new Map([
    ["copilot", "@github/copilot"],
    ["opencode", "@opencode/cli"],
    ["codex", "@openai/codex"],
    ["gemini", "@google/gemini-cli"],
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

export function verifyTool(name: string) {
  const tool = adapter(name);
  if (!tool.launchable)
    throw Error(
      name + " cannot be launched directly. Check its installation and PATH.",
    );
  const command = tool.invocation(["--version"]);
  const result = spawnSync(command.executable, command.args, {
    cwd: os.tmpdir(),
    encoding: "utf8",
    timeout: 15000,
    stdio: ["ignore", "pipe", "pipe"],
    shell: false,
  });
  if (
    result.error ||
    result.status !== 0 ||
    !/\d+\.\d+/.test(result.stdout + result.stderr)
  )
    throw Error(
      name +
        " --version failed at " +
        tool.target +
        " (" +
        (result.error?.message ??
          result.signal ??
          (result.status ? "exit " + result.status : "no version reported")) +
        "). Check PATH and installer scripts. Selection unchanged.",
    );
}

function installAgy() {
  const { LOCALAPPDATA, SystemRoot } = process.env;
  const arch = os.machine();
  if (
    !LOCALAPPDATA ||
    !SystemRoot ||
    !["x86_64", "amd64", "arm64", "aarch64", "x64"].includes(arch)
  )
    throw Error("Antigravity CLI requires Windows x64 or ARM64.");
  const platform = /arm|aarch/.test(arch) ? "arm64" : "amd64";
  const bin = path.join(LOCALAPPDATA, "agy", "bin");
  fs.mkdirSync(bin, { recursive: true });
  const cwd = fs.mkdtempSync(path.join(bin, "setup-"));
  function download(url: string, file: string) {
    const result = spawnSync(
      path.join(SystemRoot!, "System32", "curl.exe"),
      [
        "-q",
        "--fail",
        "--show-error",
        "--progress-bar",
        "--proto",
        "=https",
        "--retry",
        "3",
        "--retry-all-errors",
        "--connect-timeout",
        "25",
        "--speed-limit",
        "1024",
        "--speed-time",
        "90",
        "--output",
        file,
        url,
      ],
      { cwd, stdio: "inherit", shell: false },
    );
    if (result.error) throw result.error;
    if (result.status !== 0)
      throw Error(
        "Antigravity download failed. Check the network and retry install agy.",
      );
  }
  try {
    const manifest = path.join(cwd, "release.json");
    download(
      "https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/windows_" +
        platform +
        ".json",
      manifest,
    );
    const { url, sha512 } = JSON.parse(fs.readFileSync(manifest, "utf8"));
    if (
      typeof url !== "string" ||
      !new URL(url).href.startsWith(
        "https://storage.googleapis.com/antigravity-public/antigravity-cli/",
      ) ||
      !/^[a-f0-9]{128}$/i.test(sha512)
    )
      throw Error("Unexpected Google Antigravity release manifest.");
    const staged = path.join(cwd, "agy.exe");
    download(url, staged);
    const digest = createHash("sha512");
    const buffer = Buffer.alloc(1024 * 1024);
    const fd = fs.openSync(staged, "r");
    try {
      let bytes;
      while ((bytes = fs.readSync(fd, buffer)) > 0)
        digest.update(buffer.subarray(0, bytes));
    } finally {
      fs.closeSync(fd);
    }
    if (digest.digest("hex") !== sha512.toLowerCase())
      throw Error("Antigravity checksum failed. Download discarded.");
    const exe = path.join(bin, "agy.exe");
    fs.renameSync(staged, exe);
    const setup = spawnSync(exe, ["install"], {
      cwd,
      stdio: "inherit",
      shell: false,
    });
    if (setup.error) throw setup.error;
    if (setup.status !== 0)
      throw Error(
        "Antigravity setup failed. Run " + exe + " install to retry.",
      );
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}

export function installTool(name: string) {
  const plan = installPlan(name);
  if (!plan) throw Error("No supported installer for this platform.");
  if (name === "antigravity" || name === "agy") return installAgy();
  let executable = locate(plan.manager);
  const args = [...plan.args];
  if (plan.manager === "npm" && process.platform === "win32") {
    const cli = [process.execPath, executable]
      .flatMap((file) =>
        file
          ? [
              path.join(
                path.dirname(file),
                "node_modules",
                "npm",
                "bin",
                "npm-cli.js",
              ),
            ]
          : [],
      )
      .find((file) => fs.existsSync(file));
    if (!cli)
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
    if (!adapter(name).file && plan.manager === "npm") {
      const prefix = spawnSync(
        executable,
        [...args.slice(0, -plan.args.length), "prefix", "--global"],
        {
          cwd,
          encoding: "utf8",
          timeout: 10000,
          shell: false,
        },
      );
      const dir = prefix.stdout?.trim();
      if (prefix.status === 0 && dir && path.isAbsolute(dir)) {
        const bin = process.platform === "win32" ? dir : path.join(dir, "bin");
        if (locate(name, bin))
          process.env.PATH = [process.env.PATH, bin].join(path.delimiter);
      }
    }
  } finally {
    try {
      fs.rmdirSync(cwd);
    } catch {
      /* Leave any installer-created files untouched. */
    }
  }
}
