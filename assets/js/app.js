import {
  getPatternOptions,
  hasPattern,
  getDefaultPatternKey,
  loadPattern,
  unloadActivePattern,
} from "./patterns/index.js";
import { resolveParams } from "./core/schema.js";
import { createColorPicker } from "./core/color-picker.js";
import { createDropdown } from "./core/dropdown.js";
import {
  loadStudioState,
  saveStudioState,
  clearStudioState,
  loadPresetsMap,
  savePresetsMap,
} from "./core/storage.js";
import { downloadSVG, downloadRaster, copyPNGToClipboard } from "./core/exporter.js";
import { createSmoothSlider } from "./core/slider.js";

const patternSelect = document.getElementById("pattern-select");
const presetSelect = document.getElementById("preset-select");
const presetRenameInput = document.getElementById("preset-rename-input");
const btnRenamePreset = document.getElementById("btn-rename-preset");
const dynamicControls = document.getElementById("dynamic-controls");
const container = document.getElementById("canvas-container");
const filenameInput = document.getElementById("export-filename");
const exportSection = document.getElementById("export-section");
const btnExportToggle = document.getElementById("btn-export-toggle");
const btnCopyPng = document.getElementById("btn-copy-png");
const fileExtLabel = document.getElementById("file-ext-label");
const exportScaleEl = document.getElementById("export-scale");

let exportFormat = "svg";
let exportScale = 2;
let sliderInstances = {};

createDropdown(document.getElementById("export-format"), {
  options: [
    { label: "SVG (Vector)", value: "svg" },
    { label: "PNG (Raster)", value: "png" },
    { label: "JPEG (Raster)", value: "jpeg" },
  ],
  value: exportFormat,
  onChange: (val) => {
    exportFormat = val;
    fileExtLabel.textContent = val === "jpeg" ? ".jpg" : `.${val}`;
    exportScaleEl.style.opacity = val === "svg" ? "0.45" : "1";
    exportScaleEl.style.pointerEvents = val === "svg" ? "none" : "auto";
  },
});

createDropdown(exportScaleEl, {
  options: [
    { label: "1× (600px)", value: "1" },
    { label: "2× (1200px)", value: "2" },
    { label: "4× (2400px)", value: "4" },
  ],
  value: String(exportScale),
  onChange: (val) => {
    exportScale = Number(val);
    btnCopyPng.textContent = `Copy PNG (${exportScale}×)`;
  },
});


// Disable scale selector initially while SVG is active
exportScaleEl.style.opacity = "1";
exportScaleEl.style.pointerEvents = "auto";

btnCopyPng.addEventListener("click", async () => {
  const orig = btnCopyPng.textContent;
  try {
    await copyPNGToClipboard(currentSVG, { scale: exportScale });
    btnCopyPng.textContent = "PNG Copied!";
  } catch {
    btnCopyPng.textContent = "Copy Failed";
  }
  setTimeout(() => {
    btnCopyPng.textContent = `Copy PNG (${exportScale}×)`;
  }, 1500);
});

document.getElementById("btn-download").addEventListener("click", () => {
  const rawName = filenameInput.value.trim().replace(/\.(svg|png|jpe?g)$/i, "");
  const fallback =
    activePreset !== "default" && activePreset !== "custom"
      ? activePreset
      : `${activeKey}-${state.seed || 1}`;
  const safeName = rawName.replace(/[^a-zA-Z0-9_-]+/g, "-") || fallback;

  if (exportFormat === "svg") {
    downloadSVG(currentSVG, safeName);
  } else {
    downloadRaster(currentSVG, safeName, {
      format: exportFormat,
      scale: exportScale,
      bgColor: bgState.hex,
    });
  }
});

btnExportToggle.addEventListener("click", () => {
  const collapsed = exportSection.classList.toggle("is-collapsed");
  btnExportToggle.setAttribute("aria-expanded", String(!collapsed));
});

const DEFAULT_BG = { hex: "#000000", alpha: 1 };
const DEFAULT_STROKE = { hex: "#FFFFFF", alpha: 1 };

function buildDefaultConfig(patternModule) {
  return {
    params: resolveParams(patternModule.params, {}),
    bg: { ...DEFAULT_BG },
    stroke: { ...DEFAULT_STROKE },
  };
}

// Hydrate presets map: { [patternKey]: { default: {...}, preset1: {...} } }
let presetsMap = loadPresetsMap();

function ensurePatternPresets(patternKey, patternModule = activePattern) {
  if (!presetsMap[patternKey] || typeof presetsMap[patternKey] !== "object") {
    presetsMap[patternKey] = {};
  }
  if (patternModule) {
    // Always keep "default" calibrated to #000000 / #FFFFFF + schema defaults
    presetsMap[patternKey].default = buildDefaultConfig(patternModule);
  }
}

// Hydrate active session state
const saved = loadStudioState();
const hasSavedPattern = Boolean(saved?.activeKey && hasPattern(saved.activeKey));
let activeKey = hasSavedPattern ? saved.activeKey : getDefaultPatternKey();
let activePattern = null;
let activePreset = hasSavedPattern ? (saved?.activePreset || "default") : "default";
let bgState = hasSavedPattern && saved?.bg ? saved.bg : { ...DEFAULT_BG };
let strokeState = hasSavedPattern && saved?.stroke ? saved.stroke : { ...DEFAULT_STROKE };
let state = hasSavedPattern && saved?.state ? saved.state : {};
let currentSVG = "";
let isRenaming = false;
let loadSequence = 0;

filenameInput.value = saved?.filename || "";

function persistSession() {
  saveStudioState({
    activeKey,
    activePreset,
    bg: bgState,
    stroke: strokeState,
    state,
    filename: filenameInput.value.trim(),
  });
}

function updateSliderFill(input) {
  const min = parseFloat(input.min) || 0;
  const max = parseFloat(input.max) || 100;
  const val = parseFloat(input.value) || 0;
  const pct = max === min ? 0 : ((val - min) / (max - min)) * 100;
  input.style.setProperty("--fill", `${pct}%`);
}

function getPresetOptions(patternKey) {
  ensurePatternPresets(patternKey, activePattern);
  const names = Object.keys(presetsMap[patternKey] || {});
  if (!names.includes("default")) names.unshift("default");
  const opts = names.map((name) => ({
    label: name === "default" ? "Default" : name,
    value: name,
    deletable: name !== "default",
  }));

  if (activePreset === "custom" && !names.includes("custom")) {
    opts.push({ label: "Custom", value: "custom", deletable: false });
  }
  return opts;
}

function refreshPresetDropdown() {
  presetDropdown.setOptions(getPresetOptions(activeKey), activePreset);
  btnRenamePreset.style.visibility =
    activePreset === "default" ? "hidden" : "visible";
}

function markAsCustom() {
  if (activePreset !== "custom") {
    activePreset = "custom";
    refreshPresetDropdown();
  }
}

const bgPicker = createColorPicker(document.getElementById("picker-bg"), {
  label: "Background",
  defaultHex: bgState.hex,
  defaultAlpha: bgState.alpha,
  onChange: (val) => {
    bgState = val;
    markAsCustom();
    render();
  },
});

const strokePicker = createColorPicker(document.getElementById("picker-stroke"), {
  label: "Stroke",
  defaultHex: strokeState.hex,
  defaultAlpha: strokeState.alpha,
  onChange: (val) => {
    strokeState = val;
    markAsCustom();
    render();
  },
});

const patternDropdown = createDropdown(patternSelect, {
  options: getPatternOptions(),
  value: activeKey,
  onChange: (newKey) => {
    switchPattern(newKey);
  },
});

const presetDropdown = createDropdown(presetSelect, {
  options: getPresetOptions(activeKey),
  value: activePreset,
  onChange: (presetName) => {
    if (presetName === "custom") return;
    applyPreset(presetName);
  },
  onDelete: (presetName) => {
    if (presetName === "default" || presetName === "custom") return;

    presetsMap = loadPresetsMap();
    if (presetsMap[activeKey]) {
      delete presetsMap[activeKey][presetName];
      savePresetsMap(presetsMap);
    }

    // If the deleted preset was currently active, revert cleanly to Default
    if (activePreset === presetName) {
      applyPreset("default");
    } else {
      refreshPresetDropdown();
    }
  },
});

function applyPreset(presetName) {
  if (!activePattern) return;
  presetsMap = loadPresetsMap();
  ensurePatternPresets(activeKey, activePattern);

  const patternBucket = presetsMap[activeKey] || {};
  const entry = patternBucket[presetName] || patternBucket.default;

  activePreset = patternBucket[presetName] ? presetName : "default";
  state = resolveParams(activePattern.params, entry.params || {});
  bgState = entry.bg ? { hex: entry.bg.hex, alpha: entry.bg.alpha ?? 1 } : { ...DEFAULT_BG };
  strokeState = entry.stroke ? { hex: entry.stroke.hex, alpha: entry.stroke.alpha ?? 1 } : { ...DEFAULT_STROKE };

  bgPicker.setValue(bgState);
  strokePicker.setValue(strokeState);
  refreshPresetDropdown();
  buildControls(activePattern, state);
}

/**
 * Dynamically loads the selected pattern module, releasing any previously active module.
 * @param {string} newKey - Target pattern key
 * @param {Object} [opts] - Initialization options
 * @param {string} [opts.presetName="default"] - Preset to apply after loading
 * @param {Object|null} [opts.initialState=null] - Saved parameter state for session restore
 */
async function switchPattern(newKey, { presetName = "default", initialState = null } = {}) {
  const seq = ++loadSequence;

  activePattern = null;
  sliderInstances = {};
  dynamicControls.innerHTML = "";
  currentSVG = "";
  unloadActivePattern();

  try {
    const loaded = await loadPattern(newKey);
    if (!loaded || seq !== loadSequence) return;

    activeKey = newKey;
    activePattern = loaded;
    ensurePatternPresets(activeKey, activePattern);
    savePresetsMap(presetsMap);

    if (initialState) {
      state = resolveParams(activePattern.params, initialState);
      bgPicker.setValue(bgState);
      strokePicker.setValue(strokeState);
      refreshPresetDropdown();
      buildControls(activePattern, state);
    } else {
      applyPreset(presetName);
    }
  } catch (err) {
    console.error(`Failed to load pattern "${newKey}":`, err);
  }
}

// Inline Pencil Rename & Save Flow
function openRenameInput() {
  isRenaming = true;
  presetSelect.hidden = true;
  presetRenameInput.hidden = false;
  presetRenameInput.value = activePreset === "custom" ? "" : activePreset;
  presetRenameInput.focus();
  presetRenameInput.select();
}

function cancelRename() {
  isRenaming = false;
  presetRenameInput.hidden = true;
  presetSelect.hidden = false;
  refreshPresetDropdown();
}

/*
function commitRename() {
  if (!isRenaming) return;
  isRenaming = false;
  const rawName = presetRenameInput.value.trim();
  presetRenameInput.hidden = true;
  presetSelect.hidden = false;

  if (
    !rawName ||
    rawName.toLowerCase() === "default" ||
    rawName.toLowerCase() === "custom"
  ) {
    refreshPresetDropdown();
    return;
  }

  ensurePatternPresets(activeKey);

  if (
    activePreset !== "custom" &&
    activePreset !== "default" &&
    activePreset !== rawName
  ) {
    delete presetsMap[activeKey][activePreset];
  }

  presetsMap[activeKey][rawName] = {
    params: resolveParams(PATTERNS[activeKey].params, state),
    bg: { ...bgState },
    stroke: { ...strokeState },
  };

  savePresetsMap(presetsMap);
  activePreset = rawName;
  refreshPresetDropdown();
  persistSession();
}*/

function commitRename() {
  if (!isRenaming) return;
  isRenaming = false;

  const rawName = presetRenameInput.value.trim();
  presetRenameInput.hidden = true;
  presetSelect.hidden = false;

  if (
    !rawName ||
    rawName.toLowerCase() === "default" ||
    rawName.toLowerCase() === "custom"
  ) {
    refreshPresetDropdown();
    return;
  }

  if (!activePattern) return;
  presetsMap = loadPresetsMap();
  ensurePatternPresets(activeKey, activePattern);

  if (
    activePreset !== "custom" &&
    activePreset !== "default" &&
    activePreset !== rawName
  ) {
    delete presetsMap[activeKey][activePreset];
  }

  presetsMap[activeKey][rawName] = {
    params: resolveParams(activePattern.params, state),
    bg: { ...bgState },
    stroke: { ...strokeState },
  };

  savePresetsMap(presetsMap);
  activePreset = rawName;
  refreshPresetDropdown();
  persistSession();
}


btnRenamePreset.addEventListener("click", (e) => {
  e.stopPropagation();
  if (isRenaming) commitRename();
  else openRenameInput();
});

presetRenameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    commitRename();
  } else if (e.key === "Escape") {
    e.preventDefault();
    cancelRename();
  }
});

// Close/commit rename only when clicking outside the preset row
document.addEventListener("click", (e) => {
  if (isRenaming && !e.target.closest(".preset-row")) {
    commitRename();
  }
});

presetRenameInput.addEventListener("blur", commitRename);

function buildControls(config, initialValues = {}) {
  if (!config) return;
  sliderInstances = {};
  dynamicControls.innerHTML = "";
  state = resolveParams(config.params, initialValues);

  config.params.forEach((p) => {
    const type = p.type || "range";
    const group = document.createElement("div");
    group.className = "control-group";

    if (type === "select") {
      group.innerHTML = `
        <div class="control-header">
          <label>${p.label}</label>
        </div>
        <div class="param-select-mount"></div>
      `;

      createDropdown(group.querySelector(".param-select-mount"), {
        options: p.options || [],
        value: state[p.id],
        onChange: (val) => {
          state[p.id] = val;
          markAsCustom();
          render();
        },
      });
    } else if (type === "checkbox") {
      group.innerHTML = `
        <label class="control-header" style="cursor: pointer; align-items: center;">
          <span>${p.label}</span>
          <input type="checkbox" id="param-${p.id}" ${state[p.id] ? "checked" : ""} />
        </label>
      `;

      group.querySelector("input").addEventListener("change", (e) => {
        state[p.id] = e.target.checked;
        markAsCustom();
        render();
      });
    }
    else {
      group.innerHTML = `
        <div class="control-header">
          <label for="param-${p.id}">${p.label}</label>
          <span class="val" id="val-${p.id}">${state[p.id]}</span>
        </div>
        <div class="param-slider-mount"></div>
      `;

      const valDisplay = group.querySelector(".val");
      const mount = group.querySelector(".param-slider-mount");

      sliderInstances[p.id] = createSmoothSlider(mount, {
        id: `param-${p.id}`,
        min: p.min,
        max: p.max,
        step: p.step,
        value: state[p.id],
        onInput: (newVal) => {
          state[p.id] = newVal;
          valDisplay.textContent = newVal;
          markAsCustom();
          render();
        },
      });
    }

    dynamicControls.appendChild(group);
  });

  // re render the stuff to view updates based on current selected present
  render();
}

function render() {
  const config = activePattern;
  if (!config) return;
  const safeState = resolveParams(config.params, state);

  let svg = config.generate({
    width: 600,
    height: 600,
    ...safeState,
    bgColor: bgState.hex,
    bgAlpha: bgState.alpha,
    strokeColor: strokeState.hex,
    strokeAlpha: strokeState.alpha,
  });

  if (strokeState.alpha < 1) {
    svg = svg.replace(/<g /, `<g opacity="${strokeState.alpha}" `);
  }

  currentSVG = svg;
  container.innerHTML = currentSVG;
  persistSession();
}

filenameInput.addEventListener("input", persistSession);

// Header Reset Button: restores active pattern to its "default" preset (#000000 / #FFFFFF + schema defaults)
document.getElementById("btn-reset").addEventListener("click", () => {
  clearStudioState();
  filenameInput.value = "";
  applyPreset("default");
});

document.getElementById("btn-randomize").addEventListener("click", () => {
  const newSeed = Math.floor(Math.random() * 999) + 1;
  state.seed = newSeed;
  const val = document.getElementById("val-seed");
  if (val) val.textContent = newSeed;
  if (sliderInstances.seed) sliderInstances.seed.setValue(newSeed);
  markAsCustom();
  render();
});


document.getElementById("btn-copy").addEventListener("click", async (e) => {
  await navigator.clipboard.writeText(currentSVG);
  const orig = e.target.textContent;
  e.target.textContent = "Copied!";
  setTimeout(() => (e.target.textContent = orig), 1500);
});
document.getElementById("btn-download").addEventListener("click", () => {
  const rawName = filenameInput.value.trim().replace(/\.svg$/i, "");
  const fallback =
    activePreset !== "default" && activePreset !== "custom"
      ? activePreset
      : `${activeKey}-${state.seed || 1}`;
  const safeName = rawName.replace(/[^a-zA-Z0-9_-]+/g, "-") || fallback;

  const blob = new Blob([currentSVG], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), {
    href: url,
    download: `${safeName}.svg`,
  });
  a.click();
  URL.revokeObjectURL(url);
});

// Initialize UI by dynamically loading only the active pattern
refreshPresetDropdown();
switchPattern(activeKey, {
  presetName: activePreset,
  initialState: hasSavedPattern ? (saved?.state || null) : null,
});
