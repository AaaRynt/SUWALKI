import { currentLanguage, keyLabel, languages, loadCatalog, percent, preferredLanguage, t, useCatalog } from "./i18n.js";
import { actualDisplayMode, applyAppearance, fullscreenAvailable, getPreferences } from "./preferences.js";
import { SettingsView } from "./settings.js";
import { initializeSteps, loadDurations, loadProgress, reinitializeSteps, runTimeline, skipTimeline, startup, trainingSteps } from "./timing.js";
import { brandLockup, chrome, closeDialog, escapeHtml, handleDialogKey, hint, icon, openDialog, status, tr } from "./ui.js";

const root = document.getElementById("screen");
const orientation = document.getElementById("orientation");
const portrait = matchMedia("(max-aspect-ratio: 10/11)");
const developer = new URLSearchParams(location.search).get("dev") === "1";
const version = "v0.1.0";

const factions = {
  nato: { acronym: "NATO", flag: "NATO.svg" },
  csto: { acronym: "CSTO", flag: "CSTO.svg" },
};

let route;
let view;
let selectedLanguage = preferredLanguage();
let preferences = getPreferences({ language: selectedLanguage });
let selectedFaction = null;
let languageRequest = null;
let confirmingLanguage = false;
let orientationFocus = null;
let wasFullscreen = actualDisplayMode() === "fullscreen";
let changingFullscreen = false;

function switchTo(name, markup) {
  closeDialog(false);
  route = name;
  document.body.dataset.screen = name;
  document.body.dataset.faction = ["faction", "setup"].includes(name) ? selectedFaction ?? "" : "";
  if (name === "setup") {
    view.mount();
  } else {
    root.innerHTML = markup;
  }
  if (!portrait.matches) root.focus({ preventScroll: true });
}

function updateOrientationText() {
  orientation.querySelector("#orientation-title").textContent = t("orientation.title");
  orientation.querySelector("#orientation-copy").textContent = t("orientation.copy");
}

function orientationChanged() {
  const blocked = portrait.matches;
  document.body.dataset.portrait = blocked;
  if (blocked) orientationFocus = document.activeElement;
  orientation.hidden = !blocked;
  root.inert = blocked;
  if (blocked) {
    orientation.focus({ preventScroll: true });
  } else {
    const restored = orientationFocus?.isConnected && root.contains(orientationFocus) ? orientationFocus : root;
    restored.focus({ preventScroll: true });
    orientationFocus = null;
    if (route === "setup") view.resize();
  }
}

function updateRadios(group, value) {
  const radios = [...group.querySelectorAll("[role=radio]")];
  radios.forEach((radio, index) => {
    const active = radio.dataset.value === value;
    radio.setAttribute("aria-checked", active);
    radio.tabIndex = active || (!value && index === 0) ? 0 : -1;
  });
}

function languageMarkup() {
  const languageOptions = languages.map(({ code, label }) => `<button class="locale-option" type="button" role="radio"
    data-action="language" data-value="${code}" lang="${code}">
    <span class="locale-name">${escapeHtml(label)}</span>
    <span class="locale-code micro" aria-hidden="true">${code}</span>${icon("check")}
  </button>`).join("");

  return `<div class="shell">
    ${chrome(status("language.firstLaunch"))}
    <section class="intro" aria-labelledby="language-title">
      <div class="intro-content scene-enter">
        <div class="intro-heading">
          <h1 id="language-title" data-text="language.title">${tr("language.title")}</h1>
          <p data-text="language.copy">${tr("language.copy")}</p>
        </div>
        <div class="locale-list" role="radiogroup" aria-labelledby="language-title">${languageOptions}</div>
        <button class="btn btn--primary" type="button" data-action="confirm-language" data-text="common.continue">${tr("common.continue")}</button>
        <span class="language-error" role="status"></span>
      </div>
      <p class="intro-caption micro"><strong data-text="language.location">${tr("language.location")}</strong>
        <span data-text="language.region">${tr("language.region")}</span></p>
    </section>
    <footer class="command-bar">
      <div class="key-hints">${hint(["ArrowUp", "ArrowDown"], "common.navigate")}
        <span class="key-hint"><kbd data-key="Enter">${escapeHtml(keyLabel("Enter"))}</kbd><span data-text="common.confirm">${tr("common.confirm")}</span></span>
      </div><span class="micro build-label">${version}</span>
    </footer>
  </div>`;
}

function openLanguage() {
  switchTo("language", languageMarkup());
  updateRadios(root.querySelector(".locale-list"), selectedLanguage);
}

async function selectLanguage(code) {
  selectedLanguage = code;
  updateRadios(root.querySelector(".locale-list"), code);
  root.querySelector(".language-error").textContent = "";
  const request = Symbol();
  languageRequest = request;
  try {
    const messages = await loadCatalog(code);
    if (languageRequest !== request || route !== "language") return false;
    useCatalog(code, messages);
    updateOrientationText();
    for (const node of root.querySelectorAll("[data-text]")) node.textContent = t(node.dataset.text);
    root.querySelector('[data-key="Enter"]').textContent = keyLabel("Enter");
    return true;
  } catch {
    if (languageRequest === request && route === "language") {
      root.querySelector(".language-error").textContent = t("language.loadError");
    }
    return false;
  }
}

async function confirmLanguage() {
  if (confirmingLanguage) return;
  confirmingLanguage = true;
  const button = root.querySelector('[data-action="confirm-language"]');
  button.disabled = true;
  const code = selectedLanguage;
  if (await selectLanguage(code)) {
    preferences.language = code;
    openSettings("first");
  } else {
    button.disabled = false;
  }
  confirmingLanguage = false;
}

function devSkip() {
  return developer ? `<button type="button" class="btn btn--neutral dev-skip" data-action="dev-skip">${tr("common.developerSkip")}</button>` : "";
}

function showBrand(id) {
  const logo = (path, alt) => `<img src="./assets/brand/${path}.svg" alt="${alt}">`;
  const banners = {
    publisher: `<div class="boot-content boot-content--northspan"><p class="micro">${tr("brand.publisher")}</p>${logo("northspan", "Northspan Interactive")}</div>`,
    studio: `<div class="boot-content boot-content--iron"><p class="micro">${tr("brand.studio")}</p>${logo("iron-meridian", "Iron Meridian Studio")}</div>`,
    technology: `<div class="boot-content boot-credits"><div><p class="micro">${tr("brand.engine")}</p>${logo("basalt", "Basalt Engine")}</div>
      <div><p class="micro">${tr("brand.sound")}</p>${logo("serein", "Serein Spatial")}</div></div>`,
    title: `<div class="boot-content boot-content--title">
      <img class="boot-mark" src="./assets/brand/mark.svg" alt="">
      <img class="boot-title" src="./assets/brand/wordmark.svg" alt="SUWAŁKI">
      ${t("common.gameName") === "SUWAŁKI" ? "" : `<p class="boot-local-title">${tr("common.gameName")}</p>`}
    </div>`,
  };
  switchTo("boot", `<section class="boot-screen" data-brand="${id}">${banners[id]}${devSkip()}</section>`);
}

async function playStartup() {
  for (const { id, duration } of startup) {
    showBrand(id);
    if (await runTimeline(duration, () => portrait.matches)) break;
  }
  await playLoading("initialize");
  openLanguage();
}

function loadMarkup(kind, faction) {
  const training = kind === "training";
  const key = kind === "initialize" ? "init" : "render";
  const kicker = training ? "faction.basic" : `${key}.kicker`;
  const title = training ? `training.${faction}Title` : `${key}.title`;
  const copy = training ? `training.${faction}Brief` : `${key}.copy`;
  const phase = training ? "training.loading" : kicker;

  return `<section class="load-screen" data-kind="${kind}" data-allegiance="${faction ?? ""}" aria-labelledby="load-title">
    ${chrome(status(phase))}
    <div class="load-map" aria-hidden="true"></div>
    <div class="load-content scene-enter">
      ${training ? `<span class="eyebrow micro">${tr(kicker)}   /   ${factions[faction].acronym}</span>` : ""}
      <h1 id="load-title">${tr(title)}</h1><p>${tr(copy)}</p>
    </div>
    <div class="load-footer">
      <div class="progress-header">
        <p class="micro load-step" role="status"></p><span class="progress-value micro" aria-hidden="true"></span>
      </div>
      <div class="progress-track" role="progressbar" aria-label="${tr("load.progress")}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div>
      ${training ? `<p class="load-tip"><strong>${tr("training.tip")}</strong>${tr(`training.${faction}Tip`)}</p>` : ""}
      ${devSkip()}
    </div>
  </section>`;
}

function playLoading(kind, faction) {
  const steps = kind === "training" ? trainingSteps(faction) : kind === "initialize" ? initializeSteps : reinitializeSteps;
  switchTo(kind, loadMarkup(kind, faction));
  const step = root.querySelector(".load-step");
  const label = root.querySelector(".progress-value");
  const track = root.querySelector(".progress-track");
  let priorStep;
  let priorProgress;
  return runTimeline(loadDurations[kind], () => portrait.matches, elapsed => {
    const { key, progress } = loadProgress(steps, elapsed);
    if (key !== priorStep) {
      step.textContent = t(key);
      priorStep = key;
    }
    if (progress !== priorProgress) {
      label.textContent = percent(progress);
      track.style.setProperty("--progress", progress / 100);
      track.setAttribute("aria-valuenow", progress);
      priorProgress = progress;
    }
  });
}

async function restorePreferences() {
  applyAppearance(preferences);
  if (currentLanguage() !== preferences.language) {
    const code = preferences.language;
    useCatalog(code, await loadCatalog(code));
    updateOrientationText();
  }
}

function openSettings(context) {
  view = new SettingsView(root, {
    context, preferences, onApply: applySettings, onLocale: updateOrientationText,
    onExit: async () => {
      await restorePreferences();
      if (context === "pause") openPause();
      else openFaction();
    },
  });
  switchTo("setup");
}

async function applySettings(session, values) {
  let error = "";
  if (values.displayMode !== actualDisplayMode() && fullscreenAvailable()) {
    changingFullscreen = true;
    try {
      if (values.displayMode === "fullscreen") await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      values.displayMode = preferences.displayMode;
      error = "setup.fullscreenError";
    } finally {
      changingFullscreen = false;
    }
  }
  preferences = getPreferences(values);
  await restorePreferences();
  await playLoading("reinitialize");
  session.setApplied(preferences, error);
  switchTo("setup");
  if (!portrait.matches) session.shell.querySelector(`[data-tab="${session.category}"]`).focus({ preventScroll: true });
}

function factionMarkup() {
  const options = Object.entries(factions).map(([id, { acronym, flag }]) =>
    `<button class="faction-option" type="button" role="radio" data-action="faction" data-value="${id}" aria-labelledby="faction-${id}-code faction-${id}-name"
      aria-describedby="faction-${id}-summary">
      <span class="faction-visual"><img src="./assets/flag/${flag}" alt="">
        <span class="faction-select-mark" aria-hidden="true">${icon("check")}</span></span>
      <span class="faction-copy">
        <strong id="faction-${id}-code">${acronym}</strong>
        <span class="faction-name" id="faction-${id}-name">${tr(`faction.${id}Name`)}</span>
        <span class="faction-summary" id="faction-${id}-summary">${tr(`faction.${id}Summary`)}</span>
      </span>
    </button>`).join("");

  return `<div class="shell">
    ${chrome(`<button class="btn btn--neutral" type="button" data-action="settings">${icon("settings")}${tr("common.settings")}</button>`)}
    <section class="faction-content scene-enter" aria-labelledby="faction-title">
      <div class="screen-heading">
        <p class="eyebrow micro">${tr("faction.basic")}</p>
        <h1 id="faction-title">${tr("faction.title")}</h1>
        <p>${tr("faction.copy")}</p>
      </div>
      <div class="faction-choice" role="radiogroup" aria-labelledby="faction-title">${options}</div>
      <div class="training-brief">
        <div class="brief-copy" aria-live="polite"></div>
        <button class="btn btn--primary" type="button" data-action="begin-training">${tr("training.begin")}</button>
      </div>
    </section>
    <footer class="command-bar">
      <div class="key-hints">${hint(["ArrowLeft", "ArrowRight"], "common.navigate")}${hint(["Enter"], "common.confirm")}</div>
      <span class="micro build-label">${version}</span>
    </footer>
  </div>`;
}

function selectFaction(value) {
  selectedFaction = value;
  document.body.dataset.faction = value ?? "";
  updateRadios(root.querySelector(".faction-choice"), value);
  const brief = root.querySelector(".brief-copy");
  brief.innerHTML = `<span class="micro">${tr("training.brief")}</span>
    ${value ? `<strong>${tr(`training.${value}Title`)}</strong><p>${tr(`training.${value}Brief`)}</p>`
    : `<p>${tr("training.choose")}</p>`}`;
  root.querySelector('[data-action="begin-training"]').disabled = !value;
}

function openFaction() {
  switchTo("faction", factionMarkup());
  selectFaction(selectedFaction);
}

async function beginTraining() {
  if (!selectedFaction) return;
  await playLoading("training", selectedFaction);
  openGame();
}

function openGame() {
  switchTo("game", `<section class="game-screen" aria-label="${tr(`training.${selectedFaction}Title`)}">
    <button class="game-pause" type="button" data-action="pause" aria-label="${tr("common.pause")}"></button>
  </section>`);
}

function openPause() {
  switchTo("pause", `<section class="pause-screen" aria-labelledby="pause-title">
    <div class="pause-content scene-enter">${brandLockup()}
      <div class="screen-heading"><h1 id="pause-title">${tr("common.pause")}</h1><p>${tr(`training.${selectedFaction}Title`)}</p></div>
      <div class="pause-actions">
        <button type="button" class="btn btn--primary" data-action="resume">${tr("common.resume")}</button>
        <button type="button" class="btn btn--neutral" data-action="settings">${tr("common.settings")}</button>
        <button type="button" class="btn btn--neutral" data-action="leave-training">${tr("common.leaveTraining")}</button>
      </div>
      <div class="key-hints">${hint(["Escape"], "common.resume")}</div>
    </div>
  </section>`);
}

function leaveTraining() {
  openDialog(root, {
    title: t("training.leaveTitle"),
    body: t("training.leaveBody"),
    primary: { label: t("training.leaveAction"), run: openFaction },
  });
}

root.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const { action, value } = button.dataset;
  switch (action) {
    case "language": if (!confirmingLanguage) void selectLanguage(value); break;
    case "confirm-language": void confirmLanguage(); break;
    case "faction": selectFaction(value); break;
    case "settings": openSettings(route); break;
    case "begin-training": void beginTraining(); break;
    case "dev-skip": skipTimeline(); break;
    case "pause": openPause(); break;
    case "resume": openGame(); break;
    case "leave-training": leaveTraining(); break;
  }
});

function navigateRadio(event) {
  const focusOnRadio = event.target.closest("[role=radio]");
  if (!focusOnRadio && event.target !== root) return;
  const keys = route === "language"
    ? ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"]
    : ["ArrowLeft", "ArrowRight", "Home", "End"];
  if (!keys.includes(event.key)) return;

  const radios = [...root.querySelectorAll("[role=radio]")];
  const current = radios.findIndex(radio => radio.getAttribute("aria-checked") === "true");
  const direction = ["ArrowUp", "ArrowLeft"].includes(event.key) ? -1 : 1;
  let next = current < 0 ? (direction < 0 ? 0 : radios.length - 1) : (current + direction + radios.length) % radios.length;
  if (event.key === "Home") next = 0;
  if (event.key === "End") next = radios.length - 1;
  event.preventDefault();
  radios[next].click();
  radios[next].focus();
}

document.addEventListener("keydown", event => {
  if (portrait.matches || handleDialogKey(event)) return;
  if (route === "setup") {
    view.keydown(event);
  } else if (route === "language" && event.key === "Enter" && (event.target === root || event.target.closest("[role=radio]"))) {
    event.preventDefault();
    void confirmLanguage();
  } else if (route === "faction" && selectedFaction && event.key === "Enter" &&
             (event.target === root || event.target.closest("[role=radio]")?.dataset.value === selectedFaction)) {
    event.preventDefault();
    void beginTraining();
  } else if (route === "language" || route === "faction") {
    navigateRadio(event);
  } else if (event.key === "Escape" && ["game", "pause"].includes(route)) {
    event.preventDefault();
    if (route === "game") openPause();
    else openGame();
  } else if (developer && event.code === "Space" && event.target === root && ["boot", "initialize", "reinitialize", "training"].includes(route)) {
    event.preventDefault();
    skipTimeline();
  }
});

document.addEventListener("fullscreenchange", () => {
  const next = actualDisplayMode();
  if (wasFullscreen && next === "windowed" && !changingFullscreen) {
    preferences.displayMode = "windowed";
    if (route === "setup" && view.saved.displayMode === "fullscreen") {
      view.saved.displayMode = "windowed";
      view.draft.displayMode = "windowed";
    }
    if (route === "game") openPause();
  }
  wasFullscreen = next === "fullscreen";
  if (route === "setup") view.update();
});

window.addEventListener("resize", () => {
  if (route === "setup" && !portrait.matches) view.resize();
});
portrait.addEventListener("change", orientationChanged);

async function launch() {
  const english = await loadCatalog("en");
  try {
    useCatalog(selectedLanguage, selectedLanguage === "en" ? english : await loadCatalog(selectedLanguage));
  } catch {
    selectedLanguage = "en";
    preferences.language = "en";
    useCatalog("en", english);
  }
  updateOrientationText();
  applyAppearance(preferences);
  orientationChanged();
  void playStartup();
}

void launch();
