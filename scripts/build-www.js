import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const www = path.join(root, "www");

fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(path.join(www, "logic"), { recursive: true });

let html = fs.readFileSync(path.join(root, "app", "index.html"), "utf8");
html = html.replace("../design/mocks/_proto.css", "./proto.css");
fs.writeFileSync(path.join(www, "index.html"), html);

function copyApp(fromDir, toDir, depth) {
  fs.mkdirSync(toDir, { recursive: true });
  const logicPrefix = depth === 0 ? "./" : "../".repeat(depth);
  for (const entry of fs.readdirSync(fromDir, { withFileTypes: true })) {
    const from = path.join(fromDir, entry.name);
    const to = path.join(toDir, entry.name);
    if (entry.isDirectory()) {
      copyApp(from, to, depth + 1);
      continue;
    }
    if (entry.name === "index.html") continue;
    if (entry.name.endsWith(".js")) {
      const source = fs.readFileSync(from, "utf8")
        .replaceAll("../../src/logic/", `${logicPrefix}logic/`)
        .replaceAll("../src/logic/", `${logicPrefix}logic/`);
      fs.writeFileSync(to, source);
      continue;
    }
    fs.copyFileSync(from, to);
  }
}

copyApp(path.join(root, "app"), www, 0);
fs.copyFileSync(path.join(root, "design", "mocks", "_proto.css"), path.join(www, "proto.css"));

for (const file of fs.readdirSync(path.join(root, "src", "logic"))) {
  fs.copyFileSync(path.join(root, "src", "logic", file), path.join(www, "logic", file));
}

console.log("www listo");
