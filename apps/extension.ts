import * as v from "vscode";
import { run, IO } from "../packages/run";
import { commands } from "../packages/commands";
import { load } from "../packages/store";
import { saves } from "../packages/checkpoints";
import { notes } from "../packages/memory";
import { explain } from "../packages/study";
import { clean } from "../packages/files";
export function activate(ctx: v.ExtensionContext) {
  const root = v.workspace.workspaceFolders?.[0]?.uri;
  if (!v.workspace.isTrusted || !root || root.scheme !== "file") return;
  const win = v.window,
    log = win.createOutputChannel("CtxBee"),
    bar = win.createStatusBarItem(v.StatusBarAlignment.Left);
  const event = new v.EventEmitter<void>();
  const io: IO = {
    root: root.fsPath,
    width: 100,
    ascii: false,
    async pick(title, items) {
      const x = await win.showQuickPick(items, { title });
      if (!x) throw Error("Cancelled");
      return x;
    },
    async ask(prompt) {
      const x = await win.showInputBox({ prompt });
      if (!x) throw Error("Cancelled");
      return x;
    },
    show(s) {
      log.appendLine(clean(s));
      log.show(true);
    },
    async intro() {
      io.show("CtxBee · One context. Every AI.");
    },
    launch(n) {
      io.show("Open " + n + " manually in the terminal.");
    },
  };
  function refresh() {
    const { p } = load(io.root);
    bar.text =
      "$(symbol-namespace) " + p.title + " / " + (p.provider || "CtxBee");
    event.fire();
  }
  bar.command = "ctxbee.menu";
  bar.show();
  ctx.subscriptions.push(
    bar,
    event,
    log,
    win.registerTreeDataProvider<string>("ctxbee.projects", {
      onDidChangeTreeData: event.event,
      getChildren() {
        const { state } = load(io.root);
        return [
          "projects",
          "open",
          "start",
          "memory",
          "sync",
          "context",
          "resume",
          "theme",
          "hackathon",
          ...state.projects.map((x) => "open " + x.title),
        ];
      },
      getTreeItem: item,
    }),
    win.registerTreeDataProvider<string>("ctxbee.providers", {
      onDidChangeTreeData: event.event,
      getChildren: () => [
        "connect",
        "ai",
        "switch",
        "usage",
        ...load(io.root).state.connected.map((x) => "switch " + x),
      ],
      getTreeItem: item,
    }),
    win.registerTreeDataProvider<string>("ctxbee.saves", {
      onDidChangeTreeData: event.event,
      getChildren: () => [
        "save",
        "restore",
        ...saves(io.root).map((x) => "undo " + x),
      ],
      getTreeItem: item,
    }),
  );
  function item(label: string) {
    const i = new v.TreeItem(label);
    i.command = { title: label, command: "ctxbee.menu", arguments: [label] };
    return i;
  }
  function action(id: string, fn: (arg?: string) => Promise<void>) {
    ctx.subscriptions.push(
      v.commands.registerCommand("ctxbee." + id, async (arg) => {
        try {
          await fn(arg);
          refresh();
        } catch (e) {
          win.showWarningMessage(clean((e as Error).message));
        }
      }),
    );
  }
  action("menu", async (arg) => {
    const line =
      typeof arg === "string"
        ? arg
        : await io.pick(
            "CtxBee",
            commands
              .filter((c) => !["exit", "clear"].includes(c.name))
              .map((c) => c.name),
          );
    if (line === "memory")
      await win.showTextDocument(v.Uri.file(notes(io.root)));
    else if (line === "resume") await run(io, ["handoff"]);
    else await run(io, line.split(" "));
  });
  action("explain", async () => {
    const e = win.activeTextEditor;
    if (e && !e.selection.isEmpty)
      io.show(explain(e.document.getText(e.selection)));
    else win.showInformationMessage("Select code first");
  });
  action("terminal", async () =>
    win
      .createTerminal({ name: "CtxBee", cwd: io.root, shellPath: "ctxbee" })
      .show(),
  );
  ctx.subscriptions.push(win.onDidChangeWindowState(refresh));
  refresh();
}
