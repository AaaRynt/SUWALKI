import { dimensions, number } from "./i18n.js";
import { displayDimensions } from "./preferences.js";
import { escapeHtml, tr } from "./ui.js";

const grid = '<path d="M16 26H304M16 52H304M16 78H304M16 104H304M16 130H304M35 13V145M85 13V145M135 13V145M185 13V145M235 13V145M285 13V145" fill="none" stroke="#365363" stroke-opacity=".48"/>';
const brackets = '<path d="M12 25V12H29m262 0h17v13m0 108v13h-17m-262 0H12v-13" fill="none" stroke="#8baab8" stroke-opacity=".65"/>';
const focusColor = "var(--ice)";
const highlight = "var(--accent)";

function scene(content) {
  return `<svg viewBox="0 0 320 158" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path fill="#14232f" d="M0 0h320v158H0z"/>${grid}${brackets}${content}</svg>`;
}

function display(values) {
  const pane = values.displayMode === "fullscreen"
    ? '<rect x="76" y="29" width="168" height="92" fill="#7492a34f" stroke="var(--ice)"/>'
    : '<path d="M97 43h126v68H97z" fill="#7492a34f" stroke="var(--ice)"/><path d="M97 55h126m-116-6h3m4 0h3m4 0h3" stroke="var(--ice)"/>';
  return scene(`<path d="M69 22h182v107H69z" fill="#0d1722" stroke="#819ba9" stroke-width="1.5"/>${pane}
    <path d="M160 130v13m-24 0h48" stroke="#9ab3be" stroke-width="2"/><path d="M159 77h19m-9-9v18" opacity=".53" stroke="${highlight}"/>`);
}

function resolution(values) {
  const columns = Math.round(values.renderScale / 6);
  const rows = Math.round(columns * .52);
  const stepX = 132 / columns;
  const stepY = 76 / rows;
  const marks = Array.from({ length: columns + 1 }, (_, i) => `M${(30 + i * stepX).toFixed(2)} 39v76`).join("");
  const lines = Array.from({ length: rows + 1 }, (_, i) => `M30 ${(39 + i * stepY).toFixed(2)}h132`).join("");
  const scale = values.renderScale / 100;
  const label = escapeHtml(dimensions(...displayDimensions(values.resolution).map(size => Math.round(size * scale))));
  return scene(`<rect x="30" y="39" width="132" height="76" fill="#1d3645" stroke="#64828e"/>
    <path d="${marks}${lines}" stroke="#88aebc" stroke-width=".65" opacity=".62"/>
    <rect x="${30 + Math.round(columns * .43) * stepX}" y="${39 + Math.round(rows * .4) * stepY}" width="${stepX}" height="${stepY}" fill="${highlight}"/>
    <path d="M169 77h14m-4-4 4 4-4 4" fill="none" stroke="#94adba"/>
    <rect x="190" y="48" width="102" height="58" fill="#1e3140" stroke="#87a7b5"/>
    <path d="m190 98 34-28 23 15 18-12 27 24v9H190z" fill="#587785"/>
    <text x="241" y="131" fill="${focusColor}" text-anchor="middle" font-size="10" font-family="monospace">${label}</text>`);
}

function fov(values, setting) {
  const angle = values[setting.id];
  const r = 108;
  const half = angle * Math.PI / 360;
  const dx = (r * Math.sin(half)).toFixed(2);
  const top = (130 - r * Math.cos(half)).toFixed(2);
  return scene(`<path d="M39 39h46v30H39zm196 0h46v30h-46zM32 83h22v39H32zm234 0h22v39h-22zM106 20h108v13H106z" fill="#233945" stroke="#4d6875"/>
    <path d="M160 130 ${160 - dx} ${top}A${r} ${r} 0 0 1 ${160 + Number(dx)} ${top}Z" fill="#7eaab849" stroke="${focusColor}" stroke-width="1.5"/>
    <path d="M160 125V27" stroke="${highlight}" stroke-dasharray="4 5" opacity=".8"/>
    <path d="m154 133 6-11 6 11z" fill="${highlight}"/>
    <rect x="137" y="61" width="46" height="19" fill="#111c25" stroke="#6d8b97"/>
    <text x="160" y="74" fill="${focusColor}" text-anchor="middle" font-size="11" font-family="monospace">${escapeHtml(number(angle))}°</text>`);
}

function calibration(values) {
  const brightness = .52 + values.brightness / 100 * .96;
  const contrast = .35 + values.contrast / 100 * 1.3;
  const patches = [12, 28, 52, 81, 119, 162, 208, 247].map((level, i) =>
    `<rect x="${24 + 34 * i}" y="108" width="34" height="25" fill="rgb(${level},${level},${level})"/>`).join("");
  return scene(`<g style="filter: brightness(${brightness}) contrast(${contrast})">
    <path fill="#637780" d="M24 23h272v78H24z"/>
    <path fill="#879694" d="m24 65 37-16 59 12 35-7 66 5 48-21 27 7v48H24z"/>
    <path fill="#2c3b44" d="m24 79 66 6 47-14 91 6 68-20v44H24z"/>
    <path fill="#17232c" d="M47 46h50v44H47zm10-10h31v11H57m109 26 22-13 36 4v25h-58z"/>
    <path stroke="#bec3bc" opacity=".51" d="m137 99 42-18m-24 20 33-18m39 18-30-16m62 16-55-17"/>
    ${patches}</g>`);
}

function anisotropy(values) {
  const rows = [30, 33, 37, 42, 48, 57, 68, 82, 100, 121, 145];
  const lines = rows.map(y => `M25 ${y}h270`).join("");
  const rays = Array.from({ length: 13 }, (_, i) => `M${116 + i * 7.3} 22 ${-34 + i * 32.3} 145`).join("");
  const level = Math.log2(values.anisotropy);
  return scene(`<defs>
    <clipPath id="sample-terrain"><path d="M112 24h96l87 121H25z"/></clipPath>
    <clipPath id="sample-focus"><path d="M25 ${104 - level * 20}h270v145H25z"/></clipPath>
    <filter id="sample-blur"><feGaussianBlur stdDeviation="${(4.8 - level * 1.04).toFixed(2)}"/></filter>
  </defs>
  <path fill="#203747" stroke="#7291a0" d="M112 24h96l87 121H25z"/>
  <g clip-path="url(#sample-terrain)" fill="none">
    <path d="${lines}${rays}" stroke="#aac7cf" stroke-width="1.15" filter="url(#sample-blur)" opacity=".73"/>
    <path d="${lines}${rays}" clip-path="url(#sample-focus)" stroke="#aac7cf" stroke-width="1.15" opacity=".73"/>
    <path d="M26 ${104 - level * 20}h268" stroke="${highlight}" stroke-dasharray="4 4"/>
  </g>`);
}

function shadows(values) {
  const qualities = {
    low: { shape: "91,102 145,102 145,95 185,95 185,88 226,88 226,79 255,79 255,111 211,111 211,120 166,120 166,128 108,128", blur: .4 },
    medium: { shape: "91,102 135,99 210,82 255,77 261,103 206,114 161,123 108,128", blur: 1.65 },
    high: { shape: "91,102 249,74 262,102 108,128", blur: 3.4 },
    ultra: { shape: "91,102 249,74 262,102 108,128", blur: 5.25 },
  };
  const { shape, blur } = qualities[values.shadows];
  return scene(`<defs><filter id="sample-shadow"><feGaussianBlur stdDeviation="${blur}"/></filter></defs>
    <path fill="#49616a" d="m40 118 144-55 112 16v63H40z"/>
    <polygon points="${shape}" fill="#050d16" opacity=".86" filter="url(#sample-shadow)"/>
    <path fill="#6a8b98" d="m89 69 17-13 38 9-18 14z"/>
    <path fill="#415b67" d="m89 69 37 10v49l-37-11z"/>
    <path fill="#2c404b" d="m126 79 18-14v43l-18 20z"/>
    <path d="M58 35 92 64m-23-8 15 15" stroke="${highlight}" stroke-dasharray="4 4" opacity=".75"/><circle cx="55" cy="33" r="4" fill="${highlight}"/>`);
}

function rays(values) {
  const reflected = values.rayTracing !== "off"
    ? `<path fill="#65a5c345" d="m153 98 21-8 19 7-20 9z"/><path d="m68 39 94 57 65-52M162 96l58-14" fill="none" stroke="${highlight}" stroke-width="1.6" stroke-dasharray="5 4"/>
       <circle cx="162" cy="96" r="3" fill="${highlight}"/>`
    : '<path d="m68 39 94 57" stroke="#738996" stroke-dasharray="4 4"/>';
  const indirect = values.rayTracing === "full"
    ? `<path fill="#f2a66529" d="m217 44 38-13v52l-38 19z"/><path d="m162 96 67-11 43 43m-110-32 56-34 37 5" fill="none" stroke="${focusColor}" stroke-dasharray="4 4"/>`
    : "";
  return scene(`<path fill="#466470" d="m65 116 133-46 87 29-136 41z"/>
    <path fill="#284552" d="m199 30 64-13v82l-64-29z"/>
    <path fill="none" stroke="#7995a1" d="m65 116 84 24 136-41-87-29V30l65-13v77"/>
    ${reflected}${indirect}<circle cx="68" cy="39" r="6.5" fill="${highlight}"/>`);
}

function aliasing(values) {
  const jagged = "M0 79h10v-8h14v-8h14v-8h14v-8h14v-8h14v-8h14v-8h14v-8h10v56H0Z";
  const smooth = "M0 79 118 15v56H0Z";
  const mode = values.antialiasing;
  return scene(`<defs>
    <filter id="aa-soft"><feGaussianBlur stdDeviation="1.25"/></filter>
    <pattern id="aa-pixels" width="14" height="8" patternUnits="userSpaceOnUse"><path d="M14 0H0v8" fill="none" stroke="#8eb1bf" opacity=".4" stroke-width="1"/></pattern>
  </defs>
  <path stroke="#587683" stroke-dasharray="3 3" d="M160 28v103"/>
  <g transform="translate(24 31)">
    <path d="M0 0h118v96H0z" fill="#182c38" stroke="#607d89"/><path d="${jagged}" fill="#789ca9"/><rect width="118" height="96" fill="url(#aa-pixels)"/>
  </g>
  <g transform="translate(179 31)">
    <path d="M0 0h118v96H0z" fill="#182c38" stroke="#607d89"/>
    <path d="${mode === "taa" ? smooth : jagged}" fill="#9bb9c1" ${mode === "fxaa" ? 'filter="url(#aa-soft)"' : ""}/><rect width="118" height="96" fill="url(#aa-pixels)"/>
  </g>`);
}

function sharpness(values) {
  const amount = values.sharpness / 140;
  const kernel = `0 ${-amount} 0 ${-amount} ${1 + 4 * amount} ${-amount} 0 ${-amount} 0`;
  const edges = '<path d="m7 94 33-50 9 8 18-29 32 51 22-26 10 17v37H7z" fill="#6a8c95"/><path d="m7 88 29-40 5 8L22 97zm39 0 38-46 4 8-36 47z" fill="#b6cccf"/><path d="M11 24h109m-109 6h109" stroke="#607c8a" stroke-width="1.3"/>';
  return scene(`<defs>
    <filter id="sharp-reference"><feGaussianBlur stdDeviation="1.25"/></filter>
    <filter id="sharp-output"><feGaussianBlur stdDeviation=".95" result="reference"/><feConvolveMatrix in="reference" order="3" kernelMatrix="${kernel}" preserveAlpha="true"/></filter>
  </defs>
  <path stroke="#587683" stroke-dasharray="3 3" d="M160 28v103"/>
  <g transform="translate(22 24)"><rect width="131" height="110" fill="#213541" stroke="#6c8996"/><g filter="url(#sharp-reference)">${edges}</g></g>
  <g transform="translate(166 24)"><rect width="131" height="110" fill="#213541" stroke="#6c8996"/><g filter="url(#sharp-output)">${edges}</g></g>`);
}

function sensitivity(values, setting) {
  const multiplier = setting.id === "aimSensitivity" ? values.mouseSensitivity * values.aimSensitivity / 100 : values.mouseSensitivity;
  const degrees = 30 * multiplier;
  const radians = degrees * Math.PI / 180;
  const endX = (229 + 53 * Math.sin(radians)).toFixed(2);
  const endY = (103 - 53 * Math.cos(radians)).toFixed(2);
  return scene(`<path d="M34 106h104m-8-6 8 6-8 6M34 101v10" stroke="#7c9ea9" fill="none"/>
    <path d="M70 83V51a12 12 0 0 1 12-12h9a12 12 0 0 1 12 12v32a12 12 0 0 1-12 12h-9a12 12 0 0 1-12-12zm0-23h33m-17-19v18" fill="#253f4d" stroke="${focusColor}"/>
    <path d="M176 103a53 53 0 0 1 106 0" stroke="#668893" fill="none"/>
    <path d="M229 103V50" stroke="#98b0b9" stroke-dasharray="3 4"/>
    <path d="M229 50A53 53 0 ${degrees > 180 ? 1 : 0} 1 ${endX} ${endY}L229 103" fill="#a1cbd144" stroke="${highlight}" stroke-width="1.4"/>
    <circle cx="229" cy="103" r="3.2" fill="${highlight}"/>
    <text x="229" y="131" fill="${focusColor}" text-anchor="middle" font-size="11" font-family="monospace">${escapeHtml(number(degrees, { maximumFractionDigits: 1 }))}°</text>`);
}

function colors(values) {
  const palettes = {
    default: ["#8bc3d7", "#eaa46e", "#8eb798"],
    deuteranopia: ["#9dd5ff", "#f2cf78", "#b3b8dc"],
    protanopia: ["#abd8f0", "#f4d099", "#bea8dc"],
    tritanopia: ["#b4ddd4", "#ffa693", "#b3a7e5"],
  };
  const [ice, warm, neutral] = palettes[values.colorMode];
  return scene(`<path fill="#1a303c" stroke="#52707c" d="M27 41h78v76H27zm94 0h78v76h-78zm94 0h78v76h-78z"/>
    <g fill="none" stroke-width="2.2">
      <path d="m66 63 16 16-16 16-16-16z" stroke="${ice}" fill="${ice}42"/>
      <path d="m160 62 17 31h-34z" stroke="${warm}" fill="${warm}42"/>
      <rect x="240" y="65" width="28" height="28" stroke="${neutral}" fill="${neutral}42"/>
    </g>`);
}

function crosshair(values) {
  const forms = {
    off: "",
    classic: '<path d="M-19 0h13m12 0h13M0-19v13m0 12v13"/><circle r="1.3" fill="currentColor" stroke="none"/>',
    dot: '<circle r="3.1" fill="currentColor" stroke="none"/>',
    ring: '<circle r="14"/><circle r="1.4" fill="currentColor" stroke="none"/>',
    chevron: '<path d="m-14 7 14-14 14 14M0 4v6"/>',
  };
  const palette = { white: "#f1f5f5", green: "#b3ec82", cyan: "#71e2f3", amber: "#f9b56c" };
  return scene(`<path fill="#527786" d="m13 98 65-52 34 24 85-22 110 43v50H13z"/><path fill="#2c4552" d="m13 111 95-29 30 16 65-18 104 20v41H13z"/>
    <path d="m144 91 23-26 22 4v33h-45z" fill="#223742"/><path d="m138 135 28-36 60 29" fill="none" stroke="#93adad" opacity=".65"/>
    <g transform="translate(160 79) scale(${values.crosshairSize / 100})" style="color:${palette[values.crosshairColor]}" fill="none" stroke="currentColor" stroke-width="2" paint-order="stroke" filter="drop-shadow(0 1px 1px #080d11)">
      ${forms[values.crosshair]}</g>`);
}

function subtitles(values) {
  const line = values.subtitles ? `<span>${tr("preview.subtitleLine")}</span>` : "";
  return `<div class="subtitle-preview" data-background="${values.subtitleBackground}" style="--preview-size:${values.subtitleSize * .0086}rem" aria-hidden="true">${line}</div>`;
}

function cursor(values) {
  const pointers = {
    system: '<path d="m-12-14 1 26 7-7 5 10 4-2-5-10 10-2z" fill="#e9eff1" stroke="#0b1118" stroke-width="1.5"/>',
    precision: '<path d="M0-16v10m0 12v10M-16 0h10m12 0h10" stroke="#0b1118" stroke-width="4"/><path d="M0-16v10m0 12v10M-16 0h10m12 0h10" stroke="#e9eff1" stroke-width="2"/><circle r="2" fill="var(--accent)"/>',
    largePointer: '<path d="m-20-21 2 38 10-9 8 14 6-3-7-14 15-4z" fill="#f4f8fa" stroke="#090e15" stroke-width="3" stroke-linejoin="round"/>',
  };
  return scene(`<circle cx="160" cy="79" r="38" fill="#293f4c" stroke="#63838f"/><g transform="translate(160 79)">${pointers[values.cursor]}</g>`);
}

const previews = { display, resolution, fov, calibration, anisotropy, shadows, rays, aliasing, sharpness, sensitivity, colors, crosshair, subtitles, cursor };

export function settingPreview(setting, values, label) {
  if (!setting.preview) return "";
  return `<figure class="inspector-preview">
    ${previews[setting.preview](values, setting)}
    <figcaption class="inspector-preview-caption micro"><span>${tr("setup.preview")}</span><span>${escapeHtml(label)}</span></figcaption>
  </figure>`;
}
