import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const reports = path.join(root, "reports");
const android = path.join(root, "android");
const started = Date.now();

fs.rmSync(reports, { recursive: true, force: true });
fs.mkdirSync(reports, { recursive: true });

/** Runs one validation stage, streaming its output, and resolves with its exit status. */
function stage(command, args, { cwd = root, shell = false } = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd, shell, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, FORCE_COLOR: "0" } });
    let output = "";
    const take = (chunk) => {
      output += chunk;
      process.stdout.write(chunk);
    };
    child.stdout.on("data", take);
    child.stderr.on("data", take);
    child.on("error", (error) => resolve({ ok: false, output: output + error.message }));
    child.on("close", (code) => resolve({ ok: code === 0, output }));
  });
}

const decode = (text) => String(text || "")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#10;/g, "\n").replace(/&#13;/g, "").replace(/&amp;/g, "&");

/** Extracts test cases from a JUnit XML document. */
function junit(xml) {
  const cases = [];
  for (const match of xml.matchAll(/<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g)) {
    const attr = (name) => decode(match[1].match(new RegExp(`\\b${name}="([^"]*)"`))?.[1]);
    const body = match[2] || "";
    const failure = body.match(/<(failure|error)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/);
    const message = failure ? decode(failure[3] || failure[2].match(/message="([^"]*)"/)?.[1]) : "";
    cases.push({
      name: attr("name"),
      group: attr("classname") === "test" ? "" : attr("classname").split(".").at(-1) || "",
      ok: !failure,
      ms: Math.round(Number(attr("time") || 0) * 1000),
      error: message,
    });
  }
  return cases;
}

async function unitStage() {
  const file = path.join(reports, "unit.xml");
  const tests = fs.readdirSync(path.join(root, "tests")).filter((name) => name.endsWith(".test.js")).map((name) => `tests/${name}`);
  const result = await stage(process.execPath, ["--test", "--test-reporter=dot", "--test-reporter-destination=stdout", "--test-reporter=junit", `--test-reporter-destination=${file}`, ...tests]);
  return { title: "Unit JavaScript", ...result, cases: fs.existsSync(file) ? junit(fs.readFileSync(file, "utf8")) : [] };
}

async function androidStage() {
  const dir = path.join(android, "app", "build", "test-results", "testDebugUnitTest");
  const windows = process.platform === "win32";
  const gradle = windows ? "cmd.exe" : path.join(android, "gradlew");
  const prefix = windows ? ["/c", "gradlew.bat"] : [];
  const args = [...prefix, ":app:testDebugUnitTest", "-q"];
  let result = await stage(gradle, [...args, "--offline"], { cwd: android });
  if (!result.ok && /offline mode|Could not resolve|No cached version/i.test(result.output)) result = await stage(gradle, args, { cwd: android });
  const cases = fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => name.endsWith(".xml")).flatMap((name) => junit(fs.readFileSync(path.join(dir, name), "utf8"))) : [];
  return { title: "Unit Android", ...result, cases: result.ok || cases.some((item) => !item.ok) ? cases : [] };
}

function e2eCases(suite, group = "") {
  const here = suite.title && !suite.title.endsWith(".spec.js") ? suite.title : group;
  const own = (suite.specs || []).map((spec) => {
    const runs = spec.tests.flatMap((test) => test.results);
    const last = runs.at(-1) || {};
    return {
      name: spec.title,
      group: here,
      ok: spec.ok,
      ms: runs.reduce((sum, run) => sum + run.duration, 0),
      error: (last.errors || []).map((error) => error.message || "").join("\n"),
    };
  });
  return [...own, ...(suite.suites || []).flatMap((child) => e2eCases(child, here))];
}

async function e2eStage() {
  const cli = path.join(root, "node_modules", "@playwright", "test", "cli.js");
  const result = await stage(process.execPath, [cli, "test"]);
  const file = path.join(reports, "e2e.json");
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { suites: [] };
  const cases = data.suites.flatMap((suite) => e2eCases(suite));
  for (const error of data.errors || []) cases.push({ name: "Setup", group: "E2E", ok: false, ms: 0, error: error.message || String(error) });
  return { title: "E2E", ...result, cases };
}

const esc = (text) => String(text ?? "").replace(/\x1b\[[0-9;]*m/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function sectionHtml(section) {
  const rows = [...section.cases].sort((a, b) => Number(a.ok) - Number(b.ok)).map((item) => `
    <li class="${item.ok ? "pass" : "fail"}"><span class="tag">${item.ok ? "PASA" : "FALLA"}</span>
      <div><strong>${esc(item.name)}</strong>${item.group ? ` <small>${esc(item.group)}</small>` : ""}
      ${item.error ? `<pre>${esc(item.error.slice(0, 4000))}</pre>` : ""}</div><small>${item.ms} ms</small></li>`).join("");
  const crash = !section.ok && !section.cases.some((item) => !item.ok) ? `<pre>${esc(section.output.slice(-4000))}</pre>` : "";
  return `<section><h2>${esc(section.title)} <span class="${section.ok ? "ok" : "bad"}">${section.ok ? "PASA" : "FALLA"}</span>
    <small>${section.passed} pasan · ${section.failed} fallan</small></h2>${crash}<ul>${rows}</ul></section>`;
}

function reportHtml(report, sections) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>MaxController · ${report.ok ? "PASA" : "FALLA"}</title>
<style>
body{font-family:system-ui,sans-serif;margin:0;background:#f4f7f7;color:#13262a}
header{padding:24px 32px;color:#fff;background:${report.ok ? "#0b7f81" : "#b42318"}}
main{max-width:1100px;margin:0 auto;padding:16px 24px 48px}
h1{margin:0}section{background:#fff;border-radius:12px;padding:16px 20px;margin:16px 0}
h2{font-size:18px}h2 span{font-size:13px;margin:0 8px}.ok{color:#067647}.bad{color:#b42318}
ul{list-style:none;padding:0;margin:0}li{display:grid;grid-template-columns:64px 1fr auto;gap:10px;padding:6px 0;border-top:1px solid #eef1f1}
.tag{font-size:11px;font-weight:700;text-align:center;border-radius:6px;padding:2px 4px;height:fit-content}
.pass .tag{background:#dcfae6;color:#067647}.fail .tag{background:#fee4e2;color:#b42318}
pre{white-space:pre-wrap;background:#fff4f3;padding:8px;border-radius:8px;font-size:12px;overflow:auto}
small{color:#5b6f73}header a{color:#fff}
</style></head><body>
<header><h1>${report.ok ? "✓ Todas las pruebas pasan" : "✗ Hay pruebas que fallan"}</h1>
<p>${report.passed} pasan · ${report.failed} fallan · ${(report.durationMs / 1000).toFixed(1)} s · ${esc(new Date(report.date).toLocaleString("es"))}
${fs.existsSync(path.join(reports, "e2e", "index.html")) ? ' · <a href="e2e/index.html">Detalle E2E</a>' : ""}</p></header>
<main>${[...sections].sort((a, b) => Number(a.ok) - Number(b.ok)).map(sectionHtml).join("")}</main></body></html>`;
}

const sections = [await unitStage(), await androidStage(), await e2eStage()];
for (const section of sections) {
  section.passed = section.cases.filter((item) => item.ok).length;
  section.failed = section.cases.filter((item) => !item.ok).length || (section.ok ? 0 : 1);
  section.ok = section.ok && section.failed === 0 && section.cases.length > 0;
  if (!section.ok && !section.failed) section.failed = 1;
}
const report = {
  ok: sections.every((section) => section.ok),
  date: new Date(started).toISOString(),
  durationMs: Date.now() - started,
  passed: sections.reduce((sum, section) => sum + section.passed, 0),
  failed: sections.reduce((sum, section) => sum + section.failed, 0),
  suites: sections.map(({ title, ok, passed, failed, cases }) => ({ title, ok, passed, failed, cases })),
};
fs.writeFileSync(path.join(reports, "summary.json"), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(reports, "index.html"), reportHtml(report, sections));

console.log("\n===== Resultado de validación =====");
for (const section of sections) console.log(`${section.ok ? "PASA " : "FALLA"}  ${section.title}: ${section.passed} pasan, ${section.failed} fallan`);
for (const section of sections) for (const item of section.cases.filter((entry) => !entry.ok)) console.log(`  ✗ ${section.title}: ${item.name}`);
console.log(`Reporte: ${path.join(reports, "index.html")}`);
process.exit(report.ok ? 0 : 1);
