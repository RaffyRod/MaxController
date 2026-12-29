import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const [hook = "pre-commit", state] = process.argv.slice(2);
const WINDOW_MS = 15 * 60 * 1000;
const COAUTHOR = /^[ \t]*co-authored-by[ \t]*:.*\r?$/im;

/** Runs git inside the repository and returns its trimmed output, or an empty string on failure. */
function git(...args) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : "";
}

const stampFile = path.resolve(root, git("rev-parse", "--git-path", "maxcontroller-validated"));

function validated(tree) {
  if (!tree || !fs.existsSync(stampFile)) return false;
  const [saved, at] = fs.readFileSync(stampFile, "utf8").split(" ");
  return saved === tree && Date.now() - Number(at) < WINDOW_MS;
}

function clearStamp() {
  fs.rmSync(stampFile, { force: true });
}

/** Runs the full test suite and records the validated tree on success. */
function validate(tree) {
  clearStamp();
  console.error("Pre-commit: ejecutando todas las pruebas antes de crear el commit...");
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));
  const result = spawnSync(process.execPath, [path.join(root, "scripts", "check.js")], { cwd: root, env, stdio: "inherit" });
  if (result.status !== 0) {
    console.error("Pre-commit: hay pruebas que fallan. El commit no se creó.");
    process.exit(1);
  }
  if (tree) fs.writeFileSync(stampFile, `${tree} ${Date.now()}`);
}

/** Removes Co-authored-by lines from a commit message file. */
function stripCoauthors(file) {
  if (!file || !fs.existsSync(file)) return;
  const message = fs.readFileSync(file, "utf8");
  if (!COAUTHOR.test(message)) return;
  const kept = message.split("\n").filter((line) => !COAUTHOR.test(line)).join("\n");
  fs.writeFileSync(file, `${kept.replace(/\n{3,}/g, "\n\n").trimEnd()}\n`);
  console.error("Pre-commit: se quitó la línea Co-authored-by del mensaje.");
}

const isNull = (sha) => /^0+$/.test(sha);

/** Returns the tree of a commit being created on the current branch, if any. */
function incomingTree(lines) {
  const branch = git("symbolic-ref", "-q", "HEAD") || "HEAD";
  const updates = lines.map((line) => line.trim().split(" "));
  const update = updates.find(([, , ref]) => ref === branch || ref === "HEAD");
  if (!update || isNull(update[1])) return "";
  const next = update[1];
  const current = git("rev-parse", "-q", "--verify", branch);
  if (current === next) return "";

  const [tree, parents, email, time] = git("log", "-1", "--format=%T%x00%P%x00%ce%x00%ct", next).split("\0");
  const identity = git("var", "GIT_COMMITTER_IDENT").match(/<(.*)>/)?.[1];
  if (!tree || email !== identity || Math.abs(Date.now() - Number(time) * 1000) > WINDOW_MS) return "";

  const elsewhere = git("for-each-ref", "--contains", next, "--format=%(refname)", "refs/heads", "refs/remotes", "refs/tags").split(/\r?\n/).some(Boolean);
  if (elsewhere) return "";

  const parent = parents?.split(" ")[0] || "";
  const currentParent = current ? git("log", "-1", "--format=%P", current).split(" ")[0] : "";
  const created = current ? parent === current || (parent && parent === currentParent) || (!parent && !currentParent) : !parent;
  if (!created) return "";
  if (COAUTHOR.test(git("log", "-1", "--format=%B", next))) {
    console.error("Pre-commit: el mensaje incluye Co-authored-by. El commit no se creó.");
    process.exit(1);
  }
  return tree;
}

if (hook === "reference-transaction") {
  const lines = fs.readFileSync(0, "utf8").split(/\r?\n/).filter(Boolean);
  if (state === "committed") {
    const branch = git("symbolic-ref", "-q", "HEAD") || "HEAD";
    if (lines.some((line) => [branch, "HEAD"].includes(line.trim().split(" ")[2]))) clearStamp();
  } else if (state === "prepared") {
    const tree = incomingTree(lines);
    if (tree && !validated(tree)) validate(tree);
  }
} else if (hook === "commit-msg") {
  stripCoauthors(state);
} else {
  if (hook === "prepare-commit-msg") stripCoauthors(state);
  const tree = git("write-tree");
  if (hook === "pre-commit" || !validated(tree)) validate(tree);
}
