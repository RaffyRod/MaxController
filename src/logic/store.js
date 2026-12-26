import { BASE_CATALOG } from "./catalog.js";
import { defaultAcState } from "./ac.js";

export const STORAGE_KEY = "maxcontroller.state.v1";

export function memoryStorage(seed = {}) {
  const data = { ...seed };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    },
  };
}

export function emptyState() {
  return {
    catalog: BASE_CATALOG,
    devices: [],
    activeDeviceId: null,
  };
}

function repairDevices(devices, catalog) {
  return devices.map((device) => {
    if (device.transport !== "ir" || !device.codesetId) return device;
    if (catalog.codesets.some((item) => item.id === device.codesetId)) return device;
    const fallback = catalog.codesets.find((item) => item.brand === device.brand && item.kind === device.kind);
    return fallback ? { ...device, codesetId: fallback.id } : device;
  });
}

export function loadState(storage) {
  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) return emptyState();
  const parsed = JSON.parse(raw);
  const stale = !parsed.catalog || parsed.catalog.version !== BASE_CATALOG.version;
  const catalog = stale ? BASE_CATALOG : parsed.catalog;
  const devices = repairDevices(Array.isArray(parsed.devices) ? parsed.devices : [], catalog);
  const state = {
    catalog,
    devices,
    activeDeviceId: parsed.activeDeviceId || null,
  };
  if (stale) saveState(storage, state);
  return state;
}

export function saveState(storage, state) {
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
  return state;
}

export function createDevice(input) {
  const now = new Date().toISOString();
  return {
    id: input.id || `dev-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    name: input.name,
    room: input.room || "Sala",
    kind: input.kind,
    brand: input.brand,
    transport: input.transport,
    platform: input.platform || null,
    codesetId: input.codesetId || null,
    host: input.host || null,
    token: input.token || null,
    demo: Boolean(input.demo),
    acState: input.kind === "ac" ? input.acState || defaultAcState() : null,
    lastSeen: now,
  };
}

export function upsertDevice(state, device) {
  const index = state.devices.findIndex((item) => {
    if (item.id === device.id) return true;
    return Boolean(device.host) && item.transport === device.transport && item.host === device.host && (item.transport === "wifi" || item.transport === "bluetooth");
  });
  const devices = state.devices.slice();
  if (index >= 0) {
    const previous = devices[index];
    devices[index] = { ...previous, ...device, id: previous.id };
    return { ...state, devices, activeDeviceId: previous.id };
  }
  devices.push(device);
  return { ...state, devices, activeDeviceId: device.id };
}

export function setActiveDevice(state, id) {
  return { ...state, activeDeviceId: id };
}

export function removeDevice(state, id) {
  const devices = state.devices.filter((item) => item.id !== id);
  const activeDeviceId = state.activeDeviceId === id ? devices[0]?.id || null : state.activeDeviceId;
  return { ...state, devices, activeDeviceId };
}

export function activeDevice(state) {
  return state.devices.find((item) => item.id === state.activeDeviceId) || state.devices[0] || null;
}
