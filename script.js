const hours = document.getElementById("hours");
const minutes = document.getElementById("minutes");
const seconds = document.getElementById("seconds");
const fullscreenButton = document.getElementById("fullscreen");
const settingsToggle = document.getElementById("settings-toggle");
const settingsPanel = document.getElementById("settings-panel");
const closeSettings = document.getElementById("close-settings");
const fontFamily = document.getElementById("font-family");
const fontWeight = document.getElementById("font-weight");
const fontSize = document.getElementById("font-size");
const fontSizeOutput = document.getElementById("font-size-output");
const fontColor = document.getElementById("font-color");
const fontColorText = document.getElementById("font-color-text");
const backgroundImage = document.getElementById("background-image");
const removeBackground = document.getElementById("remove-background");
const resetSettings = document.getElementById("reset-settings");
let screenWakeLock = null;

const defaults = {
  fontFamily: "Helvetica Neue, Arial, sans-serif",
  fontWeight: "300",
  fontSize: "132",
  fontColor: "#f7f7f4",
  backgroundImage: "",
};

const storageKey = "precision-clock-settings";
let settings = { ...defaults };

try {
  settings = { ...defaults, ...JSON.parse(localStorage.getItem(storageKey) || "{}") };
} catch {
  settings = { ...defaults };
}

const pad = (value, length) => String(value).padStart(length, "0");

function saveSettings() {
  localStorage.setItem(storageKey, JSON.stringify(settings));
}

function applySettings() {
  document.documentElement.style.setProperty("--clock-font", settings.fontFamily);
  document.documentElement.style.setProperty("--clock-weight", settings.fontWeight);
  document.documentElement.style.setProperty("--clock-size", `${settings.fontSize}px`);
  document.documentElement.style.setProperty("--clock-color", settings.fontColor);
  document.body.style.backgroundImage = settings.backgroundImage
    ? `url("${settings.backgroundImage}")`
    : "none";

  fontFamily.value = settings.fontFamily;
  fontWeight.value = settings.fontWeight;
  fontSize.value = settings.fontSize;
  fontSizeOutput.textContent = `${settings.fontSize} px`;
  fontColor.value = settings.fontColor;
  fontColorText.value = settings.fontColor;
}

function setFontColor(value) {
  if (!/^#[0-9a-f]{6}$/i.test(value)) return;
  settings.fontColor = value.toLowerCase();
  fontColor.value = settings.fontColor;
  fontColorText.value = settings.fontColor;
  applySettings();
  saveSettings();
}

function openSettings(open) {
  settingsPanel.classList.toggle("open", open);
  settingsPanel.setAttribute("aria-hidden", String(!open));
  settingsToggle.setAttribute("aria-expanded", String(open));
  settingsToggle.setAttribute("aria-label", open ? "Close clock settings" : "Open clock settings");
}

settingsToggle.addEventListener("click", () => {
  openSettings(!settingsPanel.classList.contains("open"));
});

closeSettings.addEventListener("click", () => openSettings(false));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") openSettings(false);
});

fontFamily.addEventListener("change", () => {
  settings.fontFamily = fontFamily.value;
  applySettings();
  saveSettings();
});

fontWeight.addEventListener("change", () => {
  settings.fontWeight = fontWeight.value;
  applySettings();
  saveSettings();
});

fontSize.addEventListener("input", () => {
  settings.fontSize = fontSize.value;
  applySettings();
  saveSettings();
});

fontColor.addEventListener("input", () => setFontColor(fontColor.value));
fontColorText.addEventListener("change", () => setFontColor(fontColorText.value));

backgroundImage.addEventListener("change", () => {
  const file = backgroundImage.files?.[0];
  if (!file) return;
  if (file.size > 8 * 1024 * 1024) {
    window.alert("Please choose an image smaller than 8 MB.");
    backgroundImage.value = "";
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    settings.backgroundImage = String(reader.result);
    applySettings();
    saveSettings();
  };
  reader.readAsDataURL(file);
});

removeBackground.addEventListener("click", () => {
  settings.backgroundImage = "";
  backgroundImage.value = "";
  applySettings();
  saveSettings();
});

resetSettings.addEventListener("click", () => {
  settings = { ...defaults };
  backgroundImage.value = "";
  applySettings();
  saveSettings();
});

applySettings();

function updateClock() {
  const now = new Date();

  hours.textContent = pad(now.getHours(), 2);
  minutes.textContent = pad(now.getMinutes(), 2);
  seconds.textContent = pad(now.getSeconds(), 2);

  requestAnimationFrame(updateClock);
}

fullscreenButton.addEventListener("click", async () => {
  try {
    if (!document.fullscreenElement) {
      if (!document.documentElement.requestFullscreen) {
        window.alert("Fullscreen is not supported by this browser.");
        return;
      }
      await document.documentElement.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch (error) {
    console.error("Could not change fullscreen mode:", error);
    window.alert("Fullscreen could not be started. Check your browser permissions and try again.");
  }
});

document.addEventListener("fullscreenchange", () => {
  const isFullscreen = Boolean(document.fullscreenElement);
  fullscreenButton.setAttribute(
    "aria-label",
    isFullscreen ? "Exit fullscreen" : "Enter fullscreen",
  );
});

async function requestScreenWakeLock() {
  if (!("wakeLock" in navigator) || document.visibilityState !== "visible") return;

  try {
    screenWakeLock = await navigator.wakeLock.request("screen");
    screenWakeLock.addEventListener("release", () => {
      screenWakeLock = null;
    });
  } catch (error) {
    console.warn("Could not keep the screen awake:", error);
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && !screenWakeLock) {
    requestScreenWakeLock();
  }
});

requestScreenWakeLock();
updateClock();
