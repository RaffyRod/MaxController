export function isNativeApp() {
  return Boolean(window.Capacitor?.isNativePlatform?.());
}

function plugin() {
  return window.Capacitor?.Plugins?.MaxBridge || null;
}

export function nativeTheme(dark, color) {
  const bars = window.Capacitor?.Plugins?.SystemBars;
  Promise.resolve(bars?.setStyle({ style: dark ? "DARK" : "LIGHT" }))
    .then(() => plugin()?.theme?.({ dark, color }))
    .catch(() => {});
}

export function nativeHaptic() {
  const bridge = plugin();
  if (bridge?.haptic) {
    bridge.haptic().catch(() => {});
    return;
  }
  navigator.vibrate?.(8);
}

export async function nativeCapabilities() {
  const bridge = plugin();
  if (!bridge) return { native: false, ir: false, bluetooth: false };
  return bridge.capabilities().then(
    (result) => ({ native: true, ir: Boolean(result.ir), bluetooth: Boolean(result.bluetooth), localIp: result.localIp || "" }),
    () => ({ native: true, ir: false, bluetooth: false, localIp: "" }),
  );
}

export async function nativeBluetoothScan() {
  const bridge = plugin();
  if (!bridge?.bluetoothScan) return { ok: false, devices: [], reason: "web" };
  return bridge.bluetoothScan().then(
    (result) => ({ ok: result.ok !== false, devices: Array.isArray(result.devices) ? result.devices : [], reason: result.reason || "" }),
    (error) => ({ ok: false, devices: [], reason: String(error?.message || error || "error") }),
  );
}

export async function nativeScan(hosts = []) {
  const bridge = plugin();
  if (!bridge) return [];
  const scan = bridge.scan({ hosts }).then(
    (result) => (Array.isArray(result.devices) ? result.devices : []),
    () => [],
  );
  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), 20000));
  const raced = await Promise.race([scan, timeout]);
  if (Array.isArray(raced)) return raced;
  return scan;
}

export async function nativeCheckLink(device) {
  const bridge = plugin();
  if (!bridge || !device?.host) return false;
  return bridge.checkLink({ host: device.host, platform: device.platform, token: device.token || "" }).then(
    (result) => Boolean(result.linked),
    () => false,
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
