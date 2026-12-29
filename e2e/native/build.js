import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { STUBS } from "./stubs.js";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
export const BUILD_DIR = path.join(ROOT, "e2e", ".build");
const NATIVE_DIR = path.join(ROOT, "android", "app", "src", "main", "java", "com", "raffyrod", "maxcontroller");
const PACKAGE = path.join("com", "raffyrod", "maxcontroller");
const SKIPPED = new Set(["MainActivity.java", "BluetoothHidRemote.java"]);

/** Locates a JDK tool on the PATH or under JAVA_HOME. */
export function javaTool(name) {
  const exe = process.platform === "win32" ? `${name}.exe` : name;
  const home = process.env.JAVA_HOME;
  if (home && fs.existsSync(path.join(home, "bin", exe))) return path.join(home, "bin", exe);
  return exe;
}

function run(tool, args) {
  const result = spawnSync(javaTool(tool), args, { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`${tool} failed: ${result.error?.message || result.stderr || result.stdout}`);
  return result.stdout;
}

function patch(file, source, search, replacement) {
  const next = source.replace(search, replacement);
  if (next === source) throw new Error(`E2E bridge cannot patch ${file}: ${search}`);
  return next;
}

/** Copies a production source and isolates its network access inside SimNet. */
function isolate(file, source) {
  let code = source.replaceAll("\r\n", "\n");
  code = code.replaceAll("new URL(", "SimNet.url(").replaceAll("new InetSocketAddress(", "SimNet.address(");
  if (file === "LanHttp.java") {
    code = patch(file, code, "static boolean portOpen(String host, int port, int timeoutMs) {", "$&\n        if (!SimNet.reachable(host, port)) return false;");
  }
  if (file === "AndroidTvRemote.java") {
    code = patch(file, code, "private static boolean portOpen(String host, int port, int timeout) {", "$&\n        if (!SimNet.reachable(host, port)) return false;");
  }
  if (file === "LanScanner.java") {
    code = patch(file, code, "NetworkInterface.getNetworkInterfaces()", "Collections.emptyEnumeration()");
    code = patch(file, code, /try \(DatagramSocket socket[\s\S]*?\n        }\n        for \(String\[\] reply/, "replies.addAll(SimNet.ssdp());\n        for (String[] reply");
    code = patch(file, code, "for (int i = 1; i <= 254; i++)", "for (int i : SimNet.hosts())");
  }
  if (/new DatagramSocket\(|new java\.net\./.test(code)) {
    throw new Error(`E2E bridge found an unisolated socket in ${file}`);
  }
  return code;
}

function javaFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".java"))
    .map((entry) => path.join(entry.parentPath, entry.name));
}

const pem = (label, der) => `-----BEGIN ${label}-----\n${der.toString("base64").match(/.{1,64}/g).join("\n")}\n-----END ${label}-----\n`;

/** Creates a throwaway RSA identity used only by the simulators. */
export function identity(name) {
  const dir = path.join(BUILD_DIR, "keys");
  fs.mkdirSync(dir, { recursive: true });
  const store = path.join(dir, `${name}.p12`);
  const certFile = path.join(dir, `${name}.crt`);
  const keyFile = path.join(dir, `${name}.key`);
  if (!fs.existsSync(keyFile)) {
    fs.rmSync(store, { force: true });
    run("keytool", ["-genkeypair", "-alias", "sim", "-keyalg", "RSA", "-keysize", "2048", "-validity", "3650", "-dname", `CN=${name}`, "-storetype", "PKCS12", "-keystore", store, "-storepass", "simsim", "-keypass", "simsim"]);
    fs.writeFileSync(certFile, run("keytool", ["-exportcert", "-rfc", "-alias", "sim", "-keystore", store, "-storepass", "simsim"]));
    const der = run("java", ["-cp", path.join(BUILD_DIR, "classes"), "KeyDump", store]).trim();
    fs.writeFileSync(keyFile, pem("PRIVATE KEY", Buffer.from(der, "base64")));
  }
  return { store, cert: fs.readFileSync(certFile), key: fs.readFileSync(keyFile) };
}

/** Compiles the production remote code together with the desktop bridge host. */
export function buildBridge() {
  const src = path.join(BUILD_DIR, "src");
  const classes = path.join(BUILD_DIR, "classes");
  fs.rmSync(src, { recursive: true, force: true });
  fs.rmSync(classes, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, "e2e", "native", "src"), src, { recursive: true });
  for (const [file, body] of Object.entries(STUBS)) {
    const target = path.join(src, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, body);
  }
  fs.writeFileSync(path.join(src, "KeyDump.java"), `public class KeyDump {
  public static void main(String[] args) throws Exception {
    java.security.KeyStore store = java.security.KeyStore.getInstance("PKCS12");
    char[] pass = "simsim".toCharArray();
    try (java.io.FileInputStream in = new java.io.FileInputStream(args[0])) { store.load(in, pass); }
    System.out.println(java.util.Base64.getEncoder().encodeToString(store.getKey("sim", pass).getEncoded()));
  }
}`);
  for (const file of fs.readdirSync(NATIVE_DIR)) {
    if (SKIPPED.has(file) || !file.endsWith(".java")) continue;
    fs.writeFileSync(path.join(src, PACKAGE, file), isolate(file, fs.readFileSync(path.join(NATIVE_DIR, file), "utf8")));
  }
  fs.mkdirSync(classes, { recursive: true });
  const list = path.join(BUILD_DIR, "sources.txt");
  fs.writeFileSync(list, javaFiles(src).map((file) => `"${file.replaceAll("\\", "/")}"`).join("\n"));
  run("javac", ["-nowarn", "-encoding", "UTF-8", "-d", classes, `@${list}`]);
  identity("client");
  identity("server");
}
