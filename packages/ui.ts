import { load } from "./store";
import { git, clean, needsProject } from "./files";
import { saves } from "./checkpoints";
import { read } from "./memory";
import { adapter } from "./providers";
import { nextChoice, priorityStatus, selection } from "./priority";
import { chatTools } from "./inference";
import fs from "node:fs";
export { paint, themes } from "./colors";
export { frame, introMs, beeMark } from "./animation";
export function nextAction({ p, state }: ReturnType<typeof load>) {
  if (needsProject(p.root)) {
    const recent = state.projects.find(
      (x) =>
        !needsProject(x.root) &&
        fs.statSync(x.root, { throwIfNoEntry: false })?.isDirectory(),
    );
    return recent
      ? {
          label: "open recent project " + recent.title,
          words: ["open", recent.title],
        }
      : { label: "choose your project folder", words: ["open"] };
  }
  if (state.priority?.length) {
    if (!state.offline && p.provider && adapter(p.provider).launchable)
      return { label: "open " + selection(p), words: ["launch"] };
    return { label: "review tool priority", words: ["priority"] };
  }
  if (!p.provider && !state.offline)
    return { label: "set tool priority", words: ["priority", "edit"] };
  if (!read(p.root))
    return { label: "create project memory", words: ["start"] };
  if (state.offline)
    return { label: "review project memory", words: ["memory"] };
  if (!p.provider || !adapter(p.provider).file)
    return { label: "choose an AI tool", words: ["connect"] };
  if (adapter(p.provider).launchable)
    return { label: "open " + p.provider, words: ["launch"] };
  return { label: "prepare notes for " + p.provider, words: ["resume"] };
}
export function chatHint({ p, state }: ReturnType<typeof load>) {
  if (needsProject(p.root) || state.offline || !p.provider) return;
  return chatTools.includes(p.provider)
    ? "Type a task  ·  /next  /chat  /help"
    : "/connect to choose a chat tool";
}
export function dashboard(
  data: ReturnType<typeof load>,
  width: number,
  ascii = false,
) {
  const { p, state } = data;
  const order = state.priority ?? [];
  const memory = !order.length && read(p.root);
  const upcoming = nextChoice(priorityStatus(order, selection(p)));
  const list = [
    (ascii ? "[B]" : "⣠⣶◆⣶⣄") +
      "  CtxBee  0.1.0    " +
      p.title +
      " / " +
      (git(p.root, "branch", "--show-current") || "no branch"),
    "",
    "Folder      " + p.root,
    "Selected    " +
      (selection(p) || "none") +
      (state.offline ? " (offline)" : ""),
    ...(order.length
      ? [
          "Priority    " + order.join(" -> "),
          upcoming
            ? "Switch      Type next for " + upcoming.label
            : "Switch      No other tool available",
        ]
      : ["Priority    Try: priority codex copilot"]),
    ...(memory ? ["Memory      ready"] : []),
    ...(memory && saves(p.root).length
      ? ["Checkpoint  " + saves(p.root)[0]]
      : []),
    "",
    chatHint(data)
      ? "Chat        " + chatHint(data)
      : "Enter       " + nextAction(data).label,
    "Up/Down  Menu    Ctrl+R  History    help all  Commands",
  ];
  return list.map((s) => clean(s).slice(0, width - 1)).join("\n");
}
