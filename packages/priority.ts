import { adapter, modelArgs, providers } from "./providers";
import type { Project } from "./store";

export function selection({ provider, model }: Project) {
  return provider && model ? provider + ":" + model : provider;
}

// Split only the first colon. Ollama model tags can contain another one.
function choice(entry: string) {
  const i = entry.indexOf(":");
  const provider = (i < 0 ? entry : entry.slice(0, i)).toLowerCase();
  if (!providers.has(provider))
    throw Error("Choose a tool from " + [...providers.keys()].join(", "));
  const model = i < 0 ? undefined : entry.slice(i + 1);
  if (model === "") throw Error("Provide a model ID after " + provider + ":");
  if (model) modelArgs(provider, model);
  return { provider, model, label: model ? provider + ":" + model : provider };
}

export function parsePriority(entries: string[]) {
  // The menu accepts a list, a pasted command, or the displayed order.
  const input = entries
    .join(" ")
    .trim()
    .replace(/^(?:(?:ctxbee|c)\s+)?priority(?:\s+|$)/i, "");
  if (input === "clear") return [];
  const tools = input.split(/(?:\s|,|->|→)+/).filter(Boolean);
  if (!tools.length) throw Error("Enter at least one tool.");
  const order = tools.map((entry) => choice(entry).label);
  if (new Set(order).size !== order.length)
    throw Error("List each tool and model combination only once.");
  return order;
}

export function priorityStatus(order: string[], current?: string) {
  return order.map((entry) => {
    const item = choice(entry);
    const tool = adapter(item.provider);
    return {
      ...item,
      selected: current === item.label,
      available: tool.launchable,
      status: tool.launchable
        ? "Installed"
        : tool.file
          ? "Manual only"
          : "Not found",
    };
  });
}

// Inspect at most one full cycle. Never retry the current selection.
export function nextChoice(list: ReturnType<typeof priorityStatus>) {
  const start = list.findIndex((item) => item.selected);
  for (let step = 1; step <= list.length; step++) {
    const item = list[(start + step) % list.length];
    if (!item.selected && item.available) return item;
  }
}
