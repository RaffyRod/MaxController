const TV_BRANDS = [
  "Samsung", "LG", "Sony", "TCL", "Hisense", "Roku", "Toshiba", "JVC", "Vizio", "Philips",
  "Panasonic", "Sharp", "Insignia", "Onn", "Xiaomi", "Skyworth", "Haier", "Sanyo", "Pioneer",
  "RCA", "Sceptre", "Element", "Westinghouse", "AOC", "Grundig", "Thomson", "Hitachi", "Magnavox",
];

const AC_BRANDS = [
  "Mabe", "Mirage", "LG", "Samsung", "Carrier", "Daikin", "Midea", "Gree", "Hisense", "Panasonic",
  "Mitsubishi", "Fujitsu", "Haier", "TCL", "Whirlpool", "Frikko", "York", "Trane", "Friedrich", "Pioneer",
];

const AUDIO_BRANDS = [
  "Sony", "Samsung", "LG", "Bose", "JBL", "Yamaha", "Sonos", "Vizio", "TCL", "Polk",
  "Panasonic", "Philips", "Pioneer", "Onkyo", "Denon", "Harman", "Sharp", "Toshiba",
];

const TV_PROTOCOL = {
  Sony: { protocol: "sirc", addresses: [1, 1] },
  Toshiba: { protocol: "fire", addresses: [[0x02, 0x7d], [0x40, 0x40]] },
  Insignia: { protocol: "fire", addresses: [[0x02, 0x7d], [0x20, 0x20]] },
  Samsung: { protocol: "nec", addresses: [0x07, 0xe0] },
  LG: { protocol: "nec", addresses: [0x04, 0x20] },
};

function slug(brand) {
  return brand.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function setsFor(kind, brands) {
  return brands.flatMap((brand, index) => {
    const special = kind === "tv" ? TV_PROTOCOL[brand] : null;
    const protocol = special?.protocol || (kind === "audio" && brand === "Sony" ? "sirc" : "nec");
    const addresses = special?.addresses || [0x10 + (index % 40), 0x40 + (index % 30)];
    return addresses.map((address, setIndex) => ({
      id: `${slug(brand)}-${kind}-${setIndex + 1}`,
      brand,
      kind,
      label: `${brand} ${kind === "ac" ? "AC" : kind === "audio" ? "Radio" : "TV"} ${setIndex ? "B" : "A"}`,
      protocol,
      address,
      device: protocol === "sirc" ? address : undefined,
      frequency: protocol === "sirc" ? 40000 : 38000,
    }));
  });
}

export const BASE_CATALOG = {
  version: "2026.12.6",
  updatedAt: "2026-12-25",
  notes: "Marcas actuales de TV, AC y radio, con Fire TV, Roku, Google TV, Vizio y control por plataforma.",
  brands: {
    tv: TV_BRANDS,
    ac: AC_BRANDS,
    audio: AUDIO_BRANDS,
  },
  codesets: [...setsFor("tv", TV_BRANDS), ...setsFor("ac", AC_BRANDS), ...setsFor("audio", AUDIO_BRANDS)],
  apps: {
    netflix: { label: "Netflix", samsung: "11101200001", lg: "netflix", roku: "12", androidtv: "com.netflix.ninja", firetv: "com.netflix.ninja", vizio: "3:1" },
    youtube: { label: "YouTube", samsung: "111299001912", lg: "youtube.leanback.v4", roku: "837", androidtv: "com.google.android.youtube.tv", firetv: "com.amazon.firetv.youtube", vizio: "5:1" },
    prime: { label: "Prime Video", samsung: "3201512006785", lg: "amazon", roku: "13", androidtv: "com.amazon.amazonvideo.livingroom", firetv: "com.amazon.firebat", vizio: "2:4" },
    disney: { label: "Disney+", samsung: "3201901017640", lg: "disney", roku: "291097", androidtv: "com.disney.disneyplus", firetv: "com.disney.disneyplus", vizio: "2:75" },
    max: { label: "HBO Max", samsung: "3201601007230", lg: "hbo", roku: "61322", androidtv: "com.wbd.stream", firetv: "com.hbo.hbonow", vizio: "2:128" },
    spotify: { label: "Spotify", samsung: "3201606009684", lg: "spotify", roku: "22297", androidtv: "com.spotify.tv.android", firetv: "com.spotify.tv.android" },
    appletv: { label: "Apple TV", samsung: "3201807016597", lg: "appletv", roku: "551012", androidtv: "com.apple.atve.androidtv.appletv", firetv: "com.apple.atve.amazon.appletv", vizio: "3:4" },
    vix: { label: "ViX", samsung: "3202009021877", lg: "vix", roku: "552828", androidtv: "com.vix.tv", firetv: "com.vix.tv" },
    pluto: { label: "Pluto TV", samsung: "3201808016802", lg: "pluto", roku: "74519", androidtv: "tv.pluto.android", firetv: "tv.pluto.android", vizio: "0:E6F74C01" },
  },
};

export const NEXT_CATALOG = BASE_CATALOG;

export function codesetsFor(catalog, kind, brand) {
  return catalog.codesets.filter((item) => item.kind === kind && item.brand === brand);
}

export function appTarget(catalog, appId, platform) {
  const app = catalog.apps[appId];
  if (!app) return null;
  return app[platform] || app.androidtv || null;
}
