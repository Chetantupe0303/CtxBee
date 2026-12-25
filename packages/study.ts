import { Project } from "./store";
export function explain(source: string) {
  const lines = source.split("\n");
  const symbols = lines.filter((x) =>
    /\b(class|function|def|interface|const|fn)\s+\w+/.test(x),
  );
  return [
    lines.length + " lines · " + symbols.length + " declaration candidates",
    ...symbols.slice(0, 8),
    /\b(await|async)\b/.test(source)
      ? "Async code: trace where execution pauses and check rejection handling."
      : "Trace one input through the return path.",
    "Debug: isolate the smallest failing input and compare expected vs actual output.",
  ].join("\n");
}
export function sprint(p: Project, args: string[]) {
  const [op, value] = args;
  if (op === "timer" && Number(value) > 0 && Number(value) <= 10080)
    p.deadline = Date.now() + Number(value) * 60000;
  if (op === "add" && value) p.tasks.push("[ ] " + args.slice(1).join(" "));
  if (op === "done" && p.tasks[Number(value) - 1])
    p.tasks[Number(value) - 1] = p.tasks[Number(value) - 1].replace(
      "[ ]",
      "[x]",
    );
  return [
    "hackathon timer MIN | add TASK | done NUMBER",
    p.deadline
      ? Math.max(0, Math.ceil((p.deadline - Date.now()) / 60e3)) +
        " minutes left"
      : "No deadline",
    ...p.tasks.map((x, i) => i + 1 + " " + x),
    "README: install, sample input, expected output",
    "Demo: problem → working feature → impact",
    "Submit: check license, repository access and demo link",
  ].join("\n");
}
