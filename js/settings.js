import { currentLanguage, dimensions, keyLabel, loadCatalog, t, useCatalog } from "./i18n.js";
import { actualDisplayMode, applyAppearance, displayDimensions, formatSetting, fullscreenAvailable, screenMetrics, snapshot } from "./preferences.js";
import { canBind, categories, categoryNames, defaults, keyBindings, presetMembers, presets, settingsById } from "./settings-data.js";
import { settingPreview } from "./previews.js";
import { closeDialog, chrome, escapeHtml, icon, openDialog, status, tr } from "./ui.js";

function availability(setting, values) {
  if (setting.condition === "hdr") return "lock.hdr";
  if (setting.condition === "fullscreen" && !fullscreenAvailable()) return "lock.fullscreen";

  const dependency = setting.dependency;
  return dependency && !dependency.allowed.includes(values[dependency.id]) ? `lock.${dependency.reason}` : "";
}

function settingControl(setting) {
  const { id, type } = setting;
  const label = `label-${id}`;
  const control = `data-focus="value-${id}" data-value-control`;
  if (type === "choice") {
    return `<div class="enum" role="group" aria-labelledby="${label}">
      <button type="button" class="step" data-step="-1" tabindex="-1" aria-label="${tr("setup.previous")}" title="${tr("setup.previous")}">${icon("left")}</button>
      <button type="button" class="enum-value" ${control} data-step="1"></button>
      <button type="button" class="step" data-step="1" tabindex="-1" aria-label="${tr("setup.next")}" title="${tr("setup.next")}">${icon("right")}</button>
    </div>`;
  }
  if (type === "slider") {
    return `<div class="range">
      <input type="range" id="input-${id}" ${control} aria-labelledby="${label}" min="${setting.min}" max="${setting.max}" step="${setting.step}">
      <output class="range-output" for="input-${id}" aria-hidden="true"></output>
    </div>`;
  }
  if (type === "toggle") {
    return `<button type="button" class="switch" role="switch" ${control} data-switch aria-labelledby="${label}">
      <span class="switch-label" aria-hidden="true"></span><span class="switch-track" aria-hidden="true"></span>
    </button>`;
  }
  return `<button type="button" class="setting-key" ${control} data-bind></button>`;
}

function settingRow(setting) {
  const { id } = setting;
  const text = `${tr(id)}<span class="setting-lock" aria-hidden="true">${icon("lock")}</span>`;
  const caption = setting.type === "slider"
    ? `<label for="input-${id}" id="label-${id}" class="setting-label">${text}</label>`
    : `<span id="label-${id}" class="setting-label">${text}</span>`;
  return `<div class="setting-row" data-setting="${id}" data-focus="row-${id}">
    ${caption}<div class="setting-control">${settingControl(setting)}</div>
  </div>`;
}

function meaning(setting, values) {
  if (setting.id === "renderScale" || setting.id === "resolution") {
    const size = displayDimensions(values.resolution).map(length => Math.round(length * values.renderScale / 100));
    return t("detail.renderTarget", { value: dimensions(...size) });
  }
  if (setting.id === "displayMode") return t(`detail.${values.displayMode}`);
  if (setting.id === "antialiasing") {
    return t(`detail.${values.antialiasing === "off" ? "aaOff" : values.antialiasing}`);
  }
  return "";
}

function inspectorData(key, text, locked = false) {
  return `<div${locked ? " data-locked" : ""}><dt class="micro">${tr(key)}</dt><dd>${escapeHtml(text)}</dd></div>`;
}

export class SettingsView {
  constructor(root, { context, preferences, onApply, onExit, onLocale }) {
    this.root = root;
    this.context = context;
    this.onApply = onApply;
    this.onExit = onExit;
    this.onLocale = onLocale;
    this.category = "display";
    this.selected = Object.fromEntries(categoryNames.map(name => [name, categories[name][0].settings[0].id]));
    this.scrolls = {};
    this.setApplied(preferences);
  }

  setApplied(preferences, error = "") {
    this.saved = snapshot(preferences);
    this.draft = { ...this.saved };
    this.error = error;
    this.busy = false;
    this.pendingLocale = false;
  }

  isMounted() {
    return this.shell?.isConnected;
  }

  mount(focus = null) {
    const first = this.context === "first";
    const tabs = categoryNames.map(name => `<button type="button" role="tab" id="tab-${name}"
      data-tab="${name}" data-focus="tab-${name}" aria-controls="category-panel">
      ${icon(name)}<span>${tr(`category.${name}`)}</span></button>`).join("");

    this.root.innerHTML = `<div class="shell settings-shell">
      ${chrome(status(first ? "setup.first" : this.context === "pause" ? "common.pause" : "faction.basic"))}
      <section class="settings-content scene-enter" aria-labelledby="settings-title">
        <div class="screen-heading"><h1 id="settings-title">${tr("common.settings")}</h1></div>
        <div class="settings-grid">
          <div class="category-nav" role="tablist" aria-label="${tr("setup.categories")}" aria-orientation="vertical">${tabs}</div>
          <section id="category-panel" class="settings-panel" role="tabpanel" tabindex="0">
            <div class="panel-heading"><h2 class="micro"></h2><p id="viewport-reading" class="micro"></p></div>
            <div class="settings-list"></div>
          </section>
          <aside class="setting-inspector" aria-labelledby="inspector-heading">
            <header class="inspector-heading"><h2 id="inspector-heading" class="micro">${tr("setup.details")}</h2></header>
            <div class="inspector-scroll"></div>
          </aside>
        </div>
      </section>
      <footer class="command-bar settings-footer">
        <div>
          <button type="button" class="btn btn--primary" data-settings-action="apply" data-focus="apply">${tr("common.apply")}</button>
          <button type="button" class="btn btn--neutral" data-settings-action="restore" data-focus="restore">${tr("common.restore")}</button>
          <span class="dirty-note" role="status"></span>
        </div>
        <div>${first ? `
          <button type="button" class="btn btn--ghost" data-settings-action="leave" data-focus="skip">${tr("common.skip")}</button>
          <button type="button" class="btn btn--neutral" data-settings-action="leave" data-focus="continue">${tr("common.continue")}</button>
        ` : `<button type="button" class="btn btn--neutral" data-settings-action="leave" data-focus="back">${tr("common.back")}</button>`}
        </div>
      </footer>
    </div>`;

    this.shell = this.root.firstElementChild;
    this.panel = this.shell.querySelector(".settings-panel");
    this.list = this.shell.querySelector(".settings-list");
    this.inspector = this.shell.querySelector(".inspector-scroll");

    this.shell.addEventListener("click", event => this.click(event));
    this.list.addEventListener("input", event => {
      const setting = event.target.closest("[data-setting]")?.dataset.setting;
      if (event.target.type === "range" && setting) this.change(setting, Number(event.target.value));
    });
    const inspect = event => {
      const id = event.target.closest("[data-setting]")?.dataset.setting;
      if (id && id !== this.selected[this.category]) this.selectSetting(id);
    };
    this.list.addEventListener("pointerover", inspect);
    this.list.addEventListener("focusin", inspect);
    this.mountCategory();
    const target = focus && this.shell.querySelector(`[data-focus="${focus}"]`);
    if (target && !target.disabled) target.focus({ preventScroll: true });
  }

  rememberScroll() {
    if (this.isMounted()) this.scrolls[this.category] = this.list.scrollTop;
  }

  mountCategory() {
    for (const tab of this.shell.querySelectorAll("[data-tab]")) {
      const active = tab.dataset.tab === this.category;
      tab.setAttribute("aria-selected", active);
      tab.tabIndex = active ? 0 : -1;
    }
    this.panel.setAttribute("aria-labelledby", `tab-${this.category}`);
    this.panel.querySelector("h2").textContent = t(`category.${this.category}`);
    this.list.innerHTML = categories[this.category].map(({ name, settings }) =>
      `<div role="group" aria-labelledby="group-${name}"><h3 class="setting-group micro" id="group-${name}">${tr(`setup.group.${name}`)}</h3>
      ${settings.map(settingRow).join("")}</div>`).join("");
    this.rows = new Map([...this.list.querySelectorAll("[data-setting]")].map(row => [row.dataset.setting, row]));
    this.list.scrollTop = this.scrolls[this.category] ?? 0;
    this.inspector.scrollTop = 0;
    this.update();
  }

  activateCategory(name) {
    if (name === this.category) return;
    this.rememberScroll();
    this.category = name;
    this.mountCategory();
  }

  selectSetting(id) {
    const previous = this.rows.get(this.selected[this.category]);
    if (previous) previous.dataset.active = "false";
    this.selected[this.category] = id;
    this.rows.get(id).dataset.active = "true";
    this.renderInspector();
    this.inspector.scrollTop = 0;
  }

  updateViewport() {
    if (!this.isMounted()) return;
    const label = this.panel.querySelector("#viewport-reading");
    const display = this.category === "display";
    label.hidden = !display;
    if (display) label.textContent = screenMetrics();
  }

  resize() {
    this.updateViewport();
    if (!this.isMounted()) return;
    this.shell.querySelector('[data-tab][aria-selected="true"]').scrollIntoView({ block: "nearest", inline: "nearest" });
    const focused = document.activeElement?.closest("[data-setting]");
    if (focused && this.list.contains(focused)) {
      focused.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  update() {
    this.updateViewport();
    for (const [id, row] of this.rows) {
      const setting = settingsById[id];
      const value = this.draft[id];
      const text = formatSetting(setting, value);
      const reason = availability(setting, this.draft);
      const control = row.querySelector("[data-value-control]");
      row.dataset.active = String(id === this.selected[this.category]);
      row.dataset.dirty = String(value !== this.saved[id]);
      row.dataset.disabled = String(Boolean(reason));
      if (reason) {
        row.tabIndex = 0;
        row.setAttribute("aria-label", `${t(id)}. ${t(reason)}`);
        row.title = t(reason);
      } else {
        row.removeAttribute("tabindex");
        row.removeAttribute("aria-label");
        row.removeAttribute("title");
      }
      for (const field of row.querySelectorAll("button, input")) field.disabled = Boolean(reason) || this.busy;

      if (setting.type === "slider") {
        if (Number(control.value) !== value) control.value = value;
        control.style.setProperty("--fill", `${100 * (value - setting.min) / (setting.max - setting.min)}%`);
        control.setAttribute("aria-valuetext", text);
        row.querySelector("output").textContent = text;
      } else if (setting.type === "toggle") {
        control.setAttribute("aria-checked", value);
        control.querySelector(".switch-label").textContent = text;
      } else {
        control.textContent = text;
        control.setAttribute("aria-label", `${t(id)}, ${text}`);
      }
    }
    this.renderInspector();
    this.updateFooter();
  }

  renderInspector() {
    const id = this.selected[this.category];
    const setting = settingsById[id];
    const label = formatSetting(setting, this.draft[id]);
    const description = t(`${id}.help`);
    const interpretation = meaning(setting, this.draft);
    const related = [...new Set([...(setting.related ?? []), setting.dependency?.id].filter(Boolean))];
    const formatter = new Intl.ListFormat(currentLanguage(), { style: "short", type: "conjunction" });
    const condition = setting.dependency ? `lock.${setting.dependency.reason}` : "";
    const unavailable = availability(setting, this.draft);
    const oldScroll = this.inspector.scrollTop;

    this.inspector.innerHTML = `<h3>${tr(id)}</h3><p>${escapeHtml(description)}</p>
      ${settingPreview(setting, this.draft, label)}
      <dl class="inspector-data">
        ${inspectorData("setup.current", interpretation ? `${label} · ${interpretation}` : label)}
        ${inspectorData("setup.impact", t(`cost.${setting.cost ?? "none"}`))}
        ${related.length ? inspectorData("setup.related", formatter.format(related.map(key => t(key)))) : ""}
        ${condition || unavailable ? inspectorData("setup.lockReason", t(unavailable || condition), Boolean(unavailable)) : ""}
      </dl>`;
    this.inspector.scrollTop = oldScroll;
  }

  hasChanges() {
    return Object.keys(this.draft).some(id => this.draft[id] !== this.saved[id]);
  }

  fullscreenPending() {
    return this.draft.displayMode !== actualDisplayMode() && fullscreenAvailable();
  }

  updateFooter() {
    const apply = this.shell.querySelector('[data-settings-action="apply"]');
    const note = this.shell.querySelector(".dirty-note");
    const proceed = this.shell.querySelector('[data-focus="continue"]');
    const dirty = this.hasChanges();
    apply.disabled = this.busy || this.pendingLocale || !(dirty || this.fullscreenPending());
    if (proceed) proceed.disabled = this.busy || dirty;
    const message = this.error || (dirty ? "setup.dirty" : this.fullscreenPending() ? "setup.fullscreenPending" : "");
    const text = message ? t(message) : "";
    if (note.textContent !== text) note.textContent = text;
    note.dataset.error = String(Boolean(this.error));
  }

  change(id, value) {
    if (this.busy || this.draft[id] === value) return;
    this.draft[id] = value;
    this.error = "";
    if (id === "quality" && presets[value]) {
      Object.assign(this.draft, presets[value]);
    } else if (presetMembers.includes(id)) {
      this.draft.quality = "custom";
    }
    if (id === "illumination" && value === "off") this.draft.rayTracing = "off";
    if (id === "language") void this.previewLocale();
    if (settingsById[id].retained) applyAppearance(this.draft);
    this.update();
  }

  async previewLocale() {
    const code = this.draft.language;
    const applyToken = Symbol();
    this.localeToken = applyToken;
    this.pendingLocale = true;
    try {
      const messages = await loadCatalog(code);
      if (applyToken !== this.localeToken || !this.isMounted()) return;
      this.pendingLocale = false;
      useCatalog(code, messages);
      this.onLocale();
      this.rememberScroll();
      this.mount(document.activeElement?.dataset.focus);
    } catch {
      if (applyToken !== this.localeToken || !this.isMounted()) return;
      this.pendingLocale = false;
      this.draft.language = currentLanguage();
      this.error = "language.loadError";
      this.update();
    }
  }

  cycle(id, direction) {
    const setting = settingsById[id];
    if (availability(setting, this.draft)) return;
    const { options } = setting;
    let next = (options.indexOf(this.draft[id]) + direction + options.length) % options.length;
    if (id === "quality" && options[next] === "custom") {
      next = (next + direction + options.length) % options.length;
    }
    this.change(id, options[next]);
  }

  restoreDefaults() {
    openDialog(this.root, {
      title: t("setup.defaultsTitle"),
      body: t("setup.defaultsBody"),
      primary: {
        label: t("common.restore"),
        run: () => {
          this.draft = { ...defaults };
          this.error = "";
          applyAppearance(this.draft);
          if (this.pendingLocale || this.draft.language !== currentLanguage()) void this.previewLocale();
          this.update();
        },
      },
    });
  }

  leave() {
    if (this.busy) return;
    if (!this.hasChanges()) {
      this.onExit();
      return;
    }
    openDialog(this.root, {
      title: t("setup.discardTitle"),
      body: t("setup.discardBody"),
      primary: { label: t("common.discard"), run: this.onExit },
    });
  }

  bind(id) {
    openDialog(this.root, {
      title: t("bind.title"),
      body: t("bind.capture", { setting: t(id) }),
      secondary: { label: t("bind.clear"), run: () => this.change(id, null) },
      onKey: (event, feedback) => {
        if (event.repeat || event.isComposing || event.metaKey) return;
        if (event.ctrlKey && !event.code.startsWith("Control")) {
          feedback.textContent = t("bind.reserved");
          return;
        }
        event.preventDefault();
        if ((event.altKey && !event.code.startsWith("Alt")) || !canBind(event.code)) {
          feedback.textContent = t("bind.reserved");
          return;
        }

        const conflict = keyBindings.find(setting => setting.id !== id && this.draft[setting.id] === event.code);
        if (conflict) {
          openDialog(this.root, {
            title: t("bind.conflictTitle"),
            body: t("bind.conflictBody", { key: keyLabel(event.code), setting: t(conflict.id) }),
            primary: {
              label: t("common.replace"),
              run: () => {
                this.draft[conflict.id] = null;
                this.change(id, event.code);
              },
            },
          });
        } else {
          closeDialog();
          this.change(id, event.code);
        }
      },
    });
  }

  click(event) {
    const button = event.target.closest("button");
    if (!button || this.busy) return;
    const { tab, settingsAction, step } = button.dataset;
    if (tab) {
      this.activateCategory(tab);
      return;
    }
    if (settingsAction) {
      if (settingsAction === "apply") {
        this.rememberScroll();
        this.busy = true;
        this.updateFooter();
        this.onApply(this, { ...this.draft });
      }
      if (settingsAction === "restore") this.restoreDefaults();
      if (settingsAction === "leave") this.leave();
      return;
    }

    const id = button.closest("[data-setting]")?.dataset.setting;
    if (!id) return;
    this.selectSetting(id);
    if (step) this.cycle(id, Number(step));
    if (button.hasAttribute("data-switch")) this.change(id, !this.draft[id]);
    if (button.hasAttribute("data-bind")) this.bind(id);
  }

  keydown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      this.leave();
      return;
    }
    const tab = event.target.closest("[data-tab]");
    if (tab && ["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const index = categoryNames.indexOf(tab.dataset.tab);
      const direction = event.key === "ArrowUp" ? -1 : 1;
      let next = (index + direction + categoryNames.length) % categoryNames.length;
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = categoryNames.length - 1;
      this.activateCategory(categoryNames[next]);
      this.shell.querySelector(`[data-tab="${categoryNames[next]}"]`).focus();
    } else if (event.target.closest(".enum") && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
      event.preventDefault();
      this.cycle(event.target.closest("[data-setting]").dataset.setting, event.key === "ArrowLeft" ? -1 : 1);
    }
  }
}
