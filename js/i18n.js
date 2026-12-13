export const languages = [
  { code: "en", label: "English" },
  { code: "zh-CN", label: "简体中文" },
  { code: "zh-TW", label: "繁體中文" },
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
  { code: "ru", label: "Русский" },
  { code: "de", label: "Deutsch" },
  { code: "fr", label: "Français" },
  { code: "es", label: "Español" },
];

let active = {};
let language = "en";

export async function loadCatalog(code) {
  if (!languages.some(entry => entry.code === code)) {
    throw new RangeError("Unknown locale");
  }

  const response = await fetch(new URL(`./locales/${code}/messages.json`, import.meta.url), { cache: "no-store" });
  if (!response.ok) throw new Error(`Locale request failed (${response.status})`);
  return response.json();
}

export function useCatalog(code, messages) {
  active = messages;
  language = code;
  document.documentElement.lang = code;
  const name = t("common.gameName");
  document.title = name === "SUWAŁKI" ? name : `SUWAŁKI · ${name}`;
}

export function currentLanguage() {
  return language;
}

export function t(key, replacements = {}) {
  return (active[key] ?? `[${key}]`).replace(/\{(\w+)\}/g,
    (placeholder, name) => replacements[name] ?? placeholder);
}

export function number(value, options) {
  return new Intl.NumberFormat(language, options).format(value);
}

export function percent(value) {
  return number(value / 100, { style: "percent", maximumFractionDigits: 1 });
}

export function dimensions(width, height) {
  return `${number(width, { useGrouping: false })} × ${number(height, { useGrouping: false })}`;
}

const keySymbols = {
  ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
  Minus: "−", Equal: "=", Backquote: "`", BracketLeft: "[", BracketRight: "]",
  Backslash: "\\", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/",
};

export function keyLabel(code) {
  if (code === null) return t("bind.unbound");
  if (/^(?:Key[A-Z]|Digit[0-9])$/.test(code)) return code.at(-1);
  if (/^Numpad[0-9]$/.test(code)) return t("key.numpad", { key: code.at(-1) });
  if (Object.hasOwn(keySymbols, code)) return keySymbols[code];
  const modifier = /^(Shift|Control|Alt)(Left|Right)$/.exec(code);
  if (modifier) {
    return t(`key.${modifier[2].toLowerCase()}`, { key: t(`key.${modifier[1].toLowerCase()}`) });
  }
  return t(`key.${code}`);
}
