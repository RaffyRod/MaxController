export function subnetOf(ip) {
  const parts = String(ip || "").split(".");
  if (parts.length !== 4 || parts.some((part) => !/^\d+$/.test(part))) return "";
  return parts.slice(0, 3).join(".");
}

export function sameLan(localIps, host) {
  const hostSubnet = subnetOf(host);
  if (!hostSubnet) return false;
  const locals = (localIps || []).map(subnetOf).filter(Boolean);
  if (!locals.length) return true;
  return locals.includes(hostSubnet);
}

function mentionsJvc(item) {
  return /jvc/i.test(`${item?.brand || ""} ${item?.name || ""}`);
}

function sameSavedTv(saved, item) {
  if (!saved || !item) return false;
  if (mentionsJvc(saved) && mentionsJvc(item)) return true;
  if (saved.platform && item.platform && saved.platform !== item.platform) return false;
  if (saved.name && item.name && saved.name === item.name) return true;
  return Boolean(saved.brand && item.brand && saved.brand === item.brand && saved.platform && saved.platform === item.platform);
}

export function matchSavedTv(saved, found = []) {
  const live = found.filter((item) => item?.host);
  const identified = live.find((item) => sameSavedTv(saved, item));
  if (identified) return identified;
  if (saved?.host) {
    const sameHost = live.find((item) => item.host === saved.host && (!saved.platform || !item.platform || item.platform === saved.platform));
    if (sameHost) return sameHost;
  }
  if (saved?.platform === "roku" || mentionsJvc(saved)) {
    const rokus = live.filter((item) => item.platform === "roku");
    const jvc = rokus.find((item) => mentionsJvc(item));
    if (jvc) return jvc;
    if (rokus.length === 1) return rokus[0];
  }
  return null;
}
