import { createFireTv } from "../e2e/simulators/firetv.js";
import { createRoku } from "../e2e/simulators/roku.js";
import { buildBridge, identity } from "../e2e/native/build.js";

const kind = process.argv[2];
const bind = "127.0.0.1";

if (kind === "roku") {
  const roku = await createRoku({ port: 8060, bind, limited: process.argv.includes("--limited") });
  console.log(`Roku simulado en ${bind}:8060 (${roku.name}). Desde el emulador Android: 10.0.2.2`);
} else if (kind === "firestick" || kind === "firetv") {
  buildBridge();
  const { cert, key } = identity("server");
  const fire = await createFireTv({ tls: { cert, key }, profile: kind === "firestick" ? "stick" : "tv", dialPort: 8009, apiPort: 8080, bind });
  console.log(`Fire TV simulado (${fire.profile}) en ${bind}:8009 y ${bind}:8080. Desde el emulador Android: 10.0.2.2`);
  let shown = "";
  setInterval(() => {
    if (fire.pin && fire.pin !== shown) console.log(`PIN: ${fire.pin}`);
    shown = fire.pin;
  }, 200);
} else {
  console.error("Uso: node scripts/simulate.js <roku|firestick|firetv> [--limited]");
  process.exit(1);
}
