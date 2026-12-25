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
  setActiveDevice,
  activeDevice,
} from "./store.js";
export { DEMO_NETWORK, scanNetwork } from "./discovery.js";
export {
  beginWifiPair,
  confirmWifiPair,
  deviceFromWifi,
  usesPinPair,
  pinHint,
  pinReady,
  wifiLinked,
  beginIrProbe,
  answerIrProbe,
  deviceFromIr,
} from "./pairing.js";
export { sendCommand, launchApp, sendText } from "./remote.js";
export { catalogStatus, updateCatalog } from "./signatures.js";
export { patternFor, powerProbe } from "./ir.js";
