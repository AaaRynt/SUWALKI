import { keyLabel, t } from "./i18n.js";

const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => entities[character]);
}

export function tr(key, replacements) {
  return escapeHtml(t(key, replacements));
}

export function icon(name) {
  return `<svg class="icon" aria-hidden="true" focusable="false"><use href="./assets/ui/icons.svg#${name}"></use></svg>`;
}

export function brandLockup() {
  return `<div class="brand-lockup"><img class="mark" src="./assets/brand/mark.svg" alt=""><img class="wordmark" src="./assets/brand/wordmark.svg" alt="SUWAŁKI"></div>`;
}

export function chrome(right) {
  return `<header class="chrome">${brandLockup()}${right}</header>`;
}

export function status(key) {
  return `<p class="chrome-status micro" data-text="${key}">${tr(key)}</p>`;
}

export function hint(keys, label) {
  return `<span class="key-hint"><kbd>${escapeHtml(keys.map(keyLabel).join(" "))}</kbd><span data-text="${label}">${tr(label)}</span></span>`;
}

let currentDialog = null;

export function openDialog(root, options) {
  const opener = currentDialog?.opener ?? document.activeElement;
  closeDialog(false);
  const backdrop = document.createElement("div");
  backdrop.className = "modal-scrim";
  backdrop.innerHTML = `<section class="modal-panel scene-enter" role="dialog" aria-modal="true"
      aria-labelledby="modal-title" aria-describedby="modal-body" tabindex="-1">
    <h2 id="modal-title">${escapeHtml(options.title)}</h2>
    <p id="modal-body">${escapeHtml(options.body)}</p>
    ${options.onKey ? `<p class="press-key micro" aria-live="polite">${tr("bind.prompt")}</p>` : ""}
    <div class="modal-actions">
      <button class="btn btn--neutral" type="button" data-dialog="cancel">${tr("common.cancel")}</button>
      ${options.secondary ? `<button class="btn btn--ghost" type="button" data-dialog="secondary">${escapeHtml(options.secondary.label)}</button>` : ""}
      ${options.primary ? `<button class="btn btn--primary" type="button" data-dialog="primary">${escapeHtml(options.primary.label)}</button>` : ""}
    </div>
  </section>`;
  const background = root.firstElementChild;
  const panel = backdrop.firstElementChild;
  background.inert = true;
  root.append(backdrop);
  currentDialog = { opener, background, backdrop, panel, onKey: options.onKey };
  backdrop.addEventListener("click", event => {
    const action = event.target.closest("[data-dialog]")?.dataset.dialog;
    if (action) {
      closeDialog();
      options[action]?.run?.();
    }
  });
  (options.onKey ? panel : panel.querySelector('[data-dialog="cancel"]')).focus();
}

export function closeDialog(restoreFocus = true) {
  if (!currentDialog) return;
  const { opener, background, backdrop } = currentDialog;
  currentDialog = null;
  background.inert = false;
  backdrop.remove();
  if (restoreFocus && opener?.isConnected) opener.focus({ preventScroll: true });
}

export function handleDialogKey(event) {
  if (!currentDialog) return false;
  if (event.key === "Escape") {
    event.preventDefault();
    closeDialog();
  } else if (event.key === "Tab") {
    const buttons = [...currentDialog.panel.querySelectorAll("button")];
    const activeIndex = buttons.indexOf(document.activeElement);
    const nextIndex = activeIndex === -1
      ? (event.shiftKey ? buttons.length - 1 : 0)
      : (activeIndex + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
    event.preventDefault();
    buttons[nextIndex].focus();
  } else if (!event.target.closest("button") || !["Enter", " "].includes(event.key)) {
    currentDialog.onKey?.(event, currentDialog.panel.querySelector(".press-key"));
  }
  return true;
}
