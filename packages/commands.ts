import { providers } from "./providers";
export const commands = `start init setup:Create project memory
home:Show dashboard
help ?:Browse commands
status:Inspect current project
clear cls:Clear screen
exit quit q:Close session
connect add link:Add and select an AI tool
install:Install and select an AI tool
priority:Set the order of tools and models
next:Select the next available tool or model
launch:Open a separate native session
ai:Check installed and selected AI tools
switch use change swap:Switch AI tools
usage quota limits:Show tool status and where to check usage
disconnect:Forget connection
local:Choose Ollama
offline:Disable external launches
projects:List workspaces
open:Choose a project folder
recent:Recently opened projects
rename:Change project label
remove:Forget registration
history:Recent Git commits and handoffs
memory:Read editable notes
sync:Refresh repository observations
context:Preview context
optimize:Choose budget
handoff:Prepare portable prompt
resume continue:Review and launch
save checkpoint snapshot:Capture eligible files
saves:List checkpoints
undo rollback:Preview recovery
restore:Recover one file
diff:Show working changes
learn:Explore structure
explain:Inspect source
viva:Practice project questions
quiz:Test recall
interview:Practice technical discussion
hackathon:Plan demo and tasks
theme:Preview colors
intro:Replay bee
settings config preferences:Motion preferences
shortcut:Manage shell shortcut
doctor:Inspect environment
update:Query npm version
version:Show version
privacy:Manage local records`
  .split("\n")
  .map((row) => {
    const [keys, label] = row.split(":");
    const [name, ...aliases] = keys.split(" ");
    return { name, aliases, label };
  });
export const names = commands.flatMap((c) => [c.name, ...c.aliases]);

// One shortlist for CLI help, the menu and the searchable palette.
export const quickCommands = [
  "priority",
  "next",
  "launch",
  "ai",
  "connect",
  "open",
  "help",
  "exit",
].map((name) => commands.find((c) => c.name === name)!);

export function help(all: boolean) {
  const list = all ? commands : quickCommands;
  return [
    all ? `All ${commands.length} commands` : "CtxBee · Project chat",
    "Type a development request directly. Use /ask to force prompt mode.",
    "/chat        Review recent messages     /new   Clear this chat",
    "/next        Switch tools and carry the conversation forward",
    "",
    ...list.map(
      ({ name, label, aliases }) =>
        name.padEnd(13) +
        label +
        (all && aliases.length ? "  (" + aliases.join(", ") + ")" : ""),
    ),
    "",
    "priority codex copilot          Set order without switching",
    "priority codex:MODEL copilot    Use a specific model ID",
    "Use /launch only for a separate session. Its chat stays in that tool.",
    ...(all
      ? []
      : [`help all     Show all ${commands.length} commands and aliases`]),
  ].join("\n");
}
export function parse(words: string[]) {
  const [key = "home", ...args] = words.slice(
    ["ctxbee", "c"].includes(words[0]) ? 1 : 0,
  );
  return {
    name: commands.find((c) => c.name === key || c.aliases.includes(key))?.name,
    args,
    key,
  };
}

// Keep explicit slash commands local, including misspellings. Ordinary prose
// such as "add a search bar" must not invoke the legacy "add" alias.
export function routeInput(line: string) {
  const explicit = line.startsWith("/");
  const text = explicit ? line.slice(1) : line;
  const words = text.split(/\s+/);
  const key = words[0];
  if (explicit && (key === "chat" || key === "new") && words.length === 1)
    return { action: key as "chat" | "new", message: "" };
  if (key === "ask")
    return { action: "ask" as const, message: text.slice(3).trimStart() };
  if (
    explicit ||
    key === "ctxbee" ||
    key === "c" ||
    (words.length === 1 && names.includes(key))
  )
    return { words };
  if (
    words.length === 2 &&
    (providers.has(words[1].toLowerCase()) ||
      words[1].toLowerCase() === "agy") &&
    [
      "connect",
      "install",
      "switch",
      "use",
      "disconnect",
      "add",
      "swap",
      "change",
      "link",
    ].includes(key)
  )
    return { words };
  if (
    text === "help all" ||
    [
      "priority",
      "offline",
      "open",
      "rename",
      "remove",
      "optimize",
      "resume",
      "handoff",
      "save",
      "undo",
      "restore",
      "theme",
      "settings",
      "shortcut",
      "privacy",
      "hackathon",
    ].includes(key)
  )
    return { words };
  return { action: "ask" as const, message: line };
}
export function fuzzy(q: string, list = names) {
  function distance(s: string) {
    let d = Array.from({ length: s.length + 1 }, (_, i) => i);
    for (const a of q.toLowerCase().slice(0, 64)) {
      let n = [d[0] + 1];
      for (let i = 0; i < s.length; i++)
        n.push(
          Math.min(
            n[i] + 1,
            d[i + 1] + 1,
            d[i] + Number(a !== s[i].toLowerCase()),
          ),
        );
      d = n;
    }
    return s.toLowerCase().startsWith(q.toLowerCase()) ? -1 : d[s.length];
  }
  return [...list].sort((a, b) => distance(a) - distance(b));
}
export function complete(input: string): string {
  if (input.startsWith("/")) {
    if (input.startsWith("//")) return input;
    const slash = ["/ask", "/chat", "/new"].find((key) =>
      key.startsWith(input),
    );
    return slash || "/" + complete(input.slice(1));
  }
  const prefix = input.match(/^(?:ctxbee|c) +/)?.[0] || "";
  const start = input.slice(prefix.length);
  const first = quickCommands.find((c) => c.name.startsWith(start))?.name;
  if (!prefix && start && "menu".startsWith(start)) return "menu";
  if (start.startsWith("help ") && "help all".startsWith(start))
    return prefix + "help all";
  return prefix + (first ?? names.find((n) => n.startsWith(start)) ?? start);
}
