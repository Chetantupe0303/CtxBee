import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { base } from "./store";
import { clean, git, scan } from "./files";
export function folder(root: string) {
  const dir = path.join(base, createHash("sha256").update(root).digest("hex"));
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  return dir;
}
export const notes = (root: string) => path.join(folder(root), "memory.md");
export function read(root: string) {
  return fs.existsSync(notes(root)) ? fs.readFileSync(notes(root), "utf8") : "";
}
export function sync(root: string) {
  const files = scan(root);
  let deps: string[] = [];
  try {
    const pkg = JSON.parse(files.get("package.json") || "{}");
    deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  } catch {}
  const marker = "\n## Observed by CtxBee";
  const user =
    read(root).split(marker)[0] ||
    "# Project notes\nObjective: \nDescription: \nArchitecture: \nConventions: \nCompleted: \nPending: \nDecisions: \nErrors: \nTests passed: \nNext: \n";
  const facts = [
    git(root, "status", "--short", "--branch").slice(0, 2000),
    git(root, "log", "-5", "--oneline"),
    "Dependencies: " + deps.join(", "),
    "Types: " +
      [...new Set([...files.keys()].map((f) => path.extname(f)))].join(" "),
    "Files: " + [...files.keys()].slice(0, 80).join(", "),
  ];
  const body = user + marker + "\n" + clean(facts.join("\n"));
  if (body !== read(root)) fs.writeFileSync(notes(root), body, { mode: 0o600 });
  return notes(root);
}
