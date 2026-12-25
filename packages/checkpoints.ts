import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { folder } from "./memory";
import { scan, safe, clean } from "./files";
export const saves = (r: string) =>
  fs
    .readdirSync(folder(r))
    .filter((x) => x.endsWith(".snapshot"))
    .sort()
    .reverse();
export function snapshot(r: string, label: string, files = scan(r)) {
  const id =
    new Date().toISOString().replaceAll(":", "-") +
    "-" +
    clean(label)
      .replace(/[^a-z0-9_-]/gi, "_")
      .slice(0, 36) +
    ".snapshot";
  fs.writeFileSync(path.join(folder(r), id), JSON.stringify([...files]), {
    flag: "wx",
    mode: 0o600,
  });
  return id;
}
export function changes(r: string, id: string) {
  if (!saves(r).includes(id)) throw Error("Unknown checkpoint");
  const current = scan(r);
  const entries: [string, string][] = JSON.parse(
    fs.readFileSync(path.join(folder(r), id), "utf8"),
  );
  return entries
    .filter(([f, s]) => current.has(f) && current.get(f) !== s)
    .map(([f, s]) => {
      const before = current.get(f)!;
      return {
        f,
        preview: clean("Current\n" + before + "\nCheckpoint\n" + s),
        restore() {
          const now = scan(r);
          if (now.get(f) !== before)
            throw Error("File changed. Preview again.");
          const backup = snapshot(r, "recovery", now);
          const target = safe(r, f);
          const tmp = target + "." + randomUUID();
          fs.writeFileSync(tmp, s, {
            flag: "wx",
            mode: fs.statSync(target).mode,
          });
          if (fs.readFileSync(safe(r, f), "utf8") !== before)
            throw Error("Concurrent edit");
          fs.renameSync(tmp, target);
          return "Recovered " + f + " · backup " + backup;
        },
      };
    });
}
