import { locate } from "./providers";
export function shortcut(name: string, disable = false) {
  if (!/^[a-z][a-z0-9_]{0,15}$/.test(name))
    throw Error("Use lowercase letters and digits");
  if (disable)
    return (
      "Close the session that enabled " +
      name +
      " to remove the temporary shortcut. No profile was edited."
    );
  if (locate(name)) return name + " already exists. Try shortcut set cb";
  return [
    "Run one in your shell. These session aliases expire on exit.",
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
  ].join("\\n");
}
