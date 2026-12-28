import examples from "./examples.json";
import { setupMotion } from "./setup";
import { revealTheme } from "./theme";
import pkg from "../../package.json";

const el = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const root = document.documentElement;
const dialog = el<HTMLDialogElement>("dialog");
const setup = setupMotion(dialog, el<HTMLImageElement>(".brand img"));
const codeButton =
  '<button data-copy aria-label="Copy command"><svg><use href="#sheets"/></svg></button>';
const motion = matchMedia("(prefers-reduced-motion: reduce)");
let paused = motion.matches;
const opening = el(".opening");
const details = el(".details");
let particles: ReturnType<typeof import("./particles").mount> | undefined;
const field = el(".field");
import("./particles")
  .then(({ mount }) => {
    particles = mount(field, paused || opening.inert);
  })
  .catch(() => field.classList.add("fallback"));

const bee = el<HTMLButtonElement>("#bee");
let art: ReturnType<typeof import("./bee").mount>;
function fallback() {
  bee.classList.add("fallback");
  bee.disabled = true;
}
import("./bee")
  .then(({ mount }) => {
    art = mount(bee, paused || opening.inert);
    if (!art) fallback();
  })
  .catch(fallback);
function syncPlayback() {
  const stop = paused || opening.inert;
  art?.setPaused(stop);
  particles?.setPaused(stop);
}
function setPaused(value: boolean) {
  paused = value;
  updateScroll();
  syncPlayback();
  if (value && dialog.open) setup.finish();
}
motion.addEventListener("change", () => setPaused(motion.matches));
bee.addEventListener("keydown", (event) => {
  if (
    event.key.toLowerCase() === "m" &&
    !event.repeat &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey
  )
    setPaused(!paused);
});

const themeButton = el<HTMLButtonElement>("#theme");
let light = root.classList.contains("light");
function theme(value: boolean) {
  root.classList.toggle("light", value);
  themeButton.title = value ? "Switch to dark mode" : "Switch to light mode";
  themeButton.setAttribute("aria-label", themeButton.title);
  try {
    localStorage.theme = value ? "light" : "dark";
  } catch {}
  particles?.refresh();
}
theme(light);
themeButton.onclick = () => {
  light = !light;
  revealTheme(themeButton, () => theme(light), paused);
};
el(".version").textContent = "v" + pkg.version;
const mobile = el("#mobile");
function nav(open: boolean) {
  mobile.setAttribute("aria-expanded", String(open));
}
mobile.onclick = () => nav(mobile.getAttribute("aria-expanded") !== "true");
document.addEventListener("click", (e) => {
  if (!mobile.contains(e.target as Node)) nav(false);
});

// Mark the section that has reached the reading area below the sticky header.
const sectionLinks = Array.from(
  document.querySelectorAll<HTMLAnchorElement>("header nav a[href^='#']"),
);
const sections = sectionLinks.map((link) => el(link.hash));
let currentSection = -1;
function updateSection() {
  const active = sections.findIndex((section) => {
    const { top, bottom } = section.getBoundingClientRect();
    return top <= innerHeight * 0.35 && bottom > innerHeight * 0.35;
  });
  if (active === currentSection) return;
  currentSection = active;
  sectionLinks.forEach((link, index) => {
    if (index === active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}
const main = el("#main");
const reveal = new IntersectionObserver(
  (entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("entered");
      observer.unobserve(entry.target);
    }
  },
  { threshold: 0.12, rootMargin: "0px 0px -5% 0px" },
);
sections.forEach((section) => reveal.observe(section));

let scrollFrame = 0;
let previousProgress = -1;
function updateScroll() {
  scrollFrame = 0;
  updateSection();
  const top = details.getBoundingClientRect().top;
  const progress = paused ? 0 : Math.min(1, Math.max(0, 1 - top / innerHeight));
  main.classList.toggle("scroll-motion", !paused);
  if (progress === previousProgress) return;
  previousProgress = progress;
  opening.style.setProperty("--progress", progress.toFixed(4));
  opening.toggleAttribute("data-leaving", progress > 0);
  if (opening.inert !== (progress === 1)) {
    opening.inert = progress === 1;
    syncPlayback();
  }
}
function scheduleScroll() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
}
new ResizeObserver(([entry]) => {
  opening.style.setProperty(
    "--opening-height",
    entry.contentRect.height + "px",
  );
  scheduleScroll();
}).observe(opening);
window.addEventListener("scroll", scheduleScroll, { passive: true });
window.addEventListener("resize", scheduleScroll);
updateScroll();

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
el("#start").onclick = () => {
  dialog.showModal();
  setup.open(paused);
};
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
const toolIcons = Array.from(
  document.querySelectorAll<HTMLImageElement>(".tool img"),
);
const tools = toolIcons.map((icon) => icon.parentElement!.textContent!.trim());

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
  b.append(toolIcons[i].cloneNode(), tool);
  b.onclick = () => advance(i, "/connect " + tool.toLowerCase());
  el(".choose").append(b);
  return b;
});
let current = 0,
  step = 0;
function line(who: string, text: string) {
  const p = document.createElement("p");
  const label = document.createElement(who === "You" ? "strong" : "b");
  label.textContent = who + " › ";
  p.append(label, text);
  log.append(p);
}
function handoff(command: string, destination: string, atEnd: boolean) {
  const row = document.createElement("p");
  row.className = atEnd ? "keep end" : "keep";
  const code = document.createElement("code");
  code.textContent = command;
  const trail = document.createElement("span");
  trail.className = "trail";
  trail.setAttribute("aria-hidden", "true");
  row.append(code, trail, "→ " + destination);
  log.append(row);
}
function select(i: number) {
  current = i;
  buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
}
function turn() {
  const [question, answer] = exchanges[step];
  line("You", question);
  line(tools[current], answer);
  el("#exchanges").textContent =
    step === 0 ? "1 exchange" : step + 1 + " exchanges";
}
function reset() {
  step = 0;
  select(0);
  log.replaceChildren();
  turn();
  el("#next span").textContent = "Switch to Copilot";
  el("#next kbd").hidden = false;
}
function advance(i: number, command: string) {
  if (current === i) return;
  select(i);
  const atEnd = step === exchanges.length - 1;
  log.querySelector(".end")?.remove();
  handoff(command, tools[i], atEnd);
  if (atEnd) {
    log.scrollTop = log.scrollHeight;
    return;
  }
  step++;
  turn();
  el("#next span").textContent =
    "Switch to " + tools[(current + 1) % tools.length];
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
advance(1, "/next");
log.scrollTop = 0;
