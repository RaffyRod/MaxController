export const DEMO_NETWORK = [
  {
    id: "found-samsung",
    name: "Samsung sala",
    brand: "Samsung",
    kind: "tv",
    platform: "samsung",
    transport: "wifi",
    host: "192.168.1.40",
    pair: "approve",
  },
  {
    id: "found-lg",
    name: "LG OLED",
    brand: "LG",
    kind: "tv",
    platform: "lg",
    transport: "wifi",
    host: "192.168.1.41",
    pair: "approve",
  },
  {
    id: "found-roku",
    name: "Roku",
    brand: "Roku",
    kind: "tv",
    platform: "roku",
    transport: "wifi",
    host: "192.168.1.42",
    pair: "none",
  },
  {
    id: "found-android",
    name: "Google TV",
    brand: "Sony",
    kind: "tv",
    platform: "androidtv",
    transport: "wifi",
    host: "192.168.1.43",
    pair: "pin",
    pin: "A1B2C3",
  },
  {
    id: "found-fire",
    name: "Toshiba Fire TV",
    brand: "Toshiba",
    kind: "tv",
    platform: "firetv",
    transport: "wifi",
    host: "192.168.1.44",
    pair: "pin",
    pin: "4821",
  },
  {
    id: "found-jvc",
    name: "JVC Roku",
    brand: "JVC",
    kind: "tv",
    platform: "roku",
    transport: "wifi",
    host: "192.168.1.45",
    pair: "none",
  },
  {
    id: "found-vizio",
    name: "Vizio",
    brand: "Vizio",
    kind: "tv",
    platform: "vizio",
    transport: "wifi",
    host: "192.168.1.46",
    pair: "pin",
    pin: "7390",
  },
];

export const DEMO_BLUETOOTH = [
  {
    id: "bt-demo-tv",
    name: "TV Bluetooth",
    brand: "Bluetooth",
    kind: "tv",
    platform: "bluetooth",
    transport: "bluetooth",
    host: "00:11:22:33:44:55",
    pair: "approve",
  },
];

export function scanNetwork(network = DEMO_NETWORK) {
  return network.map((item) => ({ ...item, demo: true }));
}

export function scanBluetooth(network = DEMO_BLUETOOTH) {
  return network.map((item) => ({ ...item, demo: true }));
}
