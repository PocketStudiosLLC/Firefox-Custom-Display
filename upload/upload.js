const DEFAULT_URL = browser.runtime.getURL("images/background.jpg");
const TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_BYTES = 20 * 1024 * 1024;
const MAX_SIDE = 3840;

const input = document.getElementById("file");
const status = document.getElementById("status");
const slots = [...document.querySelectorAll(".slot")];
let target = null; // the slot the file picker is choosing for

function setStatus(text, kind) {
  status.textContent = text;
  status.className = "status" + (kind ? " " + kind : "");
}

// Wide: the uploaded image or the default. Tall: the uploaded image, or
// "Same as wide screens" (content.js falls back to the wide one).
async function showCurrent() {
  const keys = slots.flatMap((slot) => [slot.dataset.key, slot.dataset.key + "Updated"]);
  const stored = await browser.storage.local.get(keys);
  for (const slot of slots) {
    const key = slot.dataset.key;
    const tall = key === "customBackgroundPortrait";
    const img = slot.querySelector("img");
    const label = slot.querySelector(".label");
    const src = stored[key] || (tall ? "" : DEFAULT_URL);
    img.hidden = !src;
    if (src) img.src = src;
    slot.querySelector(".empty")?.toggleAttribute("hidden", !!src);
    slot.querySelector(".remove")?.toggleAttribute("hidden", !stored[key]);
    label.textContent = stored[key]
      ? `Custom (uploaded ${new Date(stored[key + "Updated"]).toLocaleString()})`
      : tall ? "Same as wide screens" : "Default";
  }
}

// Scale down to MAX_SIDE, re-encode as WebP (also strips EXIF/location data).
async function normalize(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await canvas.convertToBlob({ type: "image/webp", quality: 0.9 });
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function handleFiles(slot, files, extraNote = "") {
  const file = files[0];
  if (!file) return;
  if (!TYPES.includes(file.type)) {
    setStatus("That file type isn't supported. Use a PNG, JPEG or WebP image.", "error");
    return;
  }
  if (file.size > MAX_BYTES) {
    setStatus("That image is larger than 20 MB.", "error");
    return;
  }

  const zone = slot.querySelector(".dropzone");
  zone.classList.add("busy");
  setStatus("Processing…");
  try {
    const key = slot.dataset.key;
    await browser.storage.local.set({ [key]: await normalize(file), [key + "Updated"]: Date.now() });
    await showCurrent();
    setStatus("Background updated. Open tabs have been updated." + extraNote, "ok");
  } catch (err) {
    setStatus(`Couldn't use that image: ${err.message || err}`, "error");
  } finally {
    zone.classList.remove("busy");
  }
}

for (const slot of slots) {
  const zone = slot.querySelector(".dropzone");
  const choose = () => {
    target = slot;
    input.click();
  };
  zone.addEventListener("click", choose);
  zone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose();
    }
  });
  zone.addEventListener("dragenter", (e) => {
    e.preventDefault();
    zone.classList.add("drag-over");
  });
  zone.addEventListener("dragover", (e) => {
    e.preventDefault();
    zone.classList.add("drag-over");
  });
  zone.addEventListener("dragleave", (e) => {
    if (!zone.contains(e.relatedTarget)) zone.classList.remove("drag-over");
  });
  zone.addEventListener("drop", (e) => {
    e.preventDefault();
    zone.classList.remove("drag-over");
    const files = e.dataTransfer.files;
    handleFiles(slot, files, files.length > 1 ? " (Only the first file was used.)" : "");
  });
  slot.querySelector(".remove")?.addEventListener("click", async () => {
    await browser.storage.local.remove([slot.dataset.key, slot.dataset.key + "Updated"]);
    await showCurrent();
    setStatus("Tall screens now use the wide-screen background.", "ok");
  });
}

input.addEventListener("change", () => {
  if (target) handleFiles(target, input.files);
  input.value = "";
});

// Stop Firefox from opening a file dropped outside a drop zone.
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());

// Website access: without it the background can't be shown anywhere.
const access = document.getElementById("access");
const HOSTS = { origins: browser.runtime.getManifest().host_permissions };

async function checkAccess() {
  access.hidden = await browser.permissions.contains(HOSTS);
}

document.getElementById("grant").addEventListener("click", async () => {
  await browser.permissions.request(HOSTS);
  checkAccess();
});
browser.permissions.onAdded.addListener(checkAccess);
browser.permissions.onRemoved.addListener(checkAccess);
checkAccess();

showCurrent();

// YouTube Music options (defaults in ytm-settings.js). youtube-music.js picks
// up changes in open tabs through storage.onChanged.
const ytmBoxes = [
  ["ytm-hide-video", "ytmHideVideo"],
  ["ytm-initials", "ytmInitialsThumb"],
  ["ytm-hide-mixes", "ytmHideMixes"],
  ["ytm-related-rows", "ytmRelatedRows"],
  ["ytm-poor-reception", "ytmPoorReception"],
];

for (const [id, key] of ytmBoxes) {
  const box = document.getElementById(id);
  box.checked = YTM_DEFAULTS[key];
  if (key === "ytmRelatedRows") continue;
  box.addEventListener("change", () => {
    browser.storage.local.set({ [key]: box.checked });
  });
}

// "Related rows" sends Song mixes song IDs to YouTube Music, so turning it on
// asks for Firefox's optional "website content" data collection permission;
// it stays off if that's declined. Turning it off gives the permission back.
// (permissions.request must be the first call in the click handler, or
// Firefox no longer treats it as coming from the click.)
const relatedBox = document.getElementById("ytm-related-rows");
relatedBox.addEventListener("change", () => {
  if (relatedBox.checked) {
    browser.permissions.request(YTM_RELATED_CONSENT).then(
      (granted) => {
        relatedBox.checked = granted;
        browser.storage.local.set({ ytmRelatedRows: granted });
      },
      () => {
        relatedBox.checked = false;
      }
    );
  } else {
    browser.storage.local.set({ ytmRelatedRows: false });
    browser.permissions.remove(YTM_RELATED_CONSENT).catch(() => {});
  }
});

async function showYtmSettings() {
  const stored = await browser.storage.local.get(YTM_DEFAULTS);
  const consent = await browser.permissions.contains(YTM_RELATED_CONSENT).catch(() => false);
  for (const [id, key] of ytmBoxes) {
    document.getElementById(id).checked = !!stored[key] && (key !== "ytmRelatedRows" || consent);
  }
}
showYtmSettings();
browser.permissions.onRemoved.addListener(showYtmSettings);

// "Poor reception" playback log (youtube-music.js): the last songs' start
// times and stalls, so the effect on a weak connection can be seen.
async function showPlaybackLog() {
  const out = document.getElementById("ytm-playback-log");
  const { ytmPlaybackLog: log = [] } = await browser.storage.local.get("ytmPlaybackLog");
  out.hidden = !log.length;
  if (!log.length) return;
  const avg = (list) => (list.reduce((sum, v) => sum + v, 0) / list.length).toFixed(1);
  const starts = log.map((e) => e.startSecs);
  const stalls = log.reduce((sum, e) => sum + e.stalls, 0);
  const stallSecs = log.reduce((sum, e) => sum + e.stallSecs, 0);
  const songs = log.filter((e) => e.song).length;
  out.textContent =
    `Last ${log.length} songs: started after ${avg(starts)} s on average ` +
    `(slowest ${Math.max(...starts).toFixed(1)} s); ${stalls} stall${stalls === 1 ? "" : "s"} ` +
    `(${stallSecs.toFixed(1)} s in all); ${songs} of ${log.length} played as Song.`;
}
showPlaybackLog();
browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && "ytmPlaybackLog" in changes) showPlaybackLog();
});
