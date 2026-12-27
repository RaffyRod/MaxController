export { BASE_CATALOG, NEXT_CATALOG, codesetsFor, appTarget } from "./catalog.js";
export { defaultAcState, applyAcCommand, encodeAcFrame } from "./ac.js";
export {
  STORAGE_KEY,
  memoryStorage,
  emptyState,
  loadState,
  saveState,
  createDevice,
  upsertDevice,
  removeDevice,
  setActiveDevice,
  activeDevice,
} from "./store.js";
export { DEMO_NETWORK, DEMO_BLUETOOTH, scanNetwork, scanBluetooth } from "./discovery.js";
export { subnetOf, sameLan, matchSavedTv } from "./network.js";
export {
  beginWifiPair,
  confirmWifiPair,
  deviceFromWifi,
  deviceFromBluetooth,
  usesPinPair,
  pinHint,
  pinReady,
  wifiLinked,
  foundFromSaved,
  beginIrProbe,
  answerIrProbe,
  deviceFromIr,
} from "./pairing.js";
export { sendCommand, launchApp, sendText } from "./remote.js";
export { catalogStatus, updateCatalog } from "./signatures.js";
export { patternFor, powerProbe } from "./ir.js";
