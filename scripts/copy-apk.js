import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const source = path.join(root, "android", "app", "build", "outputs", "apk", "debug", "app-debug.apk");
const destDir = path.join(root, "dist");
const dest = path.join(destDir, "MaxController-debug.apk");

fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(source, dest);
console.log(dest);
