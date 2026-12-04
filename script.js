const hours = document.getElementById("hours");
const minutes = document.getElementById("minutes");
const seconds = document.getElementById("seconds");
const period = document.getElementById("period");
const clockGroup = document.getElementById("clock-group");
const currentDate = document.getElementById("clock-date");
const timeFormatToggle = document.getElementById("time-format-toggle");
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
const shadowColor = document.getElementById("shadow-color");
const shadowOpacity = document.getElementById("shadow-opacity");
const shadowOpacityOutput = document.getElementById("shadow-opacity-output");
const shadowBlur = document.getElementById("shadow-blur");
const shadowBlurOutput = document.getElementById("shadow-blur-output");
const backgroundImage = document.getElementById("background-image");
const backgroundFrame = document.getElementById("background-frame");
const backgroundImagePreview = document.getElementById("background-image-preview");
const imageAdjustments = document.getElementById("image-adjustments");
const imageStatus = document.getElementById("image-status");
const backgroundOrientation = document.getElementById("background-orientation");
const backgroundFit = document.getElementById("background-fit");
const backgroundZoom = document.getElementById("background-zoom");
const backgroundZoomOutput = document.getElementById("background-zoom-output");
const backgroundPositionX = document.getElementById("background-position-x");
const backgroundPositionXOutput = document.getElementById("background-position-x-output");
const backgroundPositionY = document.getElementById("background-position-y");
const backgroundPositionYOutput = document.getElementById("background-position-y-output");
const moveImageToggle = document.getElementById("move-image-toggle");
const moveImageHint = document.getElementById("move-image-hint");
const moveTimeToggle = document.getElementById("move-time-toggle");
const moveTimeHint = document.getElementById("move-time-hint");
const removeBackground = document.getElementById("remove-background");
const resetSettings = document.getElementById("reset-settings");
let screenWakeLock = null;
let heicConverterPromise = null;
let heicConversionInProgress = false;
let backgroundDrag = null;
let timeDrag = null;

const defaults = {
  fontFamily: "Helvetica Neue, Arial, sans-serif",
  fontWeight: "300",
  fontSize: "132",
  fontColor: "#f7f7f4",
  timeFormat: "24",
  shadowColor: "#ffffff",
  shadowOpacity: "24",
  shadowBlur: "24",
  backgroundImage: "",
  backgroundOrientation: "screen",
  backgroundFit: "cover",
  backgroundZoom: "100",
  backgroundPositionX: "50",
  backgroundPositionY: "50",
  clockPositionX: "50",
  clockPositionY: "50",
};

const storageKey = "precision-clock-settings";
let settings = { ...defaults };

try {
  settings = { ...defaults, ...JSON.parse(localStorage.getItem(storageKey) || "{}") };
} catch {
  settings = { ...defaults };
}
settings.timeFormat = settings.timeFormat === "12" ? "12" : "24";

const pad = (value, length) => String(value).padStart(length, "0");

function saveSettings() {
  localStorage.setItem(storageKey, JSON.stringify(settings));
}

function applySettings() {
  document.documentElement.style.setProperty("--clock-font", settings.fontFamily);
  document.documentElement.style.setProperty("--clock-weight", settings.fontWeight);
  document.documentElement.style.setProperty("--clock-size", `${settings.fontSize}px`);
  document.documentElement.style.setProperty("--clock-color", settings.fontColor);
  applyTextShadow();
  applyBackgroundSettings();

  const isTwelveHour = settings.timeFormat === "12";
  period.hidden = !isTwelveHour;
  timeFormatToggle.textContent = isTwelveHour ? "12H" : "24H";
  timeFormatToggle.setAttribute("aria-pressed", String(!isTwelveHour));
  timeFormatToggle.setAttribute(
    "aria-label",
    `Switch to ${isTwelveHour ? "24-hour" : "12-hour"} time`,
  );
  applyClockPosition();

  fontFamily.value = settings.fontFamily;
  fontWeight.value = settings.fontWeight;
  fontSize.value = settings.fontSize;
  fontSizeOutput.textContent = `${settings.fontSize} px`;
  fontColor.value = settings.fontColor;
  fontColorText.value = settings.fontColor;
  shadowColor.value = settings.shadowColor;
  shadowOpacity.value = settings.shadowOpacity;
  shadowOpacityOutput.textContent = `${settings.shadowOpacity}%`;
  shadowBlur.value = settings.shadowBlur;
  shadowBlurOutput.textContent = `${settings.shadowBlur} px`;
  backgroundOrientation.value = settings.backgroundOrientation;
  backgroundFit.value = settings.backgroundFit;
  backgroundZoom.value = settings.backgroundZoom;
  backgroundZoomOutput.textContent = `${settings.backgroundZoom}%`;
  backgroundPositionX.value = settings.backgroundPositionX;
  backgroundPositionXOutput.textContent = `${settings.backgroundPositionX}%`;
  backgroundPositionY.value = settings.backgroundPositionY;
  backgroundPositionYOutput.textContent = `${settings.backgroundPositionY}%`;
  imageAdjustments.hidden = !settings.backgroundImage;
  moveImageToggle.disabled = !settings.backgroundImage;
  if (!settings.backgroundImage) setImageMoveMode(false);
}

function resizeBackgroundFrame() {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const aspectRatios = {
    landscape: 16 / 9,
    portrait: 9 / 16,
    square: 1,
  };
  const ratio = aspectRatios[settings.backgroundOrientation];

  if (!ratio) {
    backgroundImagePreview.style.width = `${viewportWidth}px`;
    backgroundImagePreview.style.height = `${viewportHeight}px`;
    return;
  }

  const width = Math.min(viewportWidth, viewportHeight * ratio);
  backgroundImagePreview.style.width = `${width}px`;
  backgroundImagePreview.style.height = `${width / ratio}px`;
}

function applyBackgroundSettings() {
  const hasBackground = Boolean(settings.backgroundImage);
  backgroundFrame.hidden = !hasBackground;
  if (hasBackground && backgroundImagePreview.getAttribute("src") !== settings.backgroundImage) {
    backgroundImagePreview.src = settings.backgroundImage;
  } else if (!hasBackground) {
    backgroundImagePreview.removeAttribute("src");
  }
  backgroundImagePreview.style.objectFit = settings.backgroundFit;
  backgroundImagePreview.style.objectPosition =
    `${settings.backgroundPositionX}% ${settings.backgroundPositionY}%`;
  backgroundImagePreview.style.transform =
    `translate(-50%, -50%) scale(${Number(settings.backgroundZoom) / 100})`;
  resizeBackgroundFrame();
}

function showImageStatus(message, isError = false) {
  imageStatus.textContent = message;
  imageStatus.classList.toggle("error", isError);
  imageStatus.hidden = !message;
}

function loadHeicConverter() {
  if (typeof window.heic2any === "function") {
    return Promise.resolve(window.heic2any);
  }
  if (heicConverterPromise) return heicConverterPromise;

  heicConverterPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js";
    script.onload = () => {
      if (typeof window.heic2any === "function") {
        resolve(window.heic2any);
      } else {
        reject(new Error("The HEIC converter did not load correctly."));
      }
    };
    script.onerror = () => reject(new Error("Could not load the HEIC converter."));
    document.head.appendChild(script);
  }).catch((error) => {
    heicConverterPromise = null;
    throw error;
  });

  return heicConverterPromise;
}

function readBlobAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error("Could not read converted image."));
    reader.readAsDataURL(blob);
  });
}

backgroundImagePreview.addEventListener("load", () => showImageStatus(""));

backgroundImagePreview.addEventListener("error", async () => {
  const source = settings.backgroundImage;
  if (!source) return;

  if (!/^data:image\/hei[cf];base64,/i.test(source)) {
    backgroundFrame.hidden = true;
    showImageStatus("This image could not be displayed. Try a JPEG or PNG file.", true);
    return;
  }

  if (heicConversionInProgress) return;
  heicConversionInProgress = true;
  showImageStatus("Converting HEIC image on this device...");

  try {
    const converter = await loadHeicConverter();
    const imageBlob = await fetch(source).then((response) => response.blob());
    const convertedImage = await converter({
      blob: imageBlob,
      toType: "image/jpeg",
      quality: 0.9,
    });
    const jpegBlob = Array.isArray(convertedImage) ? convertedImage[0] : convertedImage;

    if (settings.backgroundImage !== source) return;
    settings.backgroundImage = await readBlobAsDataUrl(jpegBlob);
    applySettings();
    saveSettings();
  } catch (error) {
    console.error("Could not convert the HEIC background image:", error);
    backgroundFrame.hidden = true;
    showImageStatus("HEIC conversion failed. Choose a JPEG or PNG image instead.", true);
  } finally {
    heicConversionInProgress = false;
  }
});

function setFontColor(value) {
  if (!/^#[0-9a-f]{6}$/i.test(value)) return;
  settings.fontColor = value.toLowerCase();
  fontColor.value = settings.fontColor;
  fontColorText.value = settings.fontColor;
  applySettings();
  saveSettings();
}

function applyTextShadow() {
  const channels = settings.shadowColor.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!channels) return;

  const [red, green, blue] = channels.slice(1).map((channel) => Number.parseInt(channel, 16));
  const opacity = Math.min(100, Math.max(0, Number(settings.shadowOpacity))) / 100;
  const blur = Math.min(80, Math.max(0, Number(settings.shadowBlur)));
  document.documentElement.style.setProperty(
    "--clock-shadow-color",
    `rgba(${red}, ${green}, ${blue}, ${opacity})`,
  );
  document.documentElement.style.setProperty("--clock-shadow-blur", `${blur}px`);
}

function updateTextShadow() {
  settings.shadowColor = shadowColor.value;
  settings.shadowOpacity = shadowOpacity.value;
  settings.shadowBlur = shadowBlur.value;
  shadowOpacityOutput.textContent = `${settings.shadowOpacity}%`;
  shadowBlurOutput.textContent = `${settings.shadowBlur} px`;
  applyTextShadow();
  saveSettings();
}

function openSettings(open) {
  settingsPanel.classList.toggle("open", open);
  settingsPanel.setAttribute("aria-hidden", String(!open));
  settingsToggle.setAttribute("aria-expanded", String(open));
  settingsToggle.setAttribute("aria-label", open ? "Close clock settings" : "Open clock settings");
}

function applyClockPosition() {
  const rect = clockGroup.getBoundingClientRect();
  const viewportWidth = Math.max(window.innerWidth, 1);
  const viewportHeight = Math.max(window.innerHeight, 1);
  const halfWidthPercent = (rect.width / 2 / viewportWidth) * 100;
  const halfHeightPercent = (rect.height / 2 / viewportHeight) * 100;
  const minX = Math.min(50, halfWidthPercent);
  const minY = Math.min(50, halfHeightPercent);
  const x = Math.min(100 - minX, Math.max(minX, Number(settings.clockPositionX)));
  const y = Math.min(100 - minY, Math.max(minY, Number(settings.clockPositionY)));

  settings.clockPositionX = x.toFixed(2);
  settings.clockPositionY = y.toFixed(2);
  document.documentElement.style.setProperty("--clock-x", `${settings.clockPositionX}%`);
  document.documentElement.style.setProperty("--clock-y", `${settings.clockPositionY}%`);
}

function setClockPosition(x, y) {
  const rect = clockGroup.getBoundingClientRect();
  const halfWidthPercent = (rect.width / 2 / Math.max(window.innerWidth, 1)) * 100;
  const halfHeightPercent = (rect.height / 2 / Math.max(window.innerHeight, 1)) * 100;
  const minX = Math.min(50, halfWidthPercent);
  const minY = Math.min(50, halfHeightPercent);
  const clampedX = Math.min(100 - minX, Math.max(minX, x));
  const clampedY = Math.min(100 - minY, Math.max(minY, y));

  settings.clockPositionX = clampedX.toFixed(2);
  settings.clockPositionY = clampedY.toFixed(2);
  document.documentElement.style.setProperty("--clock-x", `${settings.clockPositionX}%`);
  document.documentElement.style.setProperty("--clock-y", `${settings.clockPositionY}%`);
}

function setTimeMoveMode(enabled) {
  if (enabled) setImageMoveMode(false);
  clockGroup.classList.toggle("move-enabled", enabled);
  moveTimeToggle.setAttribute("aria-pressed", String(enabled));
  moveTimeToggle.textContent = enabled ? "Done moving" : "Move time";
  moveTimeHint.hidden = !enabled;
  if (!enabled && timeDrag) {
    timeDrag = null;
    clockGroup.classList.remove("dragging");
    saveSettings();
  }
}

moveTimeToggle.addEventListener("click", () => {
  setTimeMoveMode(!clockGroup.classList.contains("move-enabled"));
});

clockGroup.addEventListener("pointerdown", (event) => {
  if (!clockGroup.classList.contains("move-enabled")) return;

  timeDrag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    positionX: Number(settings.clockPositionX),
    positionY: Number(settings.clockPositionY),
  };
  clockGroup.setPointerCapture(event.pointerId);
  clockGroup.classList.add("dragging");
  event.preventDefault();
});

clockGroup.addEventListener("pointermove", (event) => {
  if (!timeDrag || timeDrag.pointerId !== event.pointerId) return;

  setClockPosition(
    timeDrag.positionX + ((event.clientX - timeDrag.startX) / Math.max(window.innerWidth, 1)) * 100,
    timeDrag.positionY + ((event.clientY - timeDrag.startY) / Math.max(window.innerHeight, 1)) * 100,
  );
});

function finishTimeDrag(event) {
  if (!timeDrag || timeDrag.pointerId !== event.pointerId) return;
  timeDrag = null;
  clockGroup.classList.remove("dragging");
  saveSettings();
}

clockGroup.addEventListener("pointerup", finishTimeDrag);
clockGroup.addEventListener("pointercancel", finishTimeDrag);

settingsToggle.addEventListener("click", () => {
  openSettings(!settingsPanel.classList.contains("open"));
});

timeFormatToggle.addEventListener("click", () => {
  settings.timeFormat = settings.timeFormat === "24" ? "12" : "24";
  applySettings();
  saveSettings();
});

closeSettings.addEventListener("click", () => openSettings(false));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setImageMoveMode(false);
    setTimeMoveMode(false);
    openSettings(false);
  }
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
shadowColor.addEventListener("input", updateTextShadow);
shadowOpacity.addEventListener("input", updateTextShadow);
shadowBlur.addEventListener("input", updateTextShadow);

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
    settings.backgroundOrientation = defaults.backgroundOrientation;
    settings.backgroundFit = defaults.backgroundFit;
    settings.backgroundZoom = defaults.backgroundZoom;
    settings.backgroundPositionX = defaults.backgroundPositionX;
    settings.backgroundPositionY = defaults.backgroundPositionY;
    showImageStatus("");
    applySettings();
    saveSettings();
  };
  reader.onerror = () => {
    console.error("Could not read the selected background image:", reader.error);
    window.alert("The selected image could not be opened.");
  };
  reader.readAsDataURL(file);
});

backgroundOrientation.addEventListener("change", updateBackgroundAdjustments);
backgroundFit.addEventListener("change", updateBackgroundAdjustments);
backgroundZoom.addEventListener("input", updateBackgroundAdjustments);
backgroundPositionX.addEventListener("input", updateBackgroundAdjustments);
backgroundPositionY.addEventListener("input", updateBackgroundAdjustments);

function updateBackgroundAdjustments() {
  settings.backgroundOrientation = backgroundOrientation.value;
  settings.backgroundFit = backgroundFit.value;
  settings.backgroundZoom = backgroundZoom.value;
  settings.backgroundPositionX = backgroundPositionX.value;
  settings.backgroundPositionY = backgroundPositionY.value;
  applySettings();
  saveSettings();
}

function setImageMoveMode(enabled) {
  if (enabled) setTimeMoveMode(false);
  const isEnabled = enabled && Boolean(settings.backgroundImage);
  backgroundFrame.classList.toggle("move-enabled", isEnabled);
  moveImageToggle.setAttribute("aria-pressed", String(isEnabled));
  moveImageToggle.textContent = isEnabled ? "Done moving" : "Move image";
  moveImageHint.hidden = !isEnabled;
  if (!isEnabled) {
    const hadActiveDrag = Boolean(backgroundDrag);
    backgroundDrag = null;
    backgroundFrame.classList.remove("dragging");
    if (hadActiveDrag) saveSettings();
  }
}

function setImagePosition(x, y, persist = false) {
  settings.backgroundPositionX = String(Math.round(Math.min(100, Math.max(0, x))));
  settings.backgroundPositionY = String(Math.round(Math.min(100, Math.max(0, y))));
  backgroundPositionX.value = settings.backgroundPositionX;
  backgroundPositionXOutput.textContent = `${settings.backgroundPositionX}%`;
  backgroundPositionY.value = settings.backgroundPositionY;
  backgroundPositionYOutput.textContent = `${settings.backgroundPositionY}%`;
  backgroundImagePreview.style.objectPosition =
    `${settings.backgroundPositionX}% ${settings.backgroundPositionY}%`;
  if (persist) saveSettings();
}

function getImagePositionForDrag(startPosition, delta, frameSize, imageSize) {
  const frameWidth = Number.parseFloat(backgroundImagePreview.style.width);
  const frameHeight = Number.parseFloat(backgroundImagePreview.style.height);
  const widthRatio = frameWidth / backgroundImagePreview.naturalWidth;
  const heightRatio = frameHeight / backgroundImagePreview.naturalHeight;
  const fitScale = settings.backgroundFit === "cover"
    ? Math.max(widthRatio, heightRatio)
    : Math.min(widthRatio, heightRatio);
  const zoom = Number(settings.backgroundZoom) / 100;
  const freeSpace = (frameSize - imageSize * fitScale) * zoom;

  if (Math.abs(freeSpace) < 1) return startPosition;
  return startPosition + (delta / freeSpace) * 100;
}

moveImageToggle.addEventListener("click", () => {
  setImageMoveMode(!backgroundFrame.classList.contains("move-enabled"));
});

backgroundFrame.addEventListener("pointerdown", (event) => {
  if (!backgroundFrame.classList.contains("move-enabled") || !backgroundImagePreview.naturalWidth) return;

  backgroundDrag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    positionX: Number(settings.backgroundPositionX),
    positionY: Number(settings.backgroundPositionY),
  };
  backgroundFrame.setPointerCapture(event.pointerId);
  backgroundFrame.classList.add("dragging");
  event.preventDefault();
});

backgroundFrame.addEventListener("pointermove", (event) => {
  if (!backgroundDrag || backgroundDrag.pointerId !== event.pointerId) return;

  const frameWidth = Number.parseFloat(backgroundImagePreview.style.width);
  const frameHeight = Number.parseFloat(backgroundImagePreview.style.height);
  const positionX = getImagePositionForDrag(
    backgroundDrag.positionX,
    event.clientX - backgroundDrag.startX,
    frameWidth,
    backgroundImagePreview.naturalWidth,
  );
  const positionY = getImagePositionForDrag(
    backgroundDrag.positionY,
    event.clientY - backgroundDrag.startY,
    frameHeight,
    backgroundImagePreview.naturalHeight,
  );
  setImagePosition(positionX, positionY);
});

function finishBackgroundDrag(event) {
  if (!backgroundDrag || backgroundDrag.pointerId !== event.pointerId) return;
  backgroundDrag = null;
  backgroundFrame.classList.remove("dragging");
  saveSettings();
}

backgroundFrame.addEventListener("pointerup", finishBackgroundDrag);
backgroundFrame.addEventListener("pointercancel", finishBackgroundDrag);

removeBackground.addEventListener("click", () => {
  settings.backgroundImage = "";
  backgroundImage.value = "";
  applySettings();
  saveSettings();
});

resetSettings.addEventListener("click", () => {
  settings = { ...defaults };
  backgroundImage.value = "";
  setTimeMoveMode(false);
  applySettings();
  saveSettings();
});

applySettings();
window.addEventListener("resize", () => {
  resizeBackgroundFrame();
  const previousPosition = `${settings.clockPositionX},${settings.clockPositionY}`;
  applyClockPosition();
  if (previousPosition !== `${settings.clockPositionX},${settings.clockPositionY}`) saveSettings();
});

function updateClock() {
  const now = new Date();
  const dateKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;

  if (currentDate.dataset.dateKey !== dateKey) {
    currentDate.dataset.dateKey = dateKey;
    currentDate.textContent = now.toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    applyClockPosition();
  }
  const currentHour = now.getHours();
  hours.textContent = pad(
    settings.timeFormat === "12" ? currentHour % 12 || 12 : currentHour,
    2,
  );
  minutes.textContent = pad(now.getMinutes(), 2);
  seconds.textContent = pad(now.getSeconds(), 2);
  period.textContent = currentHour >= 12 ? "PM" : "AM";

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
