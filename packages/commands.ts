export const commands = `start init setup:Create project memory
home:Show dashboard
help ?:Browse commands
status:Inspect current project
clear cls:Clear screen
exit quit q:Close session
connect add link:Add an AI tool
install:Install and select an AI tool
launch:Open the selected AI tool in this folder
ai:Check installed and selected AI tools
switch use change swap:Switch AI tools
usage quota limits:Find provider usage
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
export function complete(input: string) {
  const prefix = input.match(/^(?:ctxbee|c) +/)?.[0] || "";
  const start = input.slice(prefix.length);
  return prefix + (names.find((n) => n.startsWith(start)) || start);
}
