import { spawnSync } from "node:child_process";
import path from "node:path";

function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) process.exit(result.status || 1);
}

run(process.platform === "win32" ? "npm.cmd" : "npm", ["test"], process.cwd());
run(process.platform === "win32" ? "gradlew.bat" : "./gradlew", ["testDebugUnitTest"], path.join(process.cwd(), "android"));
