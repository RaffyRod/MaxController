const DEFINITIONS = [
  { id: "caribe", bg: "#edf6f5", accent: "#0b7f81", card: "#12404a", ink: "#ffffff" },
  { id: "light", bg: "#f6f2ec", accent: "#c0501a", card: "#2a211b" },
  { id: "dark", dark: true, bg: "#15110f", accent: "#f2935a", card: "#3a2e27" },
  { id: "sakura", bg: "#fbf0f4", accent: "#c73d77", card: "#46203a", ink: "#ffffff" },
  { id: "neon", dark: true, bg: "#070b14", accent: "#22d3ee", card: "#0e2a3a", ink: "#04141a", glow: "rgba(34,211,238,.18)" },
  {
    id: "synthwave",
    dark: true,
    bg: "#140b24",
    accent: "#e0338a",
    card: "#3a1456",
    ink: "#ffffff",
    glow: "rgba(255,79,163,.2)",
    bgImage: "linear-gradient(180deg,#120a22 0%,#26103a 100%)",
    accentImage: "linear-gradient(135deg,#d92b8a,#e8603a)",
    cardImage: "linear-gradient(135deg,#4a1666,#2a1248)",
  },
  { id: "amoled", dark: true, bg: "#000000", surface: "#121212", accent: "#3ee8a0", card: "#16251f", ink: "#032015" },
  { id: "ocean", dark: true, bg: "#0a1626", accent: "#5aa9ff", card: "#12305a", ink: "#04142a" },
  { id: "coffee", dark: true, bg: "#17100c", accent: "#e0a46a", card: "#34231a", ink: "#241306" },
  { id: "indigo", dark: true, bg: "#151826", accent: "#a5b4fc", card: "#272c4a", ink: "#121633" },
];

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

function mix(from, to, amount) {
  const a = channels(from);
  const b = channels(to);
  return "#" + a.map((value, i) => Math.round(value + (b[i] - value) * amount).toString(16).padStart(2, "0")).join("");
}

function luminance(hex) {
  const [r, g, b] = channels(hex).map((value) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two hex colours. */
export function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

function readable(color, bg, toward) {
  for (let amount = 0; amount <= 1; amount += 0.05) {
    const next = mix(color, toward, amount);
    if (contrast(next, bg) >= 4.5) return next;
  }
  return toward;
}

function tokensOf(theme) {
  const dark = Boolean(theme.dark);
  const text = dark ? "#f2f3f5" : mix(theme.card, "#000000", 0.45);
  const surface = theme.surface || (dark ? mix(theme.bg, "#ffffff", 0.065) : "#ffffff");
  const soft = dark ? mix(surface, theme.accent, 0.24) : mix(surface, theme.accent, 0.16);
  return {
    "--bg": theme.bg,
    "--bg-image": theme.bgImage || theme.bg,
    "--surface": surface,
    "--sunk": dark ? mix(surface, "#ffffff", 0.07) : mix(theme.bg, theme.accent, 0.05),
    "--track": dark ? mix(theme.bg, "#ffffff", 0.09) : mix(theme.bg, text, 0.08),
    "--nav": dark ? mix(theme.bg, "#ffffff", 0.035) : surface,
    "--line": dark ? mix(surface, "#ffffff", 0.13) : mix(theme.bg, text, 0.12),
    "--text": text,
    "--muted": readable(mix(text, theme.bg, 0.4), theme.bg, text),
    "--accent": theme.accent,
    "--accent-image": theme.accentImage || theme.accent,
    "--accent-text": readable(theme.accent, soft, text),
    "--accent-ink": theme.ink,
    "--accent-soft": soft,
    "--seg-on": dark ? mix(surface, theme.accent, 0.22) : surface,
    "--card-on": theme.card,
    "--card-image": theme.cardImage || theme.card,
    "--card-on-ink": "#f7f7f8",
    "--card-on-muted": mix(theme.card, "#ffffff", 0.72),
    "--glow": theme.glow || (dark ? "rgba(0,0,0,.35)" : "rgba(20,20,30,.08)"),
    "--switch-off": dark ? mix(surface, "#ffffff", 0.24) : mix(text, theme.bg, 0.55),
  };
}

export const THEMES = DEFINITIONS.map((theme) => ({
  ...theme,
  dark: Boolean(theme.dark),
  tokens: theme.ink ? tokensOf(theme) : null,
}));

export const THEME_TOKENS = Object.keys(THEMES.find((theme) => theme.tokens).tokens);

export const DEFAULT_THEME = "caribe";
export const THEME_STORAGE_KEY = "pulso-palette";

export function themeById(id) {
  return THEMES.find((theme) => theme.id === id) || THEMES.find((theme) => theme.id === DEFAULT_THEME);
}

/** Returns the saved theme, moving installs left on the former default to the current one. */
export function savedThemeId(storage) {
  const saved = storage.getItem(THEME_STORAGE_KEY);
  if (saved) return saved;
  const legacy = storage.getItem("pulso-theme");
  return legacy && legacy !== "light" ? legacy : DEFAULT_THEME;
}

export function themeKey(id) {
  return "theme_" + id;
}
