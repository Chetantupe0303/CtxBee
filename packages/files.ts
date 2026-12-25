import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import ignore from "ignore";
import { base } from "./store";
export function git(root: string, ...args: string[]) {
  try {
    return execFileSync(
      "git",
      ["--no-pager", "-c", "core.fsmonitor=false", ...args],
      {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        timeout: 5000,
      },
    ).trimEnd();
  } catch {
    return "";
  }
}
export function clean(s: string) {
  return s
    .replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e]/g, " ")
    .replace(
      /^.*(?:password|secret|api[_-]?key|token\s*[:=]|authorization:|bearer |sk-|gh[pous]_|AKIA|:\/\/[^/\s]+:[^/\s]+@).*$/gim,
      "[redacted]",
    )
    .replace(/[A-Za-z0-9_+-]{40,}/g, "[redacted]");
}
export function safe(root: string, f: string) {
  if (!f || /[:\\\x00-\x1f]/.test(f)) throw Error("Invalid path");
  let cur = root;
  for (const bit of f.split("/")) {
    if (!bit || bit === "." || bit === ".." || /^\.git$/i.test(bit))
      throw Error("Invalid component");
    cur = path.join(cur, bit);
    if (fs.lstatSync(cur).isSymbolicLink()) throw Error("Link refused");
  }
  if (!fs.statSync(cur).isFile()) throw Error("Expected file");
  return cur;
}
export function needsProject(root: string) {
  const dir = path.resolve(root);
  return (
    path.relative(os.homedir(), dir) === "" || dir === path.parse(dir).root
  );
}
export function scan(root: string) {
  if (needsProject(root))
    throw Error(
      "Choose a project folder first. Type open to avoid scanning your whole home folder or drive.",
    );
  const files = new Map<string, string>();
  let bytes = 0;
  function walk(dir: string, rules: ((f: string) => boolean)[]) {
    if (path.resolve(root, dir) === path.resolve(base)) return;
    const local = ignore();
    for (const n of [".gitignore", ".ctxbeeignore"]) {
      try {
        const file = safe(root, dir + n);
        if (fs.statSync(file).size < 100000)
          local.add(fs.readFileSync(file, "utf8"));
      } catch {}
    }
    const filters = [
      ...rules,
      (f: string) => local.ignores(f.slice(dir.length)),
    ];
    for (const e of fs.readdirSync(path.join(root, dir), {
      withFileTypes: true,
    })) {
      const f = dir + e.name;
      if (
        e.isSymbolicLink() ||
        /^(\.|node_modules$|dist$|build$|target$|coverage$|vendor$|out$)|secret|credential|password|private|\.lock$|lock\.json$|\.(pem|key|p12|pfx|crt|map|min.js|env|kdbx|sqlite|log)$/i.test(
          e.name,
        ) ||
        filters.some((test) => test(f + (e.isDirectory() ? "/" : "")))
      )
        continue;
      if (e.isDirectory()) {
        walk(f + "/", filters);
        continue;
      }
      if (!e.isFile()) continue;
      const file = safe(root, f),
        size = fs.statSync(file).size;
      if (size > 128000) continue;
      if ((bytes += size) > 32000000 || files.size >= 5000)
        throw Error("Narrow scan using .ctxbeeignore");
      const s = fs.readFileSync(file, "utf8");
      if (!/[\0\ufffd]|BEGIN .*PRIVATE KEY/.test(s)) files.set(f, s);
    }
  }
  walk("", []);
  return files;
}
