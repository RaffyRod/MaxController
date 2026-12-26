import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const www = path.join(root, "www");

fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(path.join(www, "logic"), { recursive: true });

let html = fs.readFileSync(path.join(root, "app", "index.html"), "utf8");
html = html.replace("../design/mocks/_proto.css", "./proto.css");
fs.writeFileSync(path.join(www, "index.html"), html);

let main = fs.readFileSync(path.join(root, "app", "main.js"), "utf8");
main = main.replace("../src/logic/index.js", "./logic/index.js");
fs.writeFileSync(path.join(www, "main.js"), main);

fs.copyFileSync(path.join(root, "design", "mocks", "_proto.css"), path.join(www, "proto.css"));
fs.copyFileSync(path.join(root, "app", "native.js"), path.join(www, "native.js"));
fs.copyFileSync(path.join(root, "app", "i18n.js"), path.join(www, "i18n.js"));
fs.copyFileSync(path.join(root, "app", "favicon.png"), path.join(www, "favicon.png"));

for (const file of fs.readdirSync(path.join(root, "src", "logic"))) {
  fs.copyFileSync(path.join(root, "src", "logic", file), path.join(www, "logic", file));
}

console.log("www listo");
