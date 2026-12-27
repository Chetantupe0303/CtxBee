import fs from "node:fs";
import path from "node:path";
import { help, fuzzy, parse } from "./commands";
import {
  nextChoice,
  parsePriority,
  priorityStatus,
  selection,
} from "./priority";
import { load } from "./store";
import { clean, git, scan, needsProject } from "./files";
import { sync, notes, read, folder } from "./memory";
import { snapshot, changes, saves } from "./checkpoints";
import { adapter, providers, locate } from "./providers";
import { chatTools } from "./inference";
import { chatStatus } from "./chat";
import { offers, installPlan, verifyTool } from "./install";
import { pack, budgets } from "./context";
import { dashboard, themes } from "./ui";
import { shortcut } from "./shortcut";
import { explain, sprint } from "./study";
export interface IO {
  root: string;
  width: number;
  ascii: boolean;
  pick: (title: string, items: string[]) => Promise<string>;
  ask: (title: string) => Promise<string>;
  show: (s: string, dashboard?: boolean) => void;
  intro: () => Promise<void>;
  launch: (name: string, root: string, model: string) => void;
  install?: (name: string) => void;
}
export async function run(io: IO, words: string[]) {
  const { name, args, key } = parse(words);
  if (!name)
    throw Error("Unknown command. Did you mean " + fuzzy(key)[0] + "?");
  const r = io.root,
    d = load(r),
    { state: s, p } = d;
  const pick = async (title: string, items: string[], arg?: string) => {
    if (!items.length) throw Error("No choices available for " + title);
    const v = arg || (await io.pick(title, items));
    if (!items.includes(v)) throw Error("Select one of " + items.join(", "));
    return v;
  };
  const confirm = async (title: string) => {
    if ((await pick(title, ["Cancel", "Approve"])) !== "Approve")
      throw Error("Cancelled");
  };
  const register = (project = p) => {
    if (needsProject(project.root)) return;
    s.projects = [
      project,
      ...s.projects.filter((x) => x.root !== project.root),
    ];
  };
  const all = [...providers.keys()];
  const statusLabel = (n: string) =>
    n.padEnd(15) +
    (!adapter(n).file
      ? "Not found"
      : p.provider === n
        ? "Selected"
        : s.connected.includes(n)
          ? "Added"
          : "Installed");
  const projects = s.projects.map((x) => x.title);
  const toolLabel = (n: string) =>
    statusLabel(n) +
    (chatTools.includes(n) ? "   Chat" : "   No built-in chat") +
    (offers.has(n) ? "   " + offers.get(n) : "");
  function selectionHelp(n: string, title = n + " selected.") {
    const lines = [title];
    if (!chatTools.includes(n)) {
      const installed = chatTools.filter((tool) => adapter(tool).file);
      lines.push(
        "CtxBee detected " +
          providers.get(n) +
          ", but has no built-in chat for " +
          n +
          ".",
      );
      lines.push(
        installed.length
          ? "For chat, type /connect " + installed[0] + "."
          : "Type /install to choose a chat tool.",
      );
    } else {
      if (!needsProject(r)) {
        const context = chatStatus(r);
        if (context) lines.push(context);
        if (!s.offline) lines.push("Type your task here.");
      }
      if (n !== "ollama") lines.push("Sign-in is unverified.");
    }
    if (needsProject(r))
      lines.push("You are outside a project. Type /open to choose a folder.");
    return lines.join("\n");
  }
  let result = "",
    launch: (() => void) | undefined;
  const arg = args.join(" ");
  const order = s.priority ?? [];
  const geminiNotice =
    "Gemini CLI no longer supports Google sign-in for personal accounts.";
  function launchHint() {
    return p.provider
      ? "Launch still opens " + selection(p) + "."
      : "No tool selected.";
  }
  function orderReport() {
    const list = priorityStatus(order, selection(p));
    return [
      "Priority (all projects) · Selected here: " + (selection(p) ?? "none"),
      ...list.map(
        (item, i) =>
          (item.selected ? "* " : "  ") +
          (i + 1) +
          ". " +
          item.label +
          "  " +
          item.status,
      ),
      ...(list.length ? [] : ["No order set. Try: priority codex copilot"]),
      ...(p.provider === "gemini" ? [geminiNotice] : []),
      "Only next advances. Login and quota are checked in each tool.",
    ].join("\n");
  }
  function opened(root: string) {
    const project = load(root).p;
    if (!order.length) project.provider ??= p.provider;
    if (!s.projects.some((x) => x.title === project.title && x.root !== root))
      register(project);
    io.root = root;
    return (
      "Opened " +
      project.title +
      (project.provider ? " with " + project.provider + " selected." : ".") +
      "\n" +
      root
    );
  }
  switch (name) {
    case "home":
    case "status":
      result = dashboard(d, io.width, io.ascii);
      break;
    case "help":
      result = help(arg === "all");
      break;
    case "version":
      result = "0.1.0";
      break;
    case "clear":
    case "exit":
      return name;
    case "intro":
      // Onboarding may persist preferences while the animation runs.
      return io.intro();
    case "theme":
      s.theme = result = await pick("Theme", [...themes.keys()], arg);
      break;
    case "settings":
      s.quiet =
        (await pick("Motion", ["reduced", "normal"], arg)) === "reduced";
      result = "Motion saved";
      break;
    case "start":
    case "sync":
      if (s.projects.some((x) => x.title === p.title && x.root !== r))
        throw Error("Run rename NEW_NAME first");
      sync(r);
      result = "Project memory ready. Type memory to read it.";
      register();
      break;
    case "memory":
      result = notes(r) + "\n" + (read(r) || "Run start");
      break;
    case "projects":
    case "recent":
      result =
        s.projects.map((x) => x.title + "  " + x.root).join("\n") ||
        "Run start";
      break;
    case "open":
    case "remove": {
      const browse = "Enter a folder path...";
      const title =
        name === "open"
          ? arg ||
            (await io.pick("Open a project", [
              ...s.projects
                .filter((x) => !needsProject(x.root))
                .map((x) => x.title),
              browse,
            ]))
          : await pick("Remove project", projects, arg);
      if (name === "open" && (!projects.includes(title) || title === browse)) {
        const entered = (
          title === browse
            ? await io.ask("Paste your project folder path")
            : title
        )
          .trim()
          .replace(/^"(.*)"$/, "$1");
        const target = path.resolve(r, entered);
        if (
          !entered ||
          !fs.statSync(target, { throwIfNoEntry: false })?.isDirectory()
        )
          throw Error(
            "Folder not found. Type open and paste the full folder path.",
          );
        const root = fs.realpathSync(target);
        if (needsProject(root))
          throw Error("Select a project inside that folder.");
        result = opened(root);
        break;
      }
      const x = s.projects.find((x) => x.title === title)!;
      if (name === "remove") {
        await confirm(
          "Unregister " + title + "? Files and local backups remain.",
        );
        s.projects = s.projects.filter((y) => y !== x);
        result = "Unregistered";
      } else {
        result = opened(fs.realpathSync(x.root));
      }
      break;
    }
    case "rename": {
      const label = arg || (await io.ask("New project name"));
      if (!label.trim() || projects.includes(label))
        throw Error("Choose a unique name");
      p.title = result = label;
      register();
      break;
    }
    case "history":
      result = [git(r, "log", "-10", "--oneline"), ...p.events].join("\n");
      break;
    case "diff":
      result =
        git(r, "status", "--short") +
        "\n" +
        git(r, "diff", "--no-ext-diff", "--no-textconv", "HEAD");
      break;
    case "save":
      result = snapshot(r, arg || "checkpoint");
      break;
    case "saves":
      result = saves(r).join("\n") || "No checkpoints";
      break;
    case "undo":
    case "restore": {
      const id = await pick("Checkpoint", saves(r), args[0]);
      const list = changes(r, id);
      if (!list.length) {
        result = "No changed existing files";
        break;
      }
      const file = await pick(
        "Changed file",
        list.map((x) => x.f),
        args.slice(1).join(" "),
      );
      const item = list.find((x) => x.f === file)!;
      io.show(item.preview);
      if (name === "restore") {
        await confirm("Replace " + file + " after creating recovery snapshot?");
        result = item.restore();
      }
      break;
    }
    case "priority": {
      let updated: string[];
      if (arg === "edit") {
        io.show(
          orderReport() +
            "\nTools: " +
            all.join(", ") +
            "\nEnter tool names in order, for example: codex copilot",
        );
        while (true) {
          const line = (await io.ask("New order (Enter to keep)")).trim();
          if (!line) return;
          try {
            updated = parsePriority([line]);
            break;
          } catch (error) {
            io.show(
              "Order not saved. " +
                (error as Error).message +
                "\n" +
                launchHint() +
                " Try: codex copilot",
            );
          }
        }
      } else if (!args.length) {
        io.show(
          orderReport() +
            "\nType priority edit to set the order or priority clear to remove it.",
        );
        return;
      } else {
        updated = parsePriority(args);
      }
      if (!updated.length) {
        delete s.priority;
        result = "Priority cleared. " + launchHint();
        break;
      }
      s.priority = updated;
      // Preserve a legacy single-tool default when enabling priority.
      if (
        !order.length &&
        p.provider &&
        !s.preferred &&
        s.connected.length === 1
      )
        register();
      const upcoming = nextChoice(priorityStatus(updated, selection(p)));
      result =
        "Priority saved: " +
        s.priority.join(" -> ") +
        "\n" +
        launchHint() +
        (upcoming
          ? " Type next to select " + upcoming.label + "."
          : " No other tool is launchable.");
      break;
    }
    case "next": {
      if (needsProject(r)) throw Error("Open a project first.");
      if (!order.length)
        throw Error("Set an order first: priority codex copilot");
      const item = nextChoice(priorityStatus(order, selection(p)));
      if (!item)
        throw Error(
          "No other launchable choice. Selection unchanged.\n" + orderReport(),
        );
      if (!s.connected.includes(item.provider)) s.connected.push(item.provider);
      p.provider = item.provider;
      p.model = item.model;
      register();
      result = selectionHelp(item.provider, "Selected " + item.label + ".");
      break;
    }
    case "ai":
    case "usage":
    case "doctor":
      result =
        (order.length ? orderReport() + "\n\n" : "") +
        all
          .map(
            (n) =>
              toolLabel(n) +
              (name === "doctor" && adapter(n).file
                ? "\n  " + adapter(n).file
                : ""),
          )
          .join("\n") +
        "\n\nSign-in and usage are checked in each AI tool." +
        "\nType priority to review the order, or connect to select a tool.";
      if (name === "doctor")
        result +=
          "\nNode " +
          process.version +
          " · Git " +
          git(r, "--version") +
          " · c " +
          (locate("c") || "check shell aliases");
      break;
    case "launch": {
      if (needsProject(r)) throw Error("Open a project first.");
      if (s.offline)
        throw Error("Offline mode is on. Type offline off to allow launching.");
      if (!p.provider) throw Error("Choose an AI tool first with connect.");
      const n = p.provider,
        a = adapter(n);
      if (!a.launchable)
        throw Error("Open " + n + " manually in your project terminal.");
      io.show(
        (n === "gemini" ? geminiNotice + "\n" : "") +
          "Open " +
          selection(p) +
          " in " +
          r +
          "?\nIt can read this folder. No handoff is sent.\n" +
          a.target,
      );
      const choice = await pick("Allow access to this project?", [
        "Go back",
        "Open " + n,
      ]);
      if (choice === "Go back") return;
      const model =
        p.model ?? (n === "ollama" ? await io.ask("Installed model") : "");
      launch = () => io.launch(n, r, model);
      break;
    }
    case "install":
    case "connect":
    case "local":
    case "switch":
    case "disconnect": {
      const choices =
        name === "install"
          ? [...offers.keys()].filter((n) => installPlan(n))
          : name === "connect" || name === "local"
            ? all
            : s.connected;
      if (!choices.length)
        throw Error("No AI tools added yet. Type connect to choose one.");
      const labels = choices.map((n) =>
        name === "install" && !adapter(n).file
          ? n.padEnd(14) + "Install   " + offers.get(n)
          : toolLabel(n),
      );
      const n =
        name === "local"
          ? "ollama"
          : arg
            ? arg.toLowerCase() === "agy"
              ? "antigravity"
              : arg.toLowerCase()
            : choices[
                labels.indexOf(
                  await io.pick(
                    name === "install"
                      ? "Install an AI tool"
                      : name === "disconnect"
                        ? "Remove from CtxBee"
                        : name === "switch"
                          ? "Switch AI tools"
                          : "Add an AI tool",
                    labels,
                  ),
                )
              ];
      if (!choices.includes(n))
        throw Error(
          "Choose " + choices.join(", ") + " or type connect to see all tools.",
        );
      if (name === "disconnect") {
        s.connected = s.connected.filter((x) => x !== n);
        s.priority = order.filter((entry) => entry.split(":")[0] !== n);
        if (!s.priority.length) delete s.priority;
        if (s.preferred === n) delete s.preferred;
        for (const x of s.projects)
          if (x.provider === n) {
            delete x.provider;
            delete x.model;
          }
        result =
          "Removed " + n + " from CtxBee. Your provider login is unchanged.";
        break;
      }
      const binary = providers.get(n)!;
      let needsInstall = !adapter(n).file;
      if (name === "install" && !needsInstall) {
        if (s.offline)
          throw Error(
            "Offline mode is on. Cannot run a provider version check.",
          );
        try {
          verifyTool(n);
          result =
            n + " passed --version. Type connect " + n + " to select it.";
          break;
        } catch (error) {
          io.show(String(error));
          needsInstall = true;
        }
      }
      if (needsInstall) {
        const plan = installPlan(n);
        if (!plan)
          throw Error(
            n +
              " was not found. Automatic installation is unavailable here. Type install for supported tools.",
          );
        if (s.offline)
          throw Error(
            "Offline mode is on. Installation requires internet access.",
          );
        if (!io.install)
          throw Error(
            n +
              " was not found. Open the CtxBee terminal and type install " +
              n +
              ".",
          );
        io.show(
          "Install " +
            n +
            " for use outside this project?\n" +
            [plan.manager, ...plan.args].join(" ") +
            "\nThis downloads third-party software and may run installer scripts.\n" +
            offers.get(n) +
            ". No account will be created.",
        );
        if (
          (await pick("Install and select " + n + "?", [
            "Cancel",
            "Install " + n,
          ])) === "Cancel"
        )
          return;
        io.install(n);
        if (!adapter(n).file)
          throw Error(
            "Installer finished but " +
              binary +
              " is not on PATH yet. Restart your terminal and type ctxbee connect " +
              n +
              ".",
          );
      }
      if (needsInstall) verifyTool(n);
      if (!s.connected.includes(n)) s.connected.push(n);
      s.preferred = n;
      p.provider = n;
      delete p.model;
      register();
      result = selectionHelp(n);
      break;
    }
    case "offline":
      s.offline = (await pick("Offline", ["on", "off"], arg || "on")) === "on";
      result = "Offline: " + s.offline;
      break;
    case "optimize":
    case "context":
    case "resume":
    case "handoff": {
      if (name === "optimize") {
        p.mode = await pick("Budget", [...budgets.keys()], arg);
        register();
      }
      const manual =
        p.mode === "Manual" ? [await pick("File", [...scan(r).keys()])] : [];
      const context = pack(r, p.mode, manual);
      if (name === "optimize") {
        result = context.report;
        break;
      }
      if (name === "context") {
        result = context.report + "\n" + context.body;
        break;
      }
      const n = await pick("Destination", all, arg || p.provider);
      let body = context.body;
      while (true) {
        io.show(context.report + "\n" + body);
        const action = await pick("Local prompt for " + n, [
          "Cancel",
          "Edit objective",
          "Approve export",
        ]);
        if (action === "Cancel") return;
        if (action === "Approve export") break;
        body = clean(await io.ask("Objective")) + "\n" + context.body;
      }
      const file = path.join(folder(r), "handoff-" + Date.now() + ".md");
      fs.writeFileSync(file, body, { flag: "wx", mode: 0o600 });
      p.events.unshift(new Date().toISOString() + " exported for " + n);
      register();
      result = "Review and paste manually from " + file;
      const a = adapter(n);
      if (
        name === "resume" &&
        !s.offline &&
        a.launchable &&
        s.connected.includes(n) &&
        (await pick(
          "Launch " + a.target + " in " + r + "? Provider can read workspace.",
          ["Skip", "Launch"],
        )) === "Launch"
      ) {
        if (p.provider !== n) delete p.model;
        const model =
          p.model ?? (n === "ollama" ? await io.ask("Installed model") : "");
        launch = () => io.launch(n, r, model);
        p.provider = n;
      }
      break;
    }
    case "shortcut": {
      const op = await pick("Shortcut", ["enable", "disable", "set"], args[0]);
      const n =
        op === "set" ? args[1] || (await io.ask("Alias")) : s.shortcut || "c";
      result = shortcut(n, op === "disable");
      if (op === "disable") delete s.shortcut;
      else if (!result.includes("already exists")) {
        if (s.shortcut && s.shortcut !== n) shortcut(s.shortcut, true);
        s.shortcut = n;
      }
      break;
    }
    case "privacy": {
      result =
        "Local data: " +
        folder(r) +
        " · local chat is plain text · snapshots include raw eligible files";
      if (
        (await pick("Project data", ["Inspect", "Delete"], arg)) === "Delete"
      ) {
        await confirm(
          "Delete local chat, notes, snapshots and exports for " + r + "?",
        );
        for (const f of fs.readdirSync(folder(r)))
          if (
            /^(conversation\.json|memory\.md|handoff-\d+\.md|.*\.snapshot)$/.test(
              f,
            )
          )
            fs.unlinkSync(path.join(folder(r), f));
        s.projects = s.projects.filter((x) => x.root !== r);
        result = "Project records deleted";
      }
      break;
    }
    case "hackathon":
      result = sprint(p, args) + "\n" + git(r, "log", "-3", "--oneline");
      register();
      break;
    case "learn":
      result = read(r) || "Run start, then try explain or quiz";
      break;
    case "explain":
    case "quiz":
    case "viva":
    case "interview": {
      const files = scan(r),
        f = await pick("Source", [...files.keys()], arg);
      if (name === "explain") result = explain(files.get(f)!);
      else if (name === "quiz") {
        await io.ask("What is the first declaration in " + f + "?");
        result = "Compare your answer:\n" + explain(files.get(f)!);
      } else
        result =
          "What responsibility does " +
          f +
          " own?\n" +
          (name === "viva"
            ? "Which dependencies does it use?"
            : "How would you test failures and improve performance?");
      break;
    }
    case "update":
      if (s.offline) throw Error("Offline");
      await confirm("Check public npm registry for ctxbee?");
      {
        const res = await fetch("https://registry.npmjs.org/ctxbee/latest", {
          signal: AbortSignal.timeout(5000),
        });
        result = res.ok
          ? "Registry version: " +
            ((await res.json()) as { version: string }).version
          : "Registry returned " + res.status;
      }
  }
  d.save(name);
  if (result) io.show(result, name === "home" || name === "status");
  launch?.();
}
