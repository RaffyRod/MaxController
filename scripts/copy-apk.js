import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const source = path.join(root, "android", "app", "build", "outputs", "apk", "release", "app-release.apk");
const destDir = path.join(root, "dist");
const dest = path.join(destDir, "MaxController-debug.apk");

fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(source, dest);
const now = new Date();
fs.utimesSync(dest, now, now);
console.log(dest);
