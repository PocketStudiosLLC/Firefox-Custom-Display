const DEFAULT_URL = browser.runtime.getURL("images/background.jpg");

// The page loads the wallpaper, not the extension, and it can't always load
// moz-extension:// URLs. Hand it the default image as a data: URL, the same
// way uploaded backgrounds are stored.
let defaultDataUrl;
function loadDefault() {
  defaultDataUrl ||= fetch(DEFAULT_URL)
    .then((response) => response.blob())
    .then((blob) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    }))
    .catch(() => DEFAULT_URL);
  return defaultDataUrl;
}

// Two wallpapers: "customBackground" for wide screens and an optional
// "customBackgroundPortrait" for tall ones (phones). The tall one is used
// while the window is taller than it's wide, if there is one.
const portrait = matchMedia("(orientation: portrait)");
const backgrounds = {};

async function apply() {
  const dataUrl =
    (portrait.matches && backgrounds.customBackgroundPortrait) || backgrounds.customBackground;
  const url = dataUrl || (await loadDefault());
  document.documentElement.style.setProperty("--cd-bg-image", `url("${url}")`);
}

browser.storage.local.get(["customBackground", "customBackgroundPortrait"]).then(
  (stored) => {
    Object.assign(backgrounds, stored);
    apply();
  },
  () => apply()
);

browser.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  let changed = false;
  for (const key of ["customBackground", "customBackgroundPortrait"]) {
    if (key in changes) {
      backgrounds[key] = changes[key].newValue;
      changed = true;
    }
  }
  if (changed) apply();
});

portrait.addEventListener("change", () => apply());
