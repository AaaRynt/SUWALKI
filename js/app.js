import { languages, loadCatalog, percent, t, useCatalog } from "./i18n.js";
import { actualDisplayMode, applyAppearance, fullscreenAvailable, getPreferences } from "./preferences.js";
import { SettingsView } from "./settings.js";
import { initializeSteps, loadDurations, loadProgress, reinitializeSteps, runTimeline, skipTimeline, startup, trainingSteps } from "./timing.js";
import { brandLockup, chrome, closeDialog, escapeHtml, handleDialogKey, hint, icon, openDialog, status, tr } from "./ui.js";

const root = document.getElementById("screen");
const orientation = document.getElementById("orientation");
const portrait = matchMedia("(max-aspect-ratio: 10/11)");
const developer = new URLSearchParams(location.search).get("dev") === "1";
const version = "v0.1.0";
const languageOpacity = [1, .47, .19, .065];

const factions = {
  nato: { acronym: "NATO", flag: "NATO.svg" },
  csto: { acronym: "CSTO", flag: "CSTO.svg" },
};

let route;
let view;
let preferences = getPreferences();
let languageIndex = languages.findIndex(({ code }) => code === preferences.language);
let selectedFaction = null;
let confirmingLanguage = false;
let orientationFocus = null;
let wasFullscreen = actualDisplayMode() === "fullscreen";
let changingFullscreen = false;

function switchTo(name, markup) {
  closeDialog(false);
  route = name;
  document.body.dataset.screen = name;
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
  const options = languages.map(({ code, label }, index) =>
    `<button class="language-option" type="button" role="radio" data-action="language" data-index="${index}"
      data-value="${code}" lang="${code}">${escapeHtml(label)}</button>`).join("");

  return `<section class="language-screen" aria-labelledby="language-title">
    <h1 id="language-title" class="sr-only">Select language</h1>
    <div class="language-wheel" role="radiogroup" aria-labelledby="language-title">${options}</div>
    <p class="language-error" role="status"></p>
    <button class="language-confirm" type="button" data-action="confirm-language" aria-label="Confirm language">
      ${icon("language-confirm")}
    </button>
  </section>`;
}

function openLanguage() {
  switchTo("language", languageMarkup());
  selectLanguage(languageIndex);

  let lastWheelTime = -Infinity;
  let wheelDirection = 0;
  let wheelDistance = 0;
  let stepped = false;

  root.firstElementChild.addEventListener("wheel", event => {
    if (event.ctrlKey) return;
    const mode = event.deltaMode;
    const delta = event.deltaY;
    event.preventDefault();
    if (confirmingLanguage || Math.abs(delta) <= Math.abs(event.deltaX)) return;

    const direction = Math.sign(delta);
    // A trackpad's momentum stays in the same gesture until input pauses or reverses.
    if (event.timeStamp - lastWheelTime > 150 || direction !== wheelDirection) {
      wheelDistance = 0;
      stepped = false;
    }
    lastWheelTime = event.timeStamp;
    wheelDirection = direction;
    if (stepped) return;

    const multiplier = mode === WheelEvent.DOM_DELTA_LINE ? 18 : mode === WheelEvent.DOM_DELTA_PAGE ? innerHeight : 1;
    wheelDistance += Math.abs(delta) * multiplier;
    if (wheelDistance < 36) return;
    stepped = true;
    moveLanguage(direction);
  }, { passive: false });
}

function selectLanguage(index, moveFocus = false) {
  if (confirmingLanguage) return;
  const wheel = root.querySelector(".language-wheel");
  const options = [...wheel.querySelectorAll(".language-option")];
  const count = options.length;
  const half = Math.floor(count / 2);
  const offsetFrom = (item, center) => (item - center + half + count) % count - half;
  if (index !== languageIndex) wheel.setAttribute("data-animated", "");

  options.forEach((option, item) => {
    const offset = offsetFrom(item, index);
    const distance = Math.abs(offset);
    // An item crossing the seam wraps outside the visible part of the wheel.
    option.toggleAttribute("data-wrap", Math.abs(offset - offsetFrom(item, languageIndex)) > half);
    option.toggleAttribute("data-distant", distance >= languageOpacity.length);
    option.style.setProperty("--language-offset", offset);
    option.style.setProperty("--language-opacity", languageOpacity[distance] ?? 0);
    option.style.setProperty("--language-scale", Math.max(.63, 1 - distance * .12));
  });

  languageIndex = index;
  updateRadios(wheel, languages[index].code);
  root.querySelector(".language-error").textContent = "";
  if (moveFocus || wheel.contains(document.activeElement)) options[index].focus({ preventScroll: true });
}

function moveLanguage(direction, moveFocus = false) {
  selectLanguage((languageIndex + direction + languages.length) % languages.length, moveFocus);
}

async function confirmLanguage() {
  if (route !== "language" || confirmingLanguage) return;
  confirmingLanguage = true;
  // Initialize or resume the AudioContext here, inside the gesture and before the first await.
  const screen = root.querySelector(".language-screen");
  const button = screen.querySelector(".language-confirm");
  const feedback = screen.querySelector(".language-error");
  const restoreFocus = document.activeElement === button;
  const code = languages[languageIndex].code;
  feedback.textContent = "";
  button.disabled = true;
  screen.setAttribute("aria-busy", "true");
  try {
    useCatalog(code, await loadCatalog(code));
  } catch {
    confirmingLanguage = false;
    button.disabled = false;
    screen.removeAttribute("aria-busy");
    feedback.textContent = "This language could not be loaded. Confirm to try again.";
    if (restoreFocus && !portrait.matches) button.focus({ preventScroll: true });
    return;
  }

  preferences.language = code;
  updateOrientationText();
  screen.inert = true;
  screen.classList.add("is-leaving");
  await Promise.allSettled(screen.getAnimations().map(animation => animation.finished));
  await playStartup();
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
  openSettings("first");
}

function loadMarkup(kind, faction) {
  const training = kind === "training";
  const key = kind === "initialize" ? "init" : "render";
  const kicker = training ? "faction.basic" : `${key}.kicker`;
  const title = training ? `training.${faction}Title` : `${key}.title`;
  const copy = training ? `training.${faction}Brief` : `${key}.copy`;
  const phase = training ? "training.loading" : kicker;

  return `<section class="load-screen" data-kind="${kind}" aria-labelledby="load-title">
    ${chrome(status(phase))}
    ${training ? '<div class="load-map" aria-hidden="true"></div>' : ""}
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

function openSettings(context) {
  view = new SettingsView(root, {
    context, preferences, onApply: applySettings,
    onExit: () => {
      applyAppearance(preferences);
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
  if (values.language !== preferences.language) {
    try {
      useCatalog(values.language, await loadCatalog(values.language));
      updateOrientationText();
    } catch {
      // Fullscreen can already have changed inside the Apply gesture.
      preferences.displayMode = actualDisplayMode();
      session.saved.displayMode = preferences.displayMode;
      session.busy = false;
      session.error = "language.loadError";
      session.update();
      return;
    }
  }
  preferences = getPreferences(values);
  applyAppearance(preferences);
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
    case "language": selectLanguage(Number(button.dataset.index)); break;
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

function navigateLanguage(event) {
  if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    if (!event.repeat) void confirmLanguage();
    return;
  }

  switch (event.key) {
    case "ArrowUp":
    case "ArrowLeft": moveLanguage(-1, true); break;
    case "ArrowDown":
    case "ArrowRight": moveLanguage(1, true); break;
    case "Home": selectLanguage(0, true); break;
    case "End": selectLanguage(languages.length - 1, true); break;
    default: return;
  }
  event.preventDefault();
}

function navigateFaction(event) {
  const focusOnRadio = event.target.closest("[role=radio]");
  if (!focusOnRadio && event.target !== root) return;
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;

  const radios = [...root.querySelectorAll("[role=radio]")];
  const current = radios.findIndex(radio => radio.getAttribute("aria-checked") === "true");
  const direction = event.key === "ArrowLeft" ? -1 : 1;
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
  } else if (route === "language") {
    navigateLanguage(event);
  } else if (route === "faction" && selectedFaction && event.key === "Enter" &&
             (event.target === root || event.target.closest("[role=radio]")?.dataset.value === selectedFaction)) {
    event.preventDefault();
    void beginTraining();
  } else if (route === "faction") {
    navigateFaction(event);
  } else if (event.key === "Escape" && ["game", "pause"].includes(route)) {
    event.preventDefault();
    if (route === "game") openPause();
    else openGame();
  } else if (developer && event.code === "Space" && event.target === root && ["boot", "initialize", "reinitialize", "training"].includes(route)) {
    event.preventDefault();
    if (!event.repeat) skipTimeline();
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

applyAppearance(preferences);
openLanguage();
orientationChanged();
