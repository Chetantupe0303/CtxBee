import { locate } from "./providers";
import fs from "node:fs";
import path from "node:path";
import { base } from "./store";
export function shortcut(name: string, disable = false) {
  if (
    name === "ctxbee" ||
    /^(con|prn|aux|nul|com\d|lpt\d)$/.test(name) ||
    !/^[a-z][a-z0-9_]{0,15}$/.test(name)
  )
    throw Error("Use lowercase letters and digits");
  const bin = path.join(base, "bin");
  const win = process.platform === "win32";
  const file = path.join(bin, name + (win ? ".cmd" : ""));
  const content = win
    ? "@echo off\r\n@ctxbee %*\r\n"
    : '#!/bin/sh\nexec ctxbee "$@"\n';
  const exists = fs.existsSync(file);
  if (
    exists &&
    (fs.lstatSync(file).isSymbolicLink() ||
      fs.readFileSync(file, "utf8") !== content)
  )
    throw Error("Unmanaged shortcut. Try cb");
  if (disable) {
    if (exists) fs.unlinkSync(file);
    return "Shortcut disabled. Close any session with a temporary alias.";
  }
  const found = locate(name);
  if (found && found !== file)
    return name + " already exists. Try shortcut set cb";
  fs.mkdirSync(bin, { recursive: true, mode: 0o700 });
  if (!exists) fs.writeFileSync(file, content, { mode: 0o700, flag: "wx" });
  return [
    "Append " +
      bin +
      " to PATH after checking aliases, or use a session alias below.",
    "PowerShell   if (!(Get-Command " +
      name +
      " -ErrorAction SilentlyContinue)) { New-Alias " +
      name +
      " ctxbee }",
    "Bash / Zsh   type " +
      name +
      " >/dev/null 2>&1 || alias " +
      name +
      "=ctxbee",
    "Fish         type -q " + name + "; or alias " + name + " ctxbee",
    "CMD          Check where " +
      name +
      " and doskey /macros first. If free: doskey " +
      name +
      "=ctxbee $*",
  ].join("\n");
}
