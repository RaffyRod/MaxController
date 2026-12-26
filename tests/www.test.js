import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(".");

test("www build keeps the packaged stylesheet and module paths", () => {
  const built = spawnSync(process.execPath, ["scripts/build-www.js"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(built.status, 0, built.stderr || built.stdout);
  const html = fs.readFileSync(path.join(root, "www", "index.html"), "utf8");
  assert.match(html, /href="\.\/proto\.css"/);
  assert.equal(html.includes("../design/mocks/_proto.css"), false);
  assert.equal(fs.existsSync(path.join(root, "www", "proto.css")), true);
  assert.match(fs.readFileSync(path.join(root, "www", "main.js"), "utf8"), /from "\.\/logic\/index\.js"/);
  assert.match(fs.readFileSync(path.join(root, "www", "screens", "home.js"), "utf8"), /from "\.\.\/logic\/index\.js"/);
});
