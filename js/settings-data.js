import { languages } from "./i18n.js";

const choice = (id, initial, options, extra = {}) => ({ id, type: "choice", initial, options, ...extra });
const slider = (id, initial, min, max, step, unit, extra = {}) =>
  ({ id, type: "slider", initial, min, max, step, unit, ...extra });
const toggle = (id, initial, extra = {}) => ({ id, type: "toggle", initial, ...extra });
const binding = (id, initial) => ({ id: `bind.${id}`, type: "binding", initial });
const group = (name, settings) => ({ name, settings });
const requires = (id, allowed, reason) => ({ id, allowed, reason });

const qualityLevels = ["low", "medium", "high", "ultra"];
const lightingLevels = ["off", "low", "high"];

export const categories = {
  display: [
    group("video", [
      choice("displayMode", "windowed", ["windowed", "fullscreen"], {
        retained: true, condition: "fullscreen", preview: "display", cost: "display", related: ["resolution"],
      }),
      choice("resolution", "screen", ["screen", "1280x720", "1600x900", "1920x1080", "2560x1440", "3440x1440", "3840x2160"], {
        preview: "resolution", cost: "pixels", related: ["renderScale"],
      }),
      choice("refreshRate", "auto", ["auto", 60, 90, 120, 144, 165, 240], { unit: "hz", cost: "rate", related: ["vsync"] }),
      slider("renderScale", 100, 50, 150, 5, "percent", {
        preview: "resolution", cost: "pixels", related: ["resolution"],
        dependency: requires("dynamicResolution", [false], "dynamic"),
      }),
      choice("frameLimit", 120, [30, 60, 90, 120, 144, 165, 240, "unlimited"], {
        unit: "fps", cost: "rate", dependency: requires("vsync", [false], "vsync"),
      }),
      toggle("vsync", false, { cost: "latency", related: ["refreshRate", "frameLimit"] }),
      toggle("hdr", false, { condition: "hdr", cost: "display" }),
      toggle("dynamicResolution", false, { cost: "adaptive", related: ["renderScale", "frameLimit"] }),
    ]),
    group("calibration", [
      slider("brightness", 50, 20, 80, 1, "percent", { preview: "calibration", related: ["contrast"] }),
      slider("contrast", 50, 20, 80, 1, "percent", { preview: "calibration", related: ["brightness"] }),
    ]),
  ],
  graphics: [
    group("quality", [
      choice("quality", "medium", [...qualityLevels, "custom"], { cost: "geometry", related: ["textures", "shadows", "illumination"] }),
      choice("textures", "medium", qualityLevels, { cost: "texture", related: ["anisotropy"] }),
      choice("anisotropy", 4, [1, 2, 4, 8, 16], { unit: "times", preview: "anisotropy", cost: "filter", related: ["textures"] }),
      choice("models", "medium", qualityLevels, { cost: "geometry", related: ["terrain"] }),
      choice("terrain", "medium", qualityLevels, { cost: "geometry", related: ["vegetation"] }),
      choice("vegetation", "medium", qualityLevels, { cost: "geometry", related: ["terrain", "shadows"] }),
      choice("shadows", "medium", qualityLevels, { preview: "shadows", cost: "shadow", related: ["illumination"] }),
      choice("occlusion", "low", lightingLevels, { cost: "lighting", related: ["illumination"] }),
      choice("reflections", "low", lightingLevels, { cost: "lighting", related: ["rayTracing"] }),
      choice("fog", "low", lightingLevels, { cost: "lighting", related: ["illumination"] }),
      choice("illumination", "low", lightingLevels, { cost: "lighting", related: ["rayTracing"] }),
      choice("rayTracing", "off", ["off", "reflections", "full"], {
        preview: "rays", cost: "rays", related: ["reflections"],
        dependency: requires("illumination", ["low", "high"], "illumination"),
      }),
      choice("antialiasing", "taa", ["off", "fxaa", "taa"], { preview: "aliasing", cost: "post", related: ["renderScale", "sharpness"] }),
      slider("particles", 50, 0, 100, 10, "percent", { cost: "lighting", related: ["fog"] }),
    ]),
    group("post", [
      slider("sharpness", 30, 0, 100, 5, "percent", { preview: "sharpness", cost: "post", related: ["renderScale", "antialiasing"] }),
      toggle("depthOfField", true, { cost: "post", related: ["motionBlur"] }),
      slider("motionBlur", 25, 0, 100, 5, "percent", { cost: "post", related: ["weaponBlur", "reduceMotion"] }),
      toggle("grain", false, { cost: "post", related: ["sharpness"] }),
      toggle("aberration", false, { cost: "post", related: ["sharpness"] }),
    ]),
  ],
  camera: [
    group("camera", [
      slider("fov", 80, 60, 120, 1, "degrees", { preview: "fov", cost: "visibility", related: ["vehicleFov"] }),
      slider("vehicleFov", 85, 60, 120, 1, "degrees", { preview: "fov", cost: "visibility", related: ["fov"] }),
      slider("shake", 50, 0, 100, 5, "percent", { related: ["sprintEffect", "reduceMotion"] }),
      toggle("weaponBlur", false, { cost: "post", related: ["motionBlur"] }),
      toggle("sprintEffect", true, { related: ["fov", "shake"] }),
    ]),
  ],
  audio: [
    group("mix", [
      slider("masterVolume", 80, 0, 100, 1, "percent"),
      slider("musicVolume", 65, 0, 100, 1, "percent", { related: ["masterVolume"] }),
      slider("effectsVolume", 85, 0, 100, 1, "percent", { related: ["masterVolume"] }),
      slider("voiceVolume", 85, 0, 100, 1, "percent", { related: ["masterVolume"] }),
      slider("uiVolume", 55, 0, 100, 1, "percent", { related: ["masterVolume"] }),
    ]),
    group("output", [
      choice("dynamicRange", "standard", ["compressed", "standard", "wide"], { related: ["audioOutput"] }),
      choice("audioOutput", "headphones", ["headphones", "stereo", "surround"], { related: ["spatialAudio"] }),
      toggle("spatialAudio", false, { dependency: requires("audioOutput", ["headphones"], "headphones") }),
    ]),
  ],
  controls: [
    group("input", [
      slider("mouseSensitivity", 1, 0.1, 4, 0.05, "multiplier", { preview: "sensitivity", related: ["aimSensitivity", "smoothing"] }),
      slider("aimSensitivity", 80, 10, 200, 5, "percent", { preview: "sensitivity", related: ["mouseSensitivity"] }),
      toggle("rawInput", true, { related: ["mouseSensitivity", "smoothing"] }),
      toggle("smoothing", false, { cost: "latency", related: ["rawInput"] }),
      toggle("invertY", false),
      choice("sprintMode", "hold", ["hold", "toggle"], { related: ["bind.sprint"] }),
      choice("crouchMode", "toggle", ["hold", "toggle"], { related: ["bind.crouch"] }),
      choice("aimMode", "hold", ["hold", "toggle"], { related: ["bind.aim"] }),
    ]),
    group("move", [
      binding("forward", "KeyW"), binding("backward", "KeyS"), binding("strafeLeft", "KeyA"), binding("strafeRight", "KeyD"),
      binding("sprint", "ShiftLeft"), binding("walk", "AltLeft"), binding("jump", "Space"), binding("crouch", "KeyC"), binding("prone", "KeyZ"),
    ]),
    group("combat", [
      binding("fire", "KeyJ"), binding("aim", "KeyK"), binding("reload", "KeyR"), binding("primary", "Digit1"),
      binding("secondary", "Digit2"), binding("gadgetOne", "Digit3"), binding("gadgetTwo", "Digit4"),
      binding("melee", "KeyV"), binding("grenade", "KeyG"),
    ]),
    group("interaction", [binding("interact", "KeyE"), binding("context", "KeyF"), binding("inspect", "KeyH")]),
    group("vehicle", [
      binding("accelerate", "ArrowUp"), binding("brake", "ArrowDown"), binding("steerLeft", "ArrowLeft"),
      binding("steerRight", "ArrowRight"), binding("seat", "Digit5"), binding("exitVehicle", "KeyP"),
      binding("vehicleCamera", "KeyX"), binding("horn", "KeyN"),
    ]),
    group("communication", [binding("ping", "KeyT"), binding("radio", "KeyB"), binding("pushTalk", "KeyY")]),
    group("hud", [
      binding("map", "KeyM"), binding("scoreboard", "Backquote"), binding("inventory", "KeyI"), binding("toggleHud", "KeyU"),
    ]),
  ],
  interface: [
    group("access", [
      choice("language", "en", languages.map(language => language.code), { retained: true }),
      toggle("subtitles", true, { retained: true, preview: "subtitles", related: ["subtitleSize", "subtitleBackground"] }),
      slider("subtitleSize", 100, 80, 160, 10, "percent", {
        retained: true, preview: "subtitles", dependency: requires("subtitles", [true], "subtitles"),
      }),
      toggle("subtitleBackground", true, {
        retained: true, preview: "subtitles", dependency: requires("subtitles", [true], "subtitles"),
      }),
      choice("colorMode", "default", ["default", "deuteranopia", "protanopia", "tritanopia"], { retained: true, preview: "colors" }),
      slider("uiScale", 100, 80, 125, 5, "percent", { retained: true }),
      toggle("reduceMotion", false, { retained: true }),
    ]),
    group("reticle", [
      choice("crosshair", "classic", ["off", "classic", "dot", "ring", "chevron"], { retained: true, preview: "crosshair", related: ["crosshairColor", "crosshairSize"] }),
      choice("crosshairColor", "white", ["white", "green", "cyan", "amber"], {
        retained: true, preview: "crosshair", dependency: requires("crosshair", ["classic", "dot", "ring", "chevron"], "crosshair"),
      }),
      slider("crosshairSize", 100, 60, 170, 5, "percent", {
        retained: true, preview: "crosshair", dependency: requires("crosshair", ["classic", "dot", "ring", "chevron"], "crosshair"),
      }),
      choice("cursor", "system", ["system", "precision", "largePointer"], { retained: true, preview: "cursor" }),
    ]),
  ],
};

export const categoryNames = Object.keys(categories);
export const allSettings = Object.values(categories).flatMap(groups => groups.flatMap(entry => entry.settings));
export const keyBindings = allSettings.filter(setting => setting.type === "binding");
export const settingsById = Object.fromEntries(allSettings.map(setting => [setting.id, setting]));
export const defaults = Object.fromEntries(allSettings.map(setting => [setting.id, setting.initial]));
export const retainedSettings = allSettings.filter(setting => setting.retained);

const presetDetails = {
  low: { anisotropy: 2, occlusion: "off", reflections: "off", fog: "off", illumination: "off", antialiasing: "fxaa", particles: 20 },
  medium: { anisotropy: 4, occlusion: "low", reflections: "low", fog: "low", illumination: "low", antialiasing: "taa", particles: 50 },
  high: { anisotropy: 8, occlusion: "high", reflections: "high", fog: "low", illumination: "high", antialiasing: "taa", particles: 80 },
  ultra: { anisotropy: 16, occlusion: "high", reflections: "high", fog: "high", illumination: "high", antialiasing: "taa", particles: 100 },
};

export const presets = Object.fromEntries(qualityLevels.map(level => [level, {
  textures: level, models: level, terrain: level, vegetation: level, shadows: level, rayTracing: "off", ...presetDetails[level],
}]));

export const presetMembers = Object.keys(presets.medium);

const bindableCode = /^(?:Key[A-Z]|Digit[0-9]|Numpad[0-9]|Arrow(?:Up|Down|Left|Right)|(?:Shift|Control|Alt)(?:Left|Right)|Space|Enter|Backspace|Delete|Insert|Home|End|PageUp|PageDown|Minus|Equal|Backquote|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash)$/;

export function canBind(code) {
  return typeof code === "string" && bindableCode.test(code);
}

export function validPreference(setting, value) {
  if (setting.type === "toggle") return typeof value === "boolean";
  if (setting.type === "choice") return setting.options.includes(value);
  if (!Number.isFinite(value) || value < setting.min || value > setting.max) return false;
  const step = (value - setting.min) / setting.step;
  return Math.abs(step - Math.round(step)) < 1e-8;
}
