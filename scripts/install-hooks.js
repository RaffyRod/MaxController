import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const gitDir = path.join(root, ".git");
if (!fs.existsSync(gitDir)) process.exit(0);

const hook = `#!/bin/sh
node scripts/pre-commit.js
`;
const hookPath = path.join(gitDir, "hooks", "pre-commit");
fs.mkdirSync(path.dirname(hookPath), { recursive: true });
fs.writeFileSync(hookPath, hook);
try {
  fs.chmodSync(hookPath, 0o755);
} catch {
  // Windows does not need the executable bit for Git hooks.
}
