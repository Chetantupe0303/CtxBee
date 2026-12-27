import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { clean } from "./files";
import { modelArgs } from "./providers";

export const chatTools = ["codex", "copilot", "opencode", "ollama"];

// No user text in argv. Each CLI receives a single, closed input stream.
export function chatArgs(provider: string, model: string) {
  const flags = modelArgs(provider, model);
  switch (provider) {
    case "codex":
      return [
        "exec",
        "--ephemeral",
        "--sandbox",
        "workspace-write",
        "--skip-git-repo-check",
        "--color",
        "never",
        ...flags,
        "-",
      ];
    case "copilot":
      // Copilot treats -p as the entire prompt and ignores stdin when set.
      return ["--silent", "--stream", "on", "--allow-tool=write", ...flags];
    case "opencode":
      return ["run", ...flags];
    case "ollama":
      return flags;
    default:
      throw Error("Direct chat supports " + chatTools.join(", ") + ".");
  }
}

export type Request = {
  root: string;
  executable: string;
  args: string[];
  input: string;
};

export function respond(
  request: Request,
  print: (line: string) => void,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  return new Promise<string>((resolve, reject) => {
    const windows = process.platform === "win32";
    const child = spawn(request.executable, request.args, {
      cwd: request.root,
      shell: false,
      windowsHide: true,
      detached: !windows,
      stdio: "pipe",
      env: { ...process.env, NO_COLOR: "1" },
    });
    let error = "",
      output = "",
      pending = "",
      stopped = "";
    // npm entry points can start another process. Cancel only this turn's tree.
    function stop(reason: string) {
      if (stopped || !child.pid) return;
      stopped = reason;
      if (windows) {
        const taskkill = path.join(
          process.env.SystemRoot ?? "C:\\Windows",
          "System32",
          "taskkill.exe",
        );
        const killed = spawnSync(
          taskkill,
          ["/pid", String(child.pid), "/t", "/f"],
          {
            windowsHide: true,
            stdio: "ignore",
            timeout: 5000,
          },
        );
        if (killed.status !== 0) child.kill();
      } else {
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch {
          child.kill();
        }
      }
    }
    const cancel = () =>
      stop("Request cancelled. Check the project for partial edits.");
    signal.addEventListener("abort", cancel, { once: true });
    const timeout = setTimeout(() => stop("Provider timed out."), 15 * 60_000);
    function emit(line: string) {
      const text = stripVTControlCharacters(line).replace(
        /[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,
        "",
      );
      output += text + "\n";
      print(text);
    }
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
      if (stopped) return;
      pending += chunk;
      if (output.length + pending.length > 512_000)
        return stop("Response exceeded 512 KB.");
      const lines = pending.split(/\r?\n/);
      pending = lines.pop()!;
      for (const line of lines) emit(line);
    });
    // Diagnostics can include tool traces. They never enter the conversation.
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      error = (error + chunk).slice(-4096);
    });
    child.stdin.on("error", (e: NodeJS.ErrnoException) => {
      if (e.code !== "EPIPE") stop("Could not send the prompt.");
    });
    child.once("error", reject);
    child.once("close", (code) => {
      signal.removeEventListener("abort", cancel);
      clearTimeout(timeout);
      if (stopped) return reject(Error(stopped));
      if (pending) emit(pending);
      if (code !== 0 || !output.trim()) {
        const detail = clean(stripVTControlCharacters(error))
          .trim()
          .split("\n")
          .slice(-3)
          .join("\n");
        return reject(
          Error(
            "No completed reply. Check sign-in and permissions in the selected tool." +
              (detail ? "\n" + detail.slice(-600) : ""),
          ),
        );
      }
      resolve(output.trim());
    });
    child.stdin.end(request.input + "\n");
  });
}
