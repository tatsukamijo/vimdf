import {
  DEFAULT_SETTINGS,
  loadSettings,
  resetSettings,
  saveSettings,
  type OutlineOBehavior,
  type Settings,
  type Theme,
} from "../common/settings";
import {
  isAllowedFileSchemeAccess,
  isMimeHandlerSupported,
  isPdfHandlingEnabled,
  setPdfHandlingEnabled,
} from "../viewer/mime-handler";

const fields = {
  theme: document.getElementById("theme") as HTMLSelectElement,
  scrollStep: document.getElementById("scrollStep") as HTMLInputElement,
  hScrollStep: document.getElementById("hScrollStep") as HTMLInputElement,
  zoomStep: document.getElementById("zoomStep") as HTMLInputElement,
  initialZoomPreset: document.getElementById(
    "initialZoomPreset",
  ) as HTMLSelectElement,
  initialZoomCustom: document.getElementById(
    "initialZoomCustom",
  ) as HTMLInputElement,
  rememberLastPage: document.getElementById(
    "rememberLastPage",
  ) as HTMLInputElement,
  outlineOBehavior: document.getElementById(
    "outlineOBehavior",
  ) as HTMLSelectElement,
  swapTabDirection: document.getElementById(
    "swapTabDirection",
  ) as HTMLInputElement,
  halfPageDownKey: document.getElementById(
    "halfPageDownKey",
  ) as HTMLInputElement,
  halfPageUpKey: document.getElementById(
    "halfPageUpKey",
  ) as HTMLInputElement,
  fullPageDownKey: document.getElementById(
    "fullPageDownKey",
  ) as HTMLInputElement,
  fullPageUpKey: document.getElementById(
    "fullPageUpKey",
  ) as HTMLInputElement,
  accentColor: document.getElementById("accentColor") as HTMLInputElement,
  hintBg: document.getElementById("hintBg") as HTMLInputElement,
  hintFg: document.getElementById("hintFg") as HTMLInputElement,
  hintMatchedFg: document.getElementById("hintMatchedFg") as HTMLInputElement,
  statusBarBg: document.getElementById("statusBarBg") as HTMLInputElement,
  statusBarFg: document.getElementById("statusBarFg") as HTMLInputElement,
  statusBarFontSize: document.getElementById(
    "statusBarFontSize",
  ) as HTMLInputElement,
};

const colorFields: Array<{ el: HTMLInputElement; fallback: string }> = [
  { el: fields.accentColor, fallback: "#ff5a3c" },
  { el: fields.hintBg, fallback: "#323232" },
  { el: fields.hintFg, fallback: "#f5f5f5" },
  { el: fields.hintMatchedFg, fallback: "#f97316" },
  { el: fields.statusBarBg, fallback: "#252525" },
  { el: fields.statusBarFg, fallback: "#c0c0c0" },
];

const keyInputs = [
  fields.halfPageDownKey,
  fields.halfPageUpKey,
  fields.fullPageDownKey,
  fields.fullPageUpKey,
];

function displayKey(raw: string): string {
  if (!raw) return "";
  const parts = raw.split("+");
  const last = parts[parts.length - 1];
  const pretty = last === " " ? "Space" : last;
  return [...parts.slice(0, -1), pretty].join("+");
}

function serializeKey(e: KeyboardEvent): string | null {
  const key = e.key;
  if (key === "Control" || key === "Shift" || key === "Alt" || key === "Meta") {
    return null; // modifier-only press, wait for the actual key
  }
  if (key.length !== 1) return null; // ignore function / arrow keys
  const parts: string[] = [];
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.metaKey) parts.push("Meta");
  parts.push(key);
  return parts.join("+");
}

function setupKeycapInput(el: HTMLInputElement): void {
  el.addEventListener("keydown", (e) => {
    e.preventDefault();
    if (e.key === "Backspace" || e.key === "Delete" || e.key === "Escape") {
      el.dataset.raw = "";
      el.value = "";
      void onFieldChange();
      return;
    }
    const raw = serializeKey(e);
    if (raw === null) return;
    el.dataset.raw = raw;
    el.value = displayKey(raw);
    void onFieldChange();
  });
}

keyInputs.forEach(setupKeycapInput);

const status = document.getElementById("status")!;
const resetBtn = document.getElementById("reset") as HTMLButtonElement;

let statusTimer: number | undefined;

function flashStatus(msg: string): void {
  status.textContent = msg;
  status.classList.add("saved");
  if (statusTimer !== undefined) window.clearTimeout(statusTimer);
  statusTimer = window.setTimeout(() => {
    status.classList.remove("saved");
    status.textContent = "";
  }, 1200);
}

const ZOOM_PRESETS = new Set([
  "page-width",
  "page-height",
  "page-fit",
  "page-actual",
  "auto",
]);

/**
 * Split the stored `initialZoom` string into UI state: the preset dropdown
 * value ("custom" when numeric) and the percent the custom input should
 * show (empty when on a preset).
 */
function splitInitialZoom(raw: string): {
  preset: string;
  customPercent: string;
} {
  const v = (raw ?? "").trim();
  if (ZOOM_PRESETS.has(v)) return { preset: v, customPercent: "" };
  const n = parseFloat(v);
  if (Number.isFinite(n) && n > 0) {
    return { preset: "custom", customPercent: String(Math.round(n * 100)) };
  }
  return { preset: "page-fit", customPercent: "" };
}

function applyInitialZoom(raw: string): void {
  const { preset, customPercent } = splitInitialZoom(raw);
  fields.initialZoomPreset.value = preset;
  fields.initialZoomCustom.value = customPercent;
  fields.initialZoomCustom.hidden = preset !== "custom";
}

function apply(settings: Settings): void {
  fields.theme.value = settings.theme;
  fields.scrollStep.value = String(settings.scrollStep);
  fields.hScrollStep.value = String(settings.hScrollStep);
  fields.zoomStep.value = String(settings.zoomStep);
  applyInitialZoom(settings.initialZoom);
  fields.rememberLastPage.checked = settings.rememberLastPage;
  fields.outlineOBehavior.value = settings.outlineOBehavior;
  fields.swapTabDirection.checked = settings.swapTabDirection;
  applyKey(fields.halfPageDownKey, settings.halfPageDownKey);
  applyKey(fields.halfPageUpKey, settings.halfPageUpKey);
  applyKey(fields.fullPageDownKey, settings.fullPageDownKey);
  applyKey(fields.fullPageUpKey, settings.fullPageUpKey);
  applyColor(fields.accentColor, settings.accentColor, "#ff5a3c");
  applyColor(fields.hintBg, settings.hintBg, "#323232");
  applyColor(fields.hintFg, settings.hintFg, "#f5f5f5");
  applyColor(fields.hintMatchedFg, settings.hintMatchedFg, "#f97316");
  applyColor(fields.statusBarBg, settings.statusBarBg, "#252525");
  applyColor(fields.statusBarFg, settings.statusBarFg, "#c0c0c0");
  fields.statusBarFontSize.value = String(settings.statusBarFontSize);
}

function applyKey(el: HTMLInputElement, raw: string): void {
  el.dataset.raw = raw;
  el.value = displayKey(raw);
}

function applyColor(el: HTMLInputElement, raw: string, fallback: string): void {
  el.dataset.raw = raw;
  el.value = raw || fallback;
  el.classList.toggle("is-default", !raw);
  const hex = document.querySelector<HTMLInputElement>(
    `input.hex[data-target="${el.id}"]`,
  );
  if (hex) {
    hex.value = raw;
    hex.classList.remove("invalid");
  }
}

function normalizeHex(s: string): string | null {
  const t = s.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{6}$/.test(t)) return `#${t}`;
  if (/^[0-9a-f]{3}$/.test(t)) {
    return `#${t[0]}${t[0]}${t[1]}${t[1]}${t[2]}${t[2]}`;
  }
  return null;
}

function readInitialZoom(): string {
  const preset = fields.initialZoomPreset.value;
  if (preset !== "custom") return preset;
  const percent = clamp(
    parseFloat(fields.initialZoomCustom.value),
    25,
    400,
    100,
  );
  return (percent / 100).toString();
}

function readForm(): Partial<Settings> {
  return {
    theme: fields.theme.value as Theme,
    scrollStep: clamp(parseInt(fields.scrollStep.value, 10), 10, 500, 100),
    hScrollStep: clamp(parseInt(fields.hScrollStep.value, 10), 10, 500, 80),
    zoomStep: clamp(parseFloat(fields.zoomStep.value), 1.01, 2, 1.1),
    initialZoom: readInitialZoom(),
    rememberLastPage: fields.rememberLastPage.checked,
    outlineOBehavior: fields.outlineOBehavior.value as OutlineOBehavior,
    swapTabDirection: fields.swapTabDirection.checked,
    halfPageDownKey: fields.halfPageDownKey.dataset.raw ?? "",
    halfPageUpKey: fields.halfPageUpKey.dataset.raw ?? "",
    fullPageDownKey: fields.fullPageDownKey.dataset.raw ?? "",
    fullPageUpKey: fields.fullPageUpKey.dataset.raw ?? "",
    accentColor: fields.accentColor.dataset.raw ?? "",
    hintBg: fields.hintBg.dataset.raw ?? "",
    hintFg: fields.hintFg.dataset.raw ?? "",
    hintMatchedFg: fields.hintMatchedFg.dataset.raw ?? "",
    statusBarBg: fields.statusBarBg.dataset.raw ?? "",
    statusBarFg: fields.statusBarFg.dataset.raw ?? "",
    statusBarFontSize: clamp(
      parseInt(fields.statusBarFontSize.value, 10),
      9,
      24,
      12,
    ),
  };
}

function clamp(n: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

async function onFieldChange(): Promise<void> {
  await saveSettings(readForm());
  flashStatus("Saved");
}

for (const el of Object.values(fields)) {
  // keycap inputs commit on their own keydown handler; skip "change" for them.
  if (el.classList.contains("keycap")) continue;
  el.addEventListener("change", () => {
    if (el.type === "color") {
      el.dataset.raw = el.value;
      el.classList.remove("is-default");
    }
    void onFieldChange();
  });
}

// Reveal / hide the custom-percent input based on the preset selection.
// Fired in addition to the generic "change" listener above.
fields.initialZoomPreset.addEventListener("change", () => {
  fields.initialZoomCustom.hidden =
    fields.initialZoomPreset.value !== "custom";
  if (!fields.initialZoomCustom.hidden && !fields.initialZoomCustom.value) {
    fields.initialZoomCustom.value = "100";
    void onFieldChange();
  }
});

document.querySelectorAll<HTMLInputElement>("input.hex").forEach((hex) => {
  const targetId = hex.dataset.target;
  if (!targetId) return;
  const entry = colorFields.find((c) => c.el.id === targetId);
  if (!entry) return;
  const commit = (): void => {
    const raw = hex.value.trim();
    if (raw === "") {
      applyColor(entry.el, "", entry.fallback);
      void onFieldChange();
      return;
    }
    const normalized = normalizeHex(raw);
    if (normalized === null) {
      hex.classList.add("invalid");
      return;
    }
    hex.classList.remove("invalid");
    applyColor(entry.el, normalized, entry.fallback);
    void onFieldChange();
  };
  hex.addEventListener("change", commit);
  hex.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commit();
    }
  });
});

document.querySelectorAll<HTMLButtonElement>("button.clear").forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetId = btn.dataset.target;
    if (!targetId) return;
    const entry = colorFields.find((c) => c.el.id === targetId);
    if (!entry) return;
    applyColor(entry.el, "", entry.fallback);
    void onFieldChange();
  });
});

resetBtn.addEventListener("click", async () => {
  await resetSettings();
  apply(DEFAULT_SETTINGS);
  flashStatus("Reset to defaults");
});

void loadSettings().then(apply);

// --- Local files -----------------------------------------------------------
//
// Two independent things decide whether a local PDF opens in VimDF, and the
// difference is invisible from inside the extension unless we spell it out:
//
//   - Chrome 151+ registers VimDF as the `application/pdf` handler (the
//     `mime_types_handler` manifest key). Local files just work, and the
//     "Allow access to file URLs" checkbox is irrelevant.
//   - Before that, the only route is the declarativeNetRequest redirect, and
//     Chromium refuses to evaluate *any* rule against a `file://` request
//     unless that checkbox is ticked. It's off by default for every Web Store
//     install and on by default for unpacked ones — which is exactly why this
//     works in a dev build and not in the shipped extension.
//
// The checkbox can only be set by the user, on VimDF's own extensions page,
// so the most this page can do is report the state and offer a way there.

const fileAccessStatus = document.getElementById("fileAccessStatus")!;
const fileAccessDetail = document.getElementById("fileAccessDetail")!;
const openExtensionsPageBtn = document.getElementById(
  "openExtensionsPage",
) as HTMLButtonElement;
const pdfHandlerSection = document.getElementById("pdfHandlerSection")!;
const pdfHandlerEnabled = document.getElementById(
  "pdfHandlerEnabled",
) as HTMLInputElement;

openExtensionsPageBtn.addEventListener("click", () => {
  void chrome.tabs.create({
    url: `chrome://extensions/?id=${chrome.runtime.id}`,
  });
});

pdfHandlerEnabled.addEventListener("change", () => {
  const enabled = pdfHandlerEnabled.checked;
  void setPdfHandlingEnabled(enabled)
    // The service worker's redirect rules follow this switch and Chrome has
    // no event for it, so tell the worker — and keep a copy it can read in
    // case the handler API isn't exposed to it.
    .then(() => chrome.storage.local.set({ vimdf_pdf_handler_enabled: enabled }))
    .then(() => chrome.runtime.sendMessage({ type: "vimdf.handlerChanged" }))
    .then(
      (ok) => ok === true,
      () => false,
    )
    .then((ok) =>
      flashStatus(
        !ok
          ? "Couldn't apply — reload VimDF and try again"
          : enabled
            ? "VimDF handles PDFs"
            : "Handing PDFs to Chrome",
      ),
    );
});

async function refreshLocalFileStatus(): Promise<void> {
  const viaMimeHandler = isMimeHandlerSupported();
  const granted = await isAllowedFileSchemeAccess();

  if (viaMimeHandler) {
    pdfHandlerSection.hidden = false;
    pdfHandlerEnabled.checked = await isPdfHandlingEnabled();
    fileAccessStatus.innerHTML =
      "<b>Local PDFs work.</b> Chrome hands them straight to VimDF, " +
      "so nothing needs enabling.";
    fileAccessDetail.textContent = granted
      ? "“Allow access to file URLs” is also on, which VimDF no longer needs."
      : "";
    openExtensionsPageBtn.hidden = true;
    return;
  }

  if (granted) {
    fileAccessStatus.innerHTML =
      "<b>Local PDFs work.</b> “Allow access to file URLs” is enabled.";
    fileAccessDetail.textContent = "";
    openExtensionsPageBtn.hidden = true;
    return;
  }

  fileAccessStatus.innerHTML =
    "<b>Local PDFs won’t open.</b> This build of Chrome needs " +
    "<b>Allow access to file URLs</b>, which is off by default.";
  fileAccessDetail.innerHTML =
    "Turn it on below, then reopen the PDF. Chrome reloads VimDF when you " +
    "flip it, so any open VimDF tabs will close. You can also drop a PDF " +
    "onto the viewer, or pick one from the prompt it shows — that needs no " +
    "permission at all.";
  openExtensionsPageBtn.hidden = false;
}

void refreshLocalFileStatus();
