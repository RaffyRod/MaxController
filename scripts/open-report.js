import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const file = path.resolve(import.meta.dirname, "..", "reports", "index.html");
if (!fs.existsSync(file)) {
  console.error("Todavía no hay reporte. Ejecuta npm run check.");
  process.exit(1);
}
const [command, args] = process.platform === "win32"
  ? ["explorer.exe", [file]]
  : [process.platform === "darwin" ? "open" : "xdg-open", [file]];
spawn(command, args, { detached: true, stdio: "ignore" }).unref();
