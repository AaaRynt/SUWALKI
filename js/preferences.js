import { dimensions, keyLabel, languages, number, percent, t } from "./i18n.js";
import { defaults, retainedSettings, validPreference } from "./settings-data.js";

export function getPreferences(values) {
  const preferences = {};
  for (const setting of retainedSettings) {
    const value = values?.[setting.id];
    preferences[setting.id] = validPreference(setting, value) ? value : setting.initial;
  }
  return preferences;
}

export function applyAppearance(preferences) {
  const { uiScale, colorMode, cursor, reduceMotion } = preferences;
  document.documentElement.style.setProperty("--ui-size", `${uiScale}%`);
  document.body.dataset.color = colorMode;
  document.body.dataset.cursor = cursor === "largePointer" ? "large" : cursor;
  document.body.dataset.motion = reduceMotion ? "reduced" : "system";
}

export function actualDisplayMode() {
  return document.fullscreenElement ? "fullscreen" : "windowed";
}

export function fullscreenAvailable() {
  return Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen);
}

export function displayDimensions(value) {
  if (value === "screen") {
    return [screen.width || window.innerWidth, screen.height || window.innerHeight];
  }
  return value.split("x").map(Number);
}

export function formatSetting(setting, value) {
  if (setting.type === "binding") return keyLabel(value);
  if (setting.type === "toggle") return t(value ? "option.on" : "option.off");
  if (setting.id === "language") return languages.find(entry => entry.code === value).label;
  if (setting.id === "resolution") {
    const label = dimensions(...displayDimensions(value));
    return value === "screen" ? t("setup.screenResolution", { value: label }) : label;
  }

  if (typeof value === "string") return t(`option.${value}`);
  if (setting.unit === "percent") return percent(value);
  if (setting.unit === "hz" || setting.unit === "fps") return t(`unit.${setting.unit}`, { value: number(value) });
  if (setting.unit === "degrees") return `${number(value)}°`;
  if (setting.unit === "multiplier") return `${number(value, { minimumFractionDigits: 2 })}×`;
  return `${number(value)}×`;
}

export function snapshot(preferences) {
  return { ...defaults, ...preferences };
}

export function screenMetrics() {
  return t("setup.viewport", { value: dimensions(window.innerWidth, window.innerHeight) });
}
