import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { names } from "./commands";
export const base = path.resolve(
  process.env.CTXBEE_HOME || path.join(os.homedir(), ".ctxbee"),
);
export type Project = {
  root: string;
  title: string;
  provider?: string;
  events: string[];
  mode?: string;
  tasks: string[];
  deadline?: number;
};
export function load(root: string) {
  fs.mkdirSync(base, { recursive: true, mode: 0o700 });
  const file = path.join(base, "state.json");
  const before = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const state: {
    projects: Project[];
    connected: string[];
    history: string[];
    theme: string;
    quiet?: boolean;
    offline?: boolean;
    seen?: boolean;
    shortcut?: string;
  } = before
    ? JSON.parse(before)
    : { projects: [], connected: [], history: [], theme: "Hive" };
  const p: Project = state.projects.find((x) => x.root === root) ?? {
    root,
    title: path.basename(root),
    events: [],
    tasks: [],
  };
  function save(command?: string) {
    if (command && names.includes(command))
      state.history = [
        command,
        ...state.history.filter((x) => x !== command),
      ].slice(0, 50);
    const lock = file + ".lock";
    const fd = fs.openSync(lock, "wx");
    try {
      if ((fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "") !== before)
        throw Error("Data changed. Retry.");
      fs.writeFileSync(file + ".tmp", JSON.stringify(state), { mode: 0o600 });
      fs.renameSync(file + ".tmp", file);
    } finally {
      fs.closeSync(fd);
      fs.unlinkSync(lock);
    }
  }
  return { p, state, save };
}
