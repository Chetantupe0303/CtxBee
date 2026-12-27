import examples from "./examples.json";
import pkg from "../../package.json";

const el = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const root = document.documentElement;
const dialog = el<HTMLDialogElement>("dialog");
const codeButton =
  '<button data-copy aria-label="Copy command"><svg><use href="#sheets"/></svg></button>';
const motion = el<HTMLButtonElement>("#motion");
const bee = el<HTMLButtonElement>("#bee");
let art: ReturnType<typeof import("./bee").mount>;
function fallback() {
  bee.classList.add("fallback");
  bee.disabled = true;
  motion.hidden = true;
}
import("./bee")
  .then(({ mount }) => {
    art = mount(bee);
    if (!art) fallback();
  })
  .catch(fallback);
function theme(value = root.classList.contains("light")) {
  root.classList.toggle("light", value);
  const button = el("#theme");
  button.title = value ? "Switch to dark mode" : "Switch to light mode";
  button.setAttribute("aria-label", button.title);
  try {
    localStorage.theme = value ? "light" : "dark";
  } catch {}
  art?.refresh();
}
theme();
el("#theme").onclick = () => theme(!root.classList.contains("light"));
el(".version").textContent = "v" + pkg.version;
const mobile = el("#mobile");
function nav(open: boolean) {
  mobile.setAttribute("aria-expanded", String(open));
}
mobile.onclick = () => nav(mobile.getAttribute("aria-expanded") !== "true");
document.addEventListener("click", (e) => {
  if (!mobile.contains(e.target as Node)) nav(false);
});

function snippet(title: string, command: string) {
  const step = document.createElement("div");
  step.innerHTML =
    '<label></label><div class="snippet"><code></code>' + codeButton + "</div>";
  step.querySelector("label")!.textContent = title;
  step.querySelector("code")!.textContent = command;
  step.querySelector("button")!.setAttribute("aria-label", "Copy " + title);
  el("#steps").append(step);
}
snippet(
  "Build in the CtxBee source folder",
  "pnpm install --frozen-lockfile\npnpm build\nnpm pack",
);
snippet(
  "Install the local package",
  "npm install -g ./ctxbee-" + pkg.version + ".tgz",
);
snippet("Run in your project folder", "ctxbee");
snippet("Choose an AI tool inside CtxBee", "/connect");
el("#start").onclick = () => dialog.showModal();
el("#reference").onclick = el("#close").onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialog.close();
  }
};
const message = el("output");
let timer = 0;
document.addEventListener("click", async (e) => {
  const button = (e.target as Element).closest("button[data-copy]");
  if (!button) return;
  const code = button.parentElement!.querySelector("code")!;
  let copied = false;
  try {
    await navigator.clipboard.writeText(code.textContent!);
    copied = true;
  } catch {
    const selection = getSelection();
    const range = document.createRange();
    range.selectNodeContents(code);
    selection?.removeAllRanges();
    selection?.addRange(range);
    try {
      copied = document.execCommand("copy");
    } catch {}
    if (copied) selection?.removeAllRanges();
  }
  if (copied) {
    art?.pulse();
    const icon = button.querySelector("use")!;
    icon.setAttribute("href", "#tick");
    window.setTimeout(() => icon.setAttribute("href", "#sheets"), 1600);
  }
  clearTimeout(timer);
  (dialog.open ? dialog : document.body).append(message);
  message.textContent = copied
    ? "Copied"
    : "Select the command and copy it manually";
  timer = window.setTimeout(
    () => (message.textContent = ""),
    copied ? 1700 : 4500,
  );
});
const search = el<HTMLInputElement>(".search input");
const list = el("#commandList");
function render(category: string) {
  const query = search.value.trim().toLowerCase().replace(/^\//, "");
  const matches = ([cmd]: string[]) => Number(cmd.startsWith("/" + query));
  const rows = query
    ? Object.values(examples)
        .flat()
        .filter((row) => row.join(" ").toLowerCase().includes(query))
        .sort((a, b) => matches(b) - matches(a))
    : examples[category as keyof typeof examples];
  list.replaceChildren();
  el("#groups")
    .querySelectorAll("button")
    .forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        String(!query && b.textContent === category),
      ),
    );
  for (const [cmd, desc] of rows) {
    const row = document.createElement("div");
    row.className = "cmd";
    row.innerHTML = "<code></code><p></p>" + codeButton;
    row.querySelector("code")!.textContent = cmd;
    row.querySelector("p")!.textContent = desc;
    row.querySelector("button")!.setAttribute("aria-label", "Copy " + cmd);
    list.append(row);
  }
  if (!rows.length)
    list.innerHTML =
      '<p class="empty">No matches in these examples. Try “chat” or “project”.</p>';
}
for (const category of Object.keys(examples)) {
  const b = document.createElement("button");
  b.textContent = category;
  b.onclick = () => {
    search.value = "";
    render(category);
  };
  el("#groups").append(b);
}
search.oninput = () => render("Start here");
render("Start here");
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") nav(false);
  if (
    e.key === "/" &&
    e.target !== search &&
    !dialog.open &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey
  ) {
    e.preventDefault();
    search.focus({ preventScroll: true });
    el("#commands").scrollIntoView();
  }
});

// A local, scripted example. The conversation belongs to the project, not a tool.
const tools = ["Codex", "Copilot", "OpenCode", "Ollama"];
const order = "/priority " + tools.join(" ").toLowerCase();
const exchanges = [
  [
    "Plan a search box for the product list.",
    "Filter by product title as the user types. Ignore case.",
  ],
  [
    "How would you test that?",
    "Search for ‘tea’ and check that ‘Green Tea’ appears.",
  ],
  [
    "What about an empty query?",
    "Clear the search and check that all products return.",
  ],
  [
    "And when there’s no match?",
    "Show ‘No products found’ with a button to clear the search.",
  ],
  [
    "Give me a test name for that button.",
    "clearSearchRestoresAllProductsAfterNoMatch",
  ],
];
const log = el("#log");
const buttons = tools.map((tool, i) => {
  const b = document.createElement("button");
  b.textContent = tool;
  b.onclick = () => advance(i, "/connect " + tool.toLowerCase());
  el(".choose").append(b);
  return b;
});
let current = 0,
  step = 0;
function line(who: string, text: string, kind = "") {
  const p = document.createElement("p");
  p.className = kind;
  const label = document.createElement(who === "You" ? "strong" : "b");
  label.textContent = who ? who + " › " : "";
  p.append(label, text);
  log.append(p);
}
function select(i: number) {
  current = i;
  buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
}
function turn() {
  const [question, answer] = exchanges[step];
  line("You", question);
  line(tools[current], answer);
}
function reset() {
  step = 0;
  select(0);
  log.replaceChildren();
  line("", order, "keep");
  turn();
  el("#next span").textContent = "Next tool";
  el("#next kbd").hidden = false;
}
function advance(i: number, command: string) {
  if (current === i) return;
  select(i);
  if (step === exchanges.length - 1) {
    log.querySelector(".end")?.remove();
    line(
      "",
      command + "  →  " + tools[i] + "  ·  5 exchanges kept",
      "keep end",
    );
    log.scrollTop = log.scrollHeight;
    return;
  }
  line("", command + "  →  " + tools[i], "keep");
  step++;
  turn();
  if (step === exchanges.length - 1) {
    el("#next span").textContent = "Replay example";
    el("#next kbd").hidden = true;
  }
  log.scrollTop = log.scrollHeight;
}
el("#next").onclick = () =>
  step === exchanges.length - 1
    ? reset()
    : advance((current + 1) % tools.length, "/next");
el("#reset").onclick = reset;
reset();
