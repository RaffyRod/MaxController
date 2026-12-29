import { spawn } from "node:child_process";
import path from "node:path";
import readline from "node:readline";
import { BUILD_DIR, identity, javaTool } from "./build.js";

/** Client for a desktop JVM that hosts the real MaxBridgePlugin. */
export class NativeBridge {
  constructor() {
    this.pending = new Map();
    this.seq = 0;
    this.errors = "";
  }

  start() {
    this.child = spawn(javaTool("java"), ["-Xmx128m", "-XX:TieredStopAtLevel=1", "-cp", path.join(BUILD_DIR, "classes"), "com.raffyrod.maxcontroller.BridgeHost", identity("client").store], {
      stdio: ["pipe", "pipe", "pipe"],
    });
    this.child.stderr.on("data", (chunk) => (this.errors += chunk));
    const lines = readline.createInterface({ input: this.child.stdout });
    return new Promise((resolve, reject) => {
      this.child.once("exit", (code) => {
        const error = new Error(`Native bridge exited (${code}): ${this.errors}`);
        reject(error);
        this.pending.forEach((call) => call.reject(error));
      });
      lines.on("line", (line) => {
        if (line === "ready") return resolve(this);
        const reply = JSON.parse(line);
        const call = this.pending.get(reply.id);
        this.pending.delete(reply.id);
        if (reply.error) call.reject(new Error(reply.error));
        else call.resolve(reply.result);
      });
    });
  }

  call(method, args = {}) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.child.stdin.write(JSON.stringify({ id, method, args }) + "\n");
    });
  }

  stop() {
    this.child?.stdin.end();
    this.child?.kill();
  }
}
