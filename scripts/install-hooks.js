import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "..");

/** Copies the versioned commit hooks into the repository's hooks folder. */
export function installHooks() {
  const target = spawnSync("git", ["rev-parse", "--git-path", "hooks"], { cwd: root, encoding: "utf8" });
  if (target.status !== 0) return;
  const hooks = path.resolve(root, target.stdout.trim());
  const source = path.join(root, ".githooks");
  fs.mkdirSync(hooks, { recursive: true });
  for (const name of fs.readdirSync(source)) {
    const content = fs.readFileSync(path.join(source, name), "utf8").replace(/\r\n/g, "\n");
    const hookPath = path.join(hooks, name);
    if (!fs.existsSync(hookPath) || fs.readFileSync(hookPath, "utf8") !== content) fs.writeFileSync(hookPath, content);
    if (process.platform !== "win32") fs.chmodSync(hookPath, 0o755);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) installHooks();
