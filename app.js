const DEFAULT_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
const params = new URLSearchParams(location.hash.replace(/^#\??/, ""));
const isDecember = new Date().getMonth() === 11;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const performanceMode = readParam("performance").toLowerCase();
const lightweightRendering = performanceMode === "light"
  || (performanceMode !== "quality" && /RoomOS|QtWebEngine/i.test(navigator.userAgent));
const winterEnabled = isDecember && readWinterParam(params) !== "false";
const snowEnabled = winterEnabled;
const snowPool = lightweightRendering
  ? { background: 120, foreground: 8 }
  : { background: 220, foreground: 16 };
const settingsGear = document.querySelector("#settings-gear");
const settingsPanel = document.querySelector("#settings-panel");
const settingsForm = document.querySelector("#settings-form");
const settingsOpenAtLoad = sessionStorage.getItem("simple-clock-settings-open") === "true";

function setSettingsOpen(open) {
  settingsPanel.classList.toggle("is-open", open);
  settingsPanel.setAttribute("aria-hidden", String(!open));
  settingsGear.setAttribute("aria-expanded", String(open));
  settingsGear.setAttribute("aria-label", open ? "Close settings" : "Open settings");
  document.querySelector("#stage").classList.toggle("is-reveal-listening", settingsGear.hidden && !open);
  sessionStorage.setItem("simple-clock-settings-open", String(open));
}

function hashValue(...names) {
  for (const name of names) {
    const value = params.get(name);
    if (value !== null) return value;
  }
  return "";
}

function readSettingsClocks() {
  const values = [];
  for (let number = 1; number <= 6; number += 1) {
    const timezoneNames = number === 1 ? ["tz", "timezone", "timeZone"] : [`tz${number}`];
    const timezone = hashValue(...timezoneNames);
    const title = hashValue(number === 1 ? "title" : `title${number}`);
    const message = hashValue(number === 1 ? "message" : `message${number}`);
    if (number === 1 || timezoneNames.some((name) => params.has(name)) || timezone) values.push({ number, timezone, title, message });
  }
  return values;
}

function pickerColor(value, fallback) {
  if (/^#[\da-f]{6}$/i.test(value)) return value;
  if (/^#[\da-f]{3}$/i.test(value)) return `#${value.slice(1).split("").map((digit) => `${digit}${digit}`).join("")}`;
  if (!value) return fallback;
  const probe = document.createElement("span");
  probe.style.color = value;
  if (!probe.style.color) return fallback;
  document.body.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  const channels = color.match(/[\d.]+/g)?.slice(0, 3).map(Number);
  if (!channels || channels.length !== 3) return fallback;
  return `#${channels.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
}

const colorSwatches = [
  "#000000", "#3a3a3c", "#8e8e93", "#c7c7cc", "#f2f2f7", "#ffffff",
  "#ff3b30", "#ff9500", "#ffcc00", "#34c759", "#00c7be", "#32ade6",
  "#007aff", "#5856d6", "#af52de", "#ff2d55", "#a2845e", "#30b0c7",
];

function makeColorSettingsField(label, name, value) {
  const wrapper = document.createElement("div");
  wrapper.className = "settings-color-field";
  const caption = document.createElement("span");
  caption.className = "settings-color-label";
  caption.textContent = label;
  const controls = document.createElement("div");
  controls.className = "settings-color-controls";
  const swatches = document.createElement("div");
  swatches.className = "settings-color-swatches";
  swatches.setAttribute("role", "group");
  swatches.setAttribute("aria-label", `${label} color presets`);
  const input = document.createElement("input");
  input.type = "color";
  input.name = name;
  input.dataset.hashName = name;
  input.value = value;

  colorSwatches.forEach((color) => {
    const swatch = document.createElement("button");
    swatch.type = "button";
    swatch.className = "settings-color-swatch";
    swatch.style.setProperty("--swatch-color", color);
    swatch.setAttribute("aria-label", `${label} ${color}`);
    swatch.setAttribute("aria-pressed", String(color.toLowerCase() === value.toLowerCase()));
    swatch.title = color;
    swatch.addEventListener("click", () => {
      input.value = color;
      swatches.querySelectorAll(".settings-color-swatch").forEach((item) => {
        item.setAttribute("aria-pressed", String(item === swatch));
      });
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    swatches.append(swatch);
  });

  const custom = document.createElement("label");
  custom.className = "settings-color-custom";
  custom.append(input, document.createTextNode("Custom"));
  controls.append(swatches, custom);
  wrapper.append(caption, controls);
  return wrapper;
}

function makeSettingsField(label, name, value, options = {}) {
  const wrapper = document.createElement("label");
  wrapper.className = `settings-field${options.wide ? " settings-field-wide" : ""}`;
  const caption = document.createElement("span");
  caption.textContent = label;
  const input = options.select ? document.createElement("select") : document.createElement("input");
  input.name = name;
  input.dataset.hashName = name;
  if (options.select) {
    options.select.forEach(([optionValue, optionLabel]) => {
      const option = document.createElement("option");
      option.value = optionValue;
      option.textContent = optionLabel;
      input.append(option);
    });
    input.value = value;
  } else {
    input.type = options.type || "text";
    input.value = value;
    input.placeholder = options.placeholder || "";
    if (options.maxLength) input.maxLength = options.maxLength;
    if (options.datalistId) input.setAttribute("list", options.datalistId);
  }
  wrapper.append(caption, input);
  if (options.datalistId) {
    let datalist = document.getElementById(options.datalistId);
    if (!datalist) {
      datalist = document.createElement("datalist");
      datalist.id = options.datalistId;
      const timezones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : ["UTC", "Europe/London", "Europe/Oslo", "America/Los_Angeles", "America/New_York", "Asia/Tokyo", "Australia/Sydney"];
      ["UTC", ...timezones].forEach((timezone) => {
        const option = document.createElement("option");
        option.value = timezone;
        datalist.append(option);
      });
      document.body.append(datalist);
    }
  }
  return wrapper;
}

function renderSettings() {
  const clockList = document.createElement("section");
  clockList.className = "settings-section clock-settings";
  const clockHeader = document.createElement("div");
  clockHeader.className = "settings-section-heading";
  clockHeader.innerHTML = "<span>TIME ZONES</span>";
  clockList.append(clockHeader);
  const clocks = readSettingsClocks();
  clocks.forEach((clock) => {
    const card = document.createElement("div");
    card.className = "settings-clock";
    const heading = document.createElement("div");
    heading.className = "settings-clock-heading";
    const title = document.createElement("div");
    title.className = "settings-clock-title";
    title.textContent = `Clock ${clock.number}`;
    const remove = document.createElement("button");
    remove.className = "remove-clock";
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Remove clock ${clock.number}`);
    remove.addEventListener("click", () => {
      const suffix = clock.number === 1 ? "" : String(clock.number);
      const names = clock.number === 1
        ? ["tz", "timezone", "timeZone", "title", "message"]
        : [`tz${suffix}`, `title${suffix}`, `message${suffix}`];
      names.forEach((name) => params.delete(name));
      sessionStorage.setItem("simple-clock-settings-open", "true");
      location.hash = params.toString();
    });
    heading.append(title, remove);
    card.append(heading);
    const fields = document.createElement("div");
    fields.className = "settings-fields";
    fields.append(
      makeSettingsField("Time zone", clock.number === 1 ? "tz" : `tz${clock.number}`, clock.timezone, { wide: true, placeholder: clock.number === 1 ? DEFAULT_TZ : "Search time zones", datalistId: "timezone-options" }),
      makeSettingsField("Title", clock.number === 1 ? "title" : `title${clock.number}`, clock.title, { placeholder: "Optional" }),
      makeSettingsField("Message", clock.number === 1 ? "message" : `message${clock.number}`, clock.message, { placeholder: "Optional" }),
    );
    card.append(fields);
    clockList.append(card);
  });
  const addClock = document.createElement("button");
  addClock.className = "add-clock";
  addClock.type = "button";
  addClock.disabled = clocks.length >= 6;
  addClock.innerHTML = "<span aria-hidden=\"true\"><svg viewBox=\"0 0 16 16\"><path d=\"M8 2.5v11M2.5 8h11\"/></svg></span> Add time zone";
  addClock.addEventListener("click", () => {
    const next = Array.from({ length: 5 }, (_, index) => index + 2).find((number) => !params.has(`tz${number}`));
    if (!next) return;
    params.set(`tz${next}`, "");
    sessionStorage.setItem("simple-clock-settings-open", "true");
    location.hash = params.toString();
  });
  clockList.append(addClock);
  settingsForm.append(clockList);

  const appearance = document.createElement("section");
  appearance.className = "settings-section";
  appearance.innerHTML = "<div class=\"settings-section-heading\"><span>APPEARANCE</span></div>";
  const appearanceFields = document.createElement("div");
  appearanceFields.className = "settings-fields";
  appearanceFields.append(
    makeSettingsField("Theme", "theme", hashValue("theme"), { wide: true, select: [["", "Custom colors"], ...Object.keys(themePalettes).map((theme) => [theme, theme])] }),
  );
  const customColors = document.createElement("div");
  customColors.className = "settings-fields custom-colors-controls";
  customColors.hidden = Boolean(hashValue("theme").trim());
  customColors.append(
    makeColorSettingsField("Background", "bg", pickerColor(hashValue("bg", "background", "backgroundColor"), "#000000")),
    makeColorSettingsField("Text color", "text", pickerColor(hashValue("text", "fg", "textColor"), "#ffffff")),
  );
  appearance.append(appearanceFields);
  appearance.append(customColors);
  settingsForm.append(appearance);

  const behavior = document.createElement("section");
  behavior.className = "settings-section";
  behavior.innerHTML = "<div class=\"settings-section-heading\"><span>BEHAVIOR</span></div>";
  const behaviorFields = document.createElement("div");
  behaviorFields.className = "settings-fields";
  behaviorFields.append(
    makeSettingsField("Winter effects", "winter", hashValue("winter").toLowerCase() === "false" ? "false" : "", { select: [["", "Automatic"], ["false", "Off"]] }),
    makeSettingsField("Performance", "performance", hashValue("performance"), { select: [["", "Automatic"], ["light", "Light"], ["quality", "Quality"]] }),
  );
  const hideRow = document.createElement("label");
  hideRow.className = "settings-toggle";
  const hideCopy = document.createElement("span");
  hideCopy.innerHTML = "<strong>Hide settings gear</strong><small>Reopen with five quick clicks anywhere</small>";
  const hideInput = document.createElement("input");
  hideInput.type = "checkbox";
  hideInput.name = "hideSettings";
  hideInput.dataset.hashName = "hideSettings";
  hideInput.checked = ["true", "1", "yes"].includes(hashValue("hideSettings").toLowerCase());
  hideRow.append(hideCopy, hideInput);
  behavior.append(behaviorFields, hideRow);
  settingsForm.append(behavior);
}

function applySettingsToHash() {
  const nextParams = new URLSearchParams();
  for (const field of settingsForm.querySelectorAll("[data-hash-name]")) {
    const name = field.dataset.hashName;
    const value = field.type === "checkbox" ? (field.checked ? "true" : "") : field.value.trim();
    if (value || name === "tz" || /^tz[2-6]$/.test(name)) nextParams.set(name, value);
  }
  sessionStorage.setItem("simple-clock-settings-open", "true");
  const nextHash = nextParams.toString();
  if (location.hash.replace(/^#\??/, "") !== nextHash) location.hash = nextHash;
}

let hiddenGearClicks = 0;
let hiddenGearClickTimer = 0;
document.addEventListener("click", (event) => {
  if (settingsPanel.classList.contains("is-open")) {
    if (!event.target.closest(".settings-panel") && !settingsGear.contains(event.target)) setSettingsOpen(false);
    return;
  }
  if (!settingsGear.hidden || event.target.closest(".settings-panel")) return;
  hiddenGearClicks += 1;
  window.clearTimeout(hiddenGearClickTimer);
  hiddenGearClickTimer = window.setTimeout(() => {
    if (hiddenGearClicks >= 5) setSettingsOpen(true);
    hiddenGearClicks = 0;
  }, 250);
});

window.addEventListener("hashchange", () => location.reload());

function readWinterParam(searchParams) {
  return (searchParams.get("winter") || "").trim().toLowerCase();
}

function readParam(...names) {
  for (const name of names) {
    const value = params.get(name);
    if (value !== null && value.trim() !== "") return value.trim();
  }
  return "";
}

function normalizeTimezone(value) {
  const timezone = value.replace(/\s+/g, "_").replace(/^\/+|\/+$/g, "");
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone }).format();
    return timezone;
  } catch {
    return DEFAULT_TZ;
  }
}

function validColor(value, fallback) {
  if (!value) return fallback;
  const probe = document.createElement("span");
  probe.style.color = "";
  probe.style.color = value;
  return probe.style.color ? value : fallback;
}

const themePalettes = {
  EveningFjord: {
    text: "#fff7f8", secondary: "#d8dce8", start: "#293454", end: "#121a31",
    glow: "rgb(228 137 145 / 22%)", surfaceStart: "rgb(77 89 126 / 54%)", surfaceEnd: "rgb(21 31 57 / 44%)",
    outline: "rgb(230 139 147 / 76%)", highlight: "rgb(255 255 255 / 22%)", shadow: "rgb(4 10 25 / 24%)",
  },
  ChiliPlum: {
    text: "#fff5f1", secondary: "#edc8c0", start: "#4f2c38", end: "#271820",
    glow: "rgb(232 112 79 / 24%)", surfaceStart: "rgb(112 65 76 / 52%)", surfaceEnd: "rgb(48 25 34 / 42%)",
    outline: "rgb(232 116 84 / 78%)", highlight: "rgb(255 220 208 / 20%)", shadow: "rgb(22 7 12 / 25%)",
  },
  CarbonBlack: {
    text: "#f7f8f9", secondary: "#c7cacf", start: "#242628", end: "#0b0c0d",
    glow: "rgb(151 155 160 / 17%)", surfaceStart: "rgb(93 97 101 / 45%)", surfaceEnd: "rgb(24 26 28 / 42%)",
    outline: "rgb(144 149 154 / 72%)", highlight: "rgb(255 255 255 / 18%)", shadow: "rgb(0 0 0 / 30%)",
  },
  ArcticNight: {
    text: "#f3fbff", secondary: "#c4e5ef", start: "#214767", end: "#0b2038",
    glow: "rgb(132 216 239 / 24%)", surfaceStart: "rgb(70 128 157 / 50%)", surfaceEnd: "rgb(12 44 72 / 43%)",
    outline: "rgb(132 216 239 / 78%)", highlight: "rgb(212 247 255 / 23%)", shadow: "rgb(4 20 38 / 26%)",
  },
  CrystalMist: {
    text: "#f3fbfb", secondary: "#c3dddd", start: "#365f63", end: "#183a40",
    glow: "rgb(142 203 203 / 22%)", surfaceStart: "rgb(100 151 154 / 49%)", surfaceEnd: "rgb(27 68 74 / 42%)",
    outline: "rgb(142 203 203 / 76%)", highlight: "rgb(220 255 255 / 20%)", shadow: "rgb(7 28 31 / 25%)",
  },
  FoggyMoor: {
    text: "#f7faf6", secondary: "#d0dbce", start: "#536760", end: "#2d423d",
    glow: "rgb(183 199 178 / 20%)", surfaceStart: "rgb(126 149 140 / 49%)", surfaceEnd: "rgb(47 75 68 / 42%)",
    outline: "rgb(183 199 178 / 75%)", highlight: "rgb(239 255 235 / 19%)", shadow: "rgb(12 32 27 / 24%)",
  },
  MeadowStone: {
    text: "#fff9e9", secondary: "#e6d9b0", start: "#5b5a52", end: "#333430",
    glow: "rgb(230 196 92 / 22%)", surfaceStart: "rgb(126 123 105 / 49%)", surfaceEnd: "rgb(55 57 51 / 42%)",
    outline: "rgb(230 196 92 / 78%)", highlight: "rgb(255 239 191 / 21%)", shadow: "rgb(22 22 18 / 25%)",
  },
  PoppyBreeze: {
    text: "#f7feff", secondary: "#c7f3f7", start: "#168fa6", end: "#075267",
    glow: "rgb(236 128 105 / 24%)", surfaceStart: "rgb(19 93 113 / 56%)", surfaceEnd: "rgb(4 48 63 / 48%)",
    outline: "rgb(236 128 105 / 82%)", highlight: "rgb(211 252 255 / 24%)", shadow: "rgb(1 38 49 / 28%)",
  },
  SmokedRose: {
    text: "#fff6f1", secondary: "#e8c6b8", start: "#66362d", end: "#351d1b",
    glow: "rgb(207 135 108 / 23%)", surfaceStart: "rgb(129 73 61 / 51%)", surfaceEnd: "rgb(58 31 28 / 43%)",
    outline: "rgb(207 135 108 / 78%)", highlight: "rgb(255 222 207 / 20%)", shadow: "rgb(30 9 7 / 26%)",
  },
  FirstLight: {
    text: "#202327", secondary: "#51575e", start: "#d5d9de", end: "#b7bdc4",
    glow: "rgb(255 255 255 / 34%)", surfaceStart: "rgb(255 255 255 / 48%)", surfaceEnd: "rgb(235 239 243 / 32%)",
    outline: "rgb(132 141 151 / 74%)", highlight: "rgb(255 255 255 / 75%)", shadow: "rgb(55 63 72 / 18%)",
  },
  SandShoal: {
    text: "#332820", secondary: "#655344", start: "#d4c0ab", end: "#b49a82",
    glow: "rgb(255 239 219 / 32%)", surfaceStart: "rgb(255 248 239 / 48%)", surfaceEnd: "rgb(222 203 184 / 32%)",
    outline: "rgb(130 102 79 / 74%)", highlight: "rgb(255 255 255 / 65%)", shadow: "rgb(84 61 44 / 18%)",
  },
  PebbleShoal: {
    text: "#292724", secondary: "#5e5952", start: "#cbc7c0", end: "#a9a399",
    glow: "rgb(255 255 255 / 29%)", surfaceStart: "rgb(252 250 247 / 46%)", surfaceEnd: "rgb(215 210 203 / 31%)",
    outline: "rgb(92 85 76 / 72%)", highlight: "rgb(255 255 255 / 66%)", shadow: "rgb(64 59 53 / 17%)",
  },
};
themePalettes.Auto = themePalettes.EveningFjord;
themePalettes.Night = themePalettes.CarbonBlack;
themePalettes.Light = themePalettes.FirstLight;

renderSettings();
settingsGear.hidden = ["true", "1", "yes"].includes(hashValue("hideSettings").toLowerCase());
setSettingsOpen(settingsOpenAtLoad);
settingsGear.addEventListener("click", () => setSettingsOpen(!settingsPanel.classList.contains("is-open")));
document.querySelector("#settings-close").addEventListener("click", () => setSettingsOpen(false));
settingsForm.addEventListener("change", applySettingsToHash);
settingsForm.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.target.matches("input")) {
    event.preventDefault();
    event.target.blur();
  }
});
document.querySelector("#copy-link").addEventListener("click", async () => {
  const status = document.querySelector("#copy-status");
  try {
    await navigator.clipboard.writeText(location.href);
    status.textContent = "Copied";
  } catch {
    status.textContent = "Copy unavailable";
  }
  window.setTimeout(() => { status.textContent = ""; }, 1800);
});
document.querySelector("#reset-settings").addEventListener("click", () => {
  sessionStorage.setItem("simple-clock-settings-open", "true");
  if (location.hash) location.hash = "";
});

const requestedTheme = readParam("theme");
const activeTheme = requestedTheme
  ? (Object.hasOwn(themePalettes, requestedTheme) ? requestedTheme : "EveningFjord")
  : "";
const selectedTheme = activeTheme ? themePalettes[activeTheme] : null;
const palette = {
  background: selectedTheme?.end || validColor(readParam("bg", "background", "backgroundColor"), "#000000"),
  text: selectedTheme?.text || validColor(readParam("text", "fg", "textColor"), "#ffffff"),
};
const rootStyle = document.documentElement.style;
document.documentElement.dataset.theme = activeTheme;
document.documentElement.classList.toggle("low-power-rendering", lightweightRendering);
rootStyle.setProperty("--bg", palette.background);
rootStyle.setProperty("--text", palette.text);
if (selectedTheme) {
  rootStyle.setProperty("--text-secondary", selectedTheme.secondary);
  rootStyle.setProperty("--accent", selectedTheme.outline);
  rootStyle.setProperty("--app-start", selectedTheme.start);
  rootStyle.setProperty("--theme-glow", selectedTheme.glow);
  rootStyle.setProperty("--glass-start", selectedTheme.surfaceStart);
  rootStyle.setProperty("--glass-end", selectedTheme.surfaceEnd);
  rootStyle.setProperty("--glass-border", selectedTheme.outline);
  rootStyle.setProperty("--glass-highlight", selectedTheme.highlight);
  rootStyle.setProperty("--glass-shadow", selectedTheme.shadow);
  rootStyle.setProperty("--orb-a", selectedTheme.start);
  rootStyle.setProperty("--orb-b", selectedTheme.glow);
  if (["FirstLight", "Light", "SandShoal", "PebbleShoal"].includes(activeTheme)) {
    rootStyle.setProperty("--time-orb-alpha", "86%");
  } else {
    rootStyle.setProperty("--time-orb-alpha", "70%");
  }
}

const clocks = [{
  number: 1,
  timezone: normalizeTimezone(readParam("tz", "timezone", "timeZone") || DEFAULT_TZ),
  title: readParam("title"),
  message: readParam("message"),
}];

const extraClockNames = ["secondary", "tertiary", "quaternary", "quinary", "senary"];
extraClockNames.forEach((name, index) => {
  const number = index + 2;
  const timezone = readParam(
    `tz${number}`,
    `${name}Tz`, `${name}Timezone`, `${name}TimeZone`,
  );
  if (timezone) {
    clocks.push({
      number,
      timezone: normalizeTimezone(timezone),
      title: readParam(`title${number}`, `${name}Title`),
      message: readParam(`message${number}`, `${name}Message`),
    });
  }
});

function cityName(timezone) {
  const segment = timezone.split("/").filter(Boolean).at(-1) || timezone;
  return segment.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatTimezone(timezone) {
  return timezone.replaceAll("_", " ").replaceAll("/", " / ");
}

function getParts(timezone) {
  const date = new Date();
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "numeric", minute: "2-digit", hour12: true,
  }).formatToParts(date);
  const hour = new Intl.DateTimeFormat("en-US", { timeZone: timezone, hour: "numeric", hour12: false }).format(date);
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: timezone, weekday: "long" }).format(date);
  const dateLabel = new Intl.DateTimeFormat("en-US", { timeZone: timezone, month: "long", day: "numeric", year: "numeric" }).format(date);
  return {
    time: time.filter((part) => part.type === "hour" || part.type === "minute").map((part) => part.value).join(":"),
    period: time.find((part) => part.type === "dayPeriod")?.value || "",
    hour: Number(hour),
    date: `${weekday}, ${dateLabel}`,
  };
}

let lightSyncFrame = 0;

function renderClock(clock, index) {
  const parts = getParts(clock.timezone);
  const card = document.createElement("article");
  card.className = "clock-card";
  if (winterEnabled) {
    card.classList.add("has-winter-trim");
    card.innerHTML = '<div class="card-winter-trim" aria-hidden="true"><div class="card-icicles card-icicles-top"></div><div class="card-icicles card-icicles-bottom"></div><div class="holiday-lights"></div></div>';
    addCardWinterDecorations(card, clock.number);
  }
  card.setAttribute("aria-label", `${clock.title || cityName(clock.timezone)} clock`);
  card.insertAdjacentHTML("beforeend", `
    <div class="card-content">
    <div class="card-topline"><span class="weather-line" role="status"><span class="weather-mark" aria-hidden="true">◌</span><span class="weather-copy">Loading weather</span><span class="weather-temperature"></span><span class="weather-condition"></span></span><span class="card-zone"></span></div>
    <h2 class="card-title"></h2>
    <div class="clock-time" aria-live="off"><span class="digits"></span><span class="period"></span></div>
    <div class="date-line"></div>
    <p class="message"></p>
    </div>`);
  card.querySelector(".card-zone").textContent = formatTimezone(clock.timezone);
  card.querySelector(".card-title").textContent = clock.title;
  card.querySelector(".card-title").hidden = !clock.title;
  card.querySelector(".digits").textContent = parts.time;
  card.querySelector(".period").textContent = parts.period;
  card.querySelector(".date-line").textContent = parts.date;
  card.querySelector(".message").textContent = clock.message;
  card.querySelector(".message").hidden = !clock.message;
  return { card, parts };
}

const clockGrid = document.querySelector("#clock-grid");
clockGrid.dataset.count = String(clocks.length);
const cardNodes = clocks.map(renderClock);
cardNodes.forEach(({ card }) => clockGrid.append(card));
document.querySelector('meta[name="theme-color"]').content = palette.background;

function scheduleAdjacentLightSync() {
  if (lightSyncFrame) return;
  lightSyncFrame = window.requestAnimationFrame(() => {
    lightSyncFrame = 0;
    syncAdjacentLightDirections();
  });
}

function syncAdjacentLightDirections() {
  const cards = cardNodes.map(({ card }, index) => ({
    card,
    number: clocks[index].number,
    rect: card.getBoundingClientRect(),
  }));

  cards.forEach(({ card, number, rect }) => {
    ["top", "right", "bottom", "left"].forEach((edge) => {
      const neighbor = cards
        .filter((candidate) => candidate.card !== card)
        .map((candidate) => {
          const other = candidate.rect;
          let gap;
          let overlap;
          if (edge === "right") {
            gap = other.left - rect.right;
            overlap = Math.min(rect.bottom, other.bottom) - Math.max(rect.top, other.top);
          } else if (edge === "left") {
            gap = rect.left - other.right;
            overlap = Math.min(rect.bottom, other.bottom) - Math.max(rect.top, other.top);
          } else if (edge === "bottom") {
            gap = other.top - rect.bottom;
            overlap = Math.min(rect.right, other.right) - Math.max(rect.left, other.left);
          } else {
            gap = rect.top - other.bottom;
            overlap = Math.min(rect.right, other.right) - Math.max(rect.left, other.left);
          }
          return { ...candidate, gap, overlap };
        })
        .filter((candidate) => candidate.gap >= -4 && candidate.gap < 80 && candidate.overlap > 40)
        .sort((first, second) => first.gap - second.gap)[0];

      if (!neighbor) return;
      const facesInward = number > neighbor.number;
      card.querySelectorAll(`.holiday-edge-${edge} .holiday-bulb`).forEach((bulb) => {
        bulb.classList.toggle("faces-inward", facesInward);
      });
    });
  });
}

function addCardWinterDecorations(card, timeZoneNumber) {
  const colors = ["#ff4057", "#31d37c", "#37a7ff", "#ffd84a"];
  const offsetIndex = timeZoneNumber - 1;
  const offsetX = [-15, -9, -3, 3, 9, 15][offsetIndex] ?? 0;
  const offsetY = [9, -15, 3, -9, 15, -3][offsetIndex] ?? 0;
  card.style.setProperty("--light-offset-x", `${offsetX}px`);
  card.style.setProperty("--light-offset-y", `${offsetY}px`);
  addCardIcicles(card);
  const lights = card.querySelector(".holiday-lights");
  const render = () => {
    lights.replaceChildren();
    ["top", "right", "bottom", "left"].forEach((edge) => {
      const horizontal = edge === "top" || edge === "bottom";
      const count = horizontal
        ? Math.max(4, Math.min(12, Math.round(card.clientWidth / 52)))
        : Math.max(3, Math.min(8, Math.round(card.clientHeight / 58)));
      const strand = document.createElement("div");
      strand.className = `holiday-edge holiday-edge-${edge}`;
      for (let bulbIndex = 0; bulbIndex < count; bulbIndex += 1) {
        const bulb = document.createElement("span");
        bulb.className = "holiday-bulb";
        bulb.style.setProperty("--bulb-position", `${((bulbIndex + 0.5) / count) * 100}%`);
        bulb.style.setProperty("--bulb-color", colors[Math.floor(Math.random() * colors.length)]);
        bulb.style.setProperty("--bulb-angle", `${(-14 + Math.random() * 28).toFixed(1)}deg`);
        if (Math.random() < 0.5) bulb.classList.add("faces-inward");
        if (Math.random() < 0.58) {
          const glowDuration = 2.2 + Math.random() * 3.6;
          bulb.classList.add("holiday-bulb-glow");
          bulb.style.setProperty("--glow-duration", `${glowDuration.toFixed(2)}s`);
          bulb.style.setProperty("--glow-delay", `${(-Math.random() * glowDuration).toFixed(2)}s`);
          bulb.style.setProperty("--glow-size", `${(5 + Math.random() * 8).toFixed(1)}px`);
        }
        strand.append(bulb);
      }
      lights.append(strand);
    });
    scheduleAdjacentLightSync();
  };
  render();
  if ("ResizeObserver" in window) {
    let previousSize = `${card.clientWidth}x${card.clientHeight}`;
    const observer = new ResizeObserver(() => {
      const size = `${card.clientWidth}x${card.clientHeight}`;
      if (size === previousSize) return;
      previousSize = size;
      render();
    });
    observer.observe(card);
  }
}

function addCardIcicles(card) {
  const topLayer = card.querySelector(".card-icicles-top");
  const bottomLayer = card.querySelector(".card-icicles-bottom");
  let topCount = 0;
  let bottomCount = 0;
  while (topCount + bottomCount === 0) {
    topCount = Math.floor(Math.random() * 5);
    bottomCount = Math.floor(Math.random() * 5);
  }

  const shapes = ["needle", "tapered", "wide", "scalloped"];
  const makeIcicles = (layer, count) => {
    for (let index = 0; index < count; index += 1) {
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      const wide = shape === "wide" || shape === "scalloped";
      const icicle = document.createElement("span");
      icicle.className = `card-icicle icicle-${shape}`;
      icicle.style.setProperty("--icicle-left", `${(5 + Math.random() * 90).toFixed(1)}%`);
      icicle.style.setProperty("--icicle-width", `${(wide ? 10 + Math.random() * 12 : 4 + Math.random() * 7).toFixed(1)}px`);
      icicle.style.setProperty("--icicle-height", `${(shape === "needle" ? 20 + Math.random() * 18 : 10 + Math.random() * 22).toFixed(1)}px`);
      layer.append(icicle);
    }
  };

  makeIcicles(topLayer, topCount);
  makeIcicles(bottomLayer, bottomCount);
}

const snowFields = [];

function addDecemberSnow() {
  if (!snowEnabled) return;
  snowFields.push(
    { layer: document.querySelector("#snow-layer"), className: "snowflake", count: snowPool.background },
    { layer: document.querySelector("#snow-layer-front"), className: "snowflake foreground-flake", count: snowPool.foreground },
  );
  snowFields.forEach(fillSnowField);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) snowFields.forEach(fillSnowField);
  });
}

function fillSnowField(field) {
  const missing = Math.max(0, field.count - field.layer.childElementCount);
  for (let index = 0; index < missing; index += 1) createSnowflake(field.layer, field.className, true);
}

function createSnowflake(layer, className, stagger = false) {
  const glyphs = ["❄", "❅", "❆"];
  const duration = 13 + Math.random() * 25;
  const sway = () => `${Math.round((Math.random() - 0.5) * 112)}px`;
  const flake = document.createElement("span");
  const foregroundFlake = className.includes("foreground-flake");
  const targetCount = foregroundFlake ? snowPool.foreground : snowPool.background;
  const size = foregroundFlake
    ? 10 + Math.pow(Math.random(), 1.25) * 14
    : 6 + Math.pow(Math.random(), 1.25) * 33;
  flake.className = className;
  flake.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
  flake.style.setProperty("--flake-left", `${Math.random() * 100}%`);
  flake.style.setProperty("--flake-size", `${size.toFixed(1)}px`);
  flake.style.setProperty("--flake-static-top", `${Math.random() * 100}%`);
  flake.style.setProperty("--flake-duration", `${duration}s`);
  // Start the first batch at different points in its fall so snow is visible
  // immediately in compact/modal views. Recycled flakes still enter from above.
  const delay = stagger ? -Math.random() * duration * 0.72 : Math.random() * 0.8;
  flake.style.setProperty("--flake-delay", `${delay.toFixed(2)}s`);
  flake.style.setProperty("--flake-opacity", `${foregroundFlake ? 0.55 + Math.random() * 0.18 : 0.48 + Math.random() * 0.52}`);
  flake.style.setProperty("--flake-blur", `${foregroundFlake ? Math.random() * 0.2 : Math.random() * 0.8}px`);
  flake.style.setProperty("--sway-start", sway());
  flake.style.setProperty("--sway-one", sway());
  flake.style.setProperty("--sway-two", sway());
  flake.style.setProperty("--sway-three", sway());
  flake.style.setProperty("--sway-end", sway());
  if (!reducedMotion) {
    flake.addEventListener("animationend", (event) => {
      if (event.animationName !== "snowfall") return;
      flake.getAnimations?.().forEach((animation) => animation.cancel());
      flake.remove();
      if (!document.hidden && snowEnabled) {
        window.setTimeout(() => {
      if (!document.hidden && snowEnabled && layer.childElementCount < targetCount) {
            createSnowflake(layer, className);
          }
        }, 120 + Math.random() * 480);
      }
    }, { once: true });
  }
  layer.append(flake);
}
addDecemberSnow();

const moodColors = [
  ["#172c53", "#262047"], ["#183957", "#30234c"], ["#1a4857", "#3d2b51"], ["#204c5b", "#413052"],
  ["#24535b", "#48354b"], ["#31565e", "#57423f"], ["#465969", "#624744"], ["#51566e", "#60405b"],
  ["#47506c", "#3c355e"], ["#384766", "#302d59"], ["#283c5b", "#2b2852"], ["#1e3150", "#272247"],
];

function tick() {
  const now = new Date();
  cardNodes.forEach(({ card }, index) => {
    const clock = clocks[index];
    const hour = new Intl.DateTimeFormat("en-US", { timeZone: clock.timezone, hour: "numeric", hour12: false }).format(now);
    const time = new Intl.DateTimeFormat("en-US", { timeZone: clock.timezone, hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(now);
    card.querySelector(".digits").textContent = time.filter((part) => part.type === "hour" || part.type === "minute").map((part) => part.value).join(":");
    card.querySelector(".period").textContent = time.find((part) => part.type === "dayPeriod")?.value || "";
    card.querySelector(".date-line").textContent = new Intl.DateTimeFormat("en-US", { timeZone: clock.timezone, weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(now);
    if (index === 0) {
      const [orbA, orbB] = moodColors[Math.floor((Number(hour) % 24) / 2)];
      document.documentElement.style.setProperty("--time-orb-a", orbA);
      document.documentElement.style.setProperty("--time-orb-b", orbB);
    }
  });
}
tick();
setInterval(tick, 1000);

const weatherCodes = {
  0: ["☼", "Clear"], 1: ["◒", "Mostly clear"], 2: ["◒", "Partly cloudy"], 3: ["☁", "Overcast"],
  45: ["≋", "Foggy"], 48: ["≋", "Icy fog"], 51: ["⌁", "Light drizzle"], 53: ["⌁", "Drizzle"], 55: ["⌁", "Heavy drizzle"],
  56: ["⌁", "Freezing drizzle"], 57: ["⌁", "Freezing drizzle"], 61: ["↘", "Light rain"], 63: ["↘", "Rain"], 65: ["↘", "Heavy rain"],
  66: ["↘", "Freezing rain"], 67: ["↘", "Freezing rain"], 71: ["❄", "Light snow"], 73: ["❄", "Snow"], 75: ["❄", "Heavy snow"], 77: ["❄", "Snow grains"],
  80: ["↘", "Rain showers"], 81: ["↘", "Rain showers"], 82: ["↘", "Heavy showers"], 85: ["❄", "Snow showers"], 86: ["❄", "Snow showers"],
  95: ["ϟ", "Thunderstorm"], 96: ["ϟ", "Thunder & hail"], 99: ["ϟ", "Thunder & hail"],
};

async function loadWeather(clock, card) {
  const weatherLine = card.querySelector(".weather-line");
  const weatherCopy = weatherLine.querySelector(".weather-copy");
  const weatherMark = weatherLine.querySelector(".weather-mark");
  const weatherTemperature = weatherLine.querySelector(".weather-temperature");
  const weatherCondition = weatherLine.querySelector(".weather-condition");
  const timezone = clock.timezone;
  const searchTerm = cityName(timezone);
  if (timezone === "UTC" || timezone === "Etc/UTC") {
    weatherCopy.textContent = "Weather unavailable";
    return;
  }
  try {
    const places = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(searchTerm)}&count=5&language=en&format=json`).then((response) => {
      if (!response.ok) throw new Error("Geocoding unavailable");
      return response.json();
    });
    const place = places.results?.find((result) => result.name.toLowerCase() === searchTerm.toLowerCase()) || places.results?.[0];
    if (!place) throw new Error("No region found");
    const forecast = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,weather_code&temperature_unit=fahrenheit&timezone=auto`).then((response) => {
      if (!response.ok) throw new Error("Forecast unavailable");
      return response.json();
    });
    const [glyph, description] = weatherCodes[forecast.current.weather_code] || ["◌", "Current conditions"];
    const region = place.admin1 && place.admin1 !== place.name ? `, ${place.admin1}` : "";
    const fahrenheit = forecast.current.temperature_2m;
    const celsius = (fahrenheit - 32) * 5 / 9;
    weatherMark.textContent = glyph;
    weatherCopy.textContent = place.name;
    weatherTemperature.textContent = `${Math.round(celsius)}°C · ${Math.round(fahrenheit)}°F`;
    weatherCondition.textContent = description;
    weatherLine.setAttribute("aria-label", `Weather near ${place.name}${region}: ${Math.round(celsius)} degrees Celsius, ${Math.round(fahrenheit)} degrees Fahrenheit, ${description}`);
  } catch {
    weatherMark.textContent = "◌";
    weatherCopy.textContent = `Weather unavailable for ${searchTerm}`;
  }
}
cardNodes.forEach(({ card }, index) => loadWeather(clocks[index], card));
