export function isNativeApp() {
  return Boolean(window.Capacitor?.isNativePlatform?.());
}

function plugin() {
  return window.Capacitor?.Plugins?.MaxBridge || null;
}

export async function nativeCapabilities() {
  const bridge = plugin();
  if (!bridge) return { native: false, ir: false };
  return bridge.capabilities().then(
    (result) => ({ native: true, ir: Boolean(result.ir) }),
    () => ({ native: true, ir: false }),
  );
}

export async function nativeScan() {
  const bridge = plugin();
  if (!bridge) return [];
  return bridge.scan().then(
    (result) => (Array.isArray(result.devices) ? result.devices : []),
    () => [],
  );
}

export async function nativeTransmit(pattern, frequency = 38000) {
  const bridge = plugin();
  if (!bridge) return { ok: false, reason: "web" };
  return bridge.transmit({ frequency, pattern }).then(
    (result) => result,
    () => ({ ok: false, reason: "error" }),
  );
}

export async function nativeCommand(payload) {
  const bridge = plugin();
  if (!bridge) return { ok: false, reason: "web" };
  return bridge.command(payload).then(
    (result) => result,
    (error) => ({ ok: false, reason: String(error?.message || error || "error") }),
  );
}

export async function nativePairStart(device) {
  const bridge = plugin();
  if (!bridge) return { ok: false, reason: "web" };
  return bridge.pairStart({ host: device.host, platform: device.platform }).then(
    (result) => result,
    (error) => ({ ok: false, reason: String(error?.message || error || "error") }),
  );
}

export async function nativePairFinish(device, pin = "") {
  const bridge = plugin();
  if (!bridge) return { ok: false, reason: "Falta verificar el PIN con la TV" };
  return bridge.pairFinish({ host: device.host, platform: device.platform, pin }).then(
    (result) => result,
    (error) => ({ ok: false, reason: String(error?.message || error || "error") }),
  );
}
