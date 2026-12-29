export function navName(name) {
  if (["tv", "ac", "teclado"].includes(name)) return "control";
  if (["scan", "add", "marca", "pair", "probar", "guardar", "bluetooth"].includes(name)) return "home";
  return name;
}

/** Returns the screen the system back button should open. */
export function backTarget(name) {
  return { teclado: "tv", scan: "add", marca: "add", probar: "marca" }[name] || (name === "home" ? "" : "home");
}

export function greetingKey(hour) {
  if (hour < 12) return "goodMorning";
  if (hour < 19) return "goodAfternoon";
  return "goodEvening";
}

export function displayRoom(room, tx) {
  const key = { Sala: "living", Cuarto: "bedroom", Patio: "patio", Living: "living", Bedroom: "bedroom" }[room];
  return key ? tx(key) : room || tx("living");
}

export function pairLost(reason) {
  return /unauthorized|invalid client token|missing client token|ya no reconoce|Falta emparejar/i.test(String(reason || ""));
}

export function platformLabel(item) {
  if (item.platform === "firetv") return "Fire TV";
  if (item.platform === "roku") return "Roku";
  if (item.platform === "androidtv") return "Google TV";
  if (item.platform === "vizio") return "Vizio";
  if (item.platform === "bluetooth" || item.transport === "bluetooth") return "Bluetooth";
  return item.brand;
}
