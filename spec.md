# Custom Display — Firefox Extension Spec

Repository: <https://github.com/PocketStudiosLLC/Firefox-Custom-Display>

Custom Display is the successor to "Recolor for Firefox" (v2.x). It ships as
a new add-on under a new AMO developer account, with a new add-on ID.

## 1. Overview

**Custom Display** is a Firefox extension focused on **YouTube and YouTube
Music**: it puts a wallpaper image of your choice behind both sites, with
hand-tuned stylesheets. On YouTube Music it also **hides music videos**
(5.10), shows **initials instead of thumbnails** (5.11), trims the home
page to **Listen again and Song mixes** (5.12) and adds three **related
rows** of songs, one per kind of music in Song mixes (5.13). Home rows collapse
by clicking their title. Hiding videos and trimming the home page are on
by default; initials are off by default; related rows share website
content with YouTube Music and so are opt-in. It also puts the wallpaper behind **every other website**
(`http://*/*`, `https://*/*`). Each page's opaque
background layers are made transparent (or lightly tinted) so the wallpaper
shows through behind the existing UI. **Light sites are forced into dark
mode** so they match the wallpaper instead of clashing with it.

Most sites use **generic mode** (section 5.9), which measures the page and
clears its background automatically. These sites have hand-tuned stylesheets
instead, because generic mode can't handle their custom theme systems:

| Site           | URLs                                                   |
| -------------- | ------------------------------------------------------ |
| YouTube        | `https://www.youtube.com/*` (except `/embed/*`)        |
| YouTube Music  | `https://music.youtube.com/*`                          |

The wallpaper defaults to the bundled `images/background.jpg`. The user can
open the settings page from the toolbar and drop in their own image, which
**replaces** the current wallpaper on every site at once. The same page holds
the YouTube Music options.

The extension is **cosmetic**: it changes how sites look and never changes
playback. The exception is the YouTube Music home page, where "Related
rows" adds rows of songs (fetched from YouTube Music itself) that link to
songs.

History: this grew out of BetterYoutubeMusic (YouTube Music only,
<https://github.com/Malverma/BetterYoutubeMusic>), which stays a separate
project. Everything for Custom Display lives in the Firefox-Custom-Display repo.

## 2. Goals

- Show a fixed, full-viewport wallpaper behind every website.
- Make each site's opaque background layers transparent or translucent so the
  wallpaper is visible.
- Keep all text, icons, thumbnails, and controls readable.
- Let the user upload their own wallpaper through a drag-and-drop page.
- On YouTube Music, optionally hide the music video / album art on the Now
  Playing page so the queue fills the screen, show initials instead of
  thumbnails, and trim the home page to Listen again, Song mixes and three
  rows of songs related to the different kinds of music in Song mixes.
- A newly uploaded image replaces whatever wallpaper was in use (the default or
  a previous upload) on every site, and applies right away without a
  page reload.

## 3. Non-Goals

The extension must **not**:

- Change playback, search, email, ads, recommendations, or any other site
  behavior.
- Read, store, or send any user data, email contents, search queries, watch
  history, or account info.
- Make network requests, except the signed-out "Related rows" requests to
  `music.youtube.com` (5.13). The default image ships inside the extension
  and uploaded images stay in local extension storage.
- Change layout, sizing, spacing, fonts, or the colors of foreground elements
  (text, buttons, icons, thumbnails). Exceptions: the YouTube Music options
  (5.10–5.13).
- Inject any UI (buttons, panels, overlays) into web pages, except the
  related rows on the YouTube Music home page (5.13). The settings UI lives on its
  own extension page.
- Touch iframes (embedded videos, ads, Gmail chat, comment widgets). Only
  the top-level page is styled.
- Touch non-HTML documents (images, plain text, PDFs opened directly) or
  browser pages (`about:`, `addons.mozilla.org`, which Firefox protects).
- Have per-site wallpapers or per-site on/off switches (v2).
- Keep a history or gallery of uploaded images (one slot only).
- Offer a "reset to default" button (v2).

## 4. Background Image

### 4.1 Default image

- `images/background.jpg` (1920×1280), bundled with the extension: a photo of
  Yosemite Valley from Unsplash (https://unsplash.com/photos/kFHz9Xh3PPU),
  free to use under the Unsplash License.
- Used whenever no custom image has been uploaded.
- A higher-resolution file can be dropped in at the same path with no code
  changes.

### 4.2 Custom image

- Stored in `browser.storage.local` under the key `customBackground` as a data
  URL string, plus `customBackgroundUpdated` (timestamp in ms).
- Optional second image for tall screens (phones, portrait windows):
  `customBackgroundPortrait` + `customBackgroundPortraitUpdated`. Used while
  `(orientation: portrait)` matches; without it, tall screens use
  `customBackground` (or the default). A landscape photo with `cover`
  shows only a narrow middle strip on a phone, hence the separate slot.
- Each image is shared by all sites.
- One custom image per slot. Saving a new one overwrites that slot's key, so
  the previous upload is discarded.
- The bundled `background.jpg` file is never modified (extension files are
  read-only). "Replace" means the custom image takes precedence over it.
- Accepted input types: PNG, JPEG, WebP. Max input file size: 20 MB.
- Before saving, the settings page normalizes the image:
  - Decode it with `createImageBitmap`.
  - If the longest side is over 3840 px, scale it down to 3840 px, keeping
    the aspect ratio.
  - Re-encode with `OffscreenCanvas.convertToBlob({ type: "image/webp",
    quality: 0.9 })`, then convert to a data URL.
  - This keeps storage size bounded and strips metadata (EXIF, location).
- Animated GIFs and other formats are rejected with a clear message.

## 5. Technical Design

### 5.1 File Structure

```
firefox-custom-display/
├── manifest.json
├── background.js          (toolbar button → opens settings page)
├── content.js             (sets the wallpaper URL; shared by all sites)
├── generic.js             (generic mode: finds and clears page backgrounds)
├── ytm-settings.js        (YouTube Music defaults, shared)
├── youtube-music.js       (YouTube Music options, 5.10–5.13)
├── css/
│   ├── generic.css
│   ├── gmail.css
│   ├── youtube.css
│   └── youtube-music.css
├── upload/                (settings page)
│   ├── upload.html
│   ├── upload.css
│   └── upload.js
├── images/
│   └── background.jpg
├── icons/
│   ├── icon-16.png
│   ├── icon-32.png
│   ├── icon-48.png
│   ├── icon-96.png
│   ├── icon-128.png
│   └── source/icon.svg   (master artwork)
├── LICENSE
├── privacy.md             (not packaged)
└── spec.md                (not packaged)
```

### 5.2 Manifest (Manifest V3)

```json
{
  "manifest_version": 3,
  "name": "Custom Display",
  "version": "3.1.3",
  "description": "Custom wallpapers for YouTube and YouTube Music, with an option to hide music videos on YouTube Music. Also puts your wallpaper behind other websites, forcing light sites into dark mode.",
  "homepage_url": "https://github.com/PocketStudiosLLC/Firefox-Custom-Display",
  "icons": {
    "16": "icons/icon-16.png",
    "32": "icons/icon-32.png",
    "48": "icons/icon-48.png",
    "96": "icons/icon-96.png",
    "128": "icons/icon-128.png"
  },
  "permissions": ["storage"],
  "host_permissions": ["http://*/*", "https://*/*"],
  "background": {
    "scripts": ["background.js"]
  },
  "action": {
    "default_title": "Custom Display: settings",
    "default_area": "navbar",
    "default_icon": {
      "16": "icons/icon-16.png",
      "32": "icons/icon-32.png"
    }
  },
  "options_ui": {
    "page": "upload/upload.html",
    "open_in_tab": true
  },
  "content_scripts": [
    {
      "matches": ["https://www.youtube.com/*"],
      "exclude_matches": ["https://www.youtube.com/embed/*"],
      "css": ["css/youtube.css"],
      "js": ["content.js"],
      "run_at": "document_start"
    },
    {
      "matches": ["https://music.youtube.com/*"],
      "css": ["css/youtube-music.css"],
      "js": ["content.js", "ytm-settings.js", "youtube-music.js"],
      "run_at": "document_start"
    },
    {
      "matches": ["https://mail.google.com/*"],
      "css": ["css/gmail.css"],
      "run_at": "document_start"
    },
    {
      "matches": ["http://*/*", "https://*/*"],
      "exclude_matches": [
        "https://www.youtube.com/*",
        "https://music.youtube.com/*"
      ],
      "css": ["css/generic.css"],
      "js": ["content.js", "generic.js"],
      "run_at": "document_start"
    }
  ],
  "web_accessible_resources": [
    {
      "resources": ["images/background.jpg"],
      "matches": ["http://*/*", "https://*/*"]
    }
  ],
  "browser_specific_settings": {
    "gecko": {
      "id": "custom-display@pocketstudios",
      "strict_min_version": "142.0",
      "data_collection_permissions": {
        "required": ["none"],
        "optional": ["websiteContent"]
      }
    },
    "gecko_android": {
      "strict_min_version": "142.0"
    }
  }
}
```

- `action.default_area: "navbar"` puts the toolbar button on the toolbar
  at first install (otherwise Firefox puts it in the Extensions menu).
  Firefox remembers the placement per add-on ID, so it only applies to a
  first install; after that the user moves it with "Pin to Toolbar".
- `data_collection_permissions`: nothing required; `websiteContent` is
  **optional**, asked for only when the user turns on "Related rows"
  (5.13), which sends Song mixes song IDs to YouTube Music. Mozilla counts
  that as transmitting website content even though it goes back to the
  same site.
- `gecko_android` (min 142.0, as on desktop, for the built-in data
  collection consent) lists it for Firefox for Android too; it is the same
  package. Checked on a phone: the wallpaper, home page trimming and hide-video on
  YouTube Music's mobile layout (5.10).
- `storage` is the only API permission. `host_permissions` covers all
  `http`/`https` sites, so Firefox asks for "Access your data for all
  websites" at install. No `tabs` permission.
- Firefox only asks for website access on a fresh install, so it can still
  end up ungranted (switched off in about:addons, or carried over from an
  earlier install). Then the toolbar button shows a "!" badge and clicking it
  shows Firefox's permission prompt; the background page shows an "Allow on
  all websites" button and is opened on install/update.
- The generic entry excludes every URL that has a dedicated stylesheet, so a
  page never gets both.
- `background.jpg` is web-accessible on all sites so pages can load it as a
  CSS background. Firefox's per-install random `moz-extension://` UUID keeps
  this from being usable to detect the extension.
- Content scripts run in the top frame only (`all_frames` defaults to false),
  so iframes (Gmail chat, YouTube live chat, embeds) are never touched.
- The extension ID (`custom-display@pocketstudios`) is new: Custom Display
  is listed on AMO as a new add-on, so Firefox treats it as separate from
  Recolor for Firefox. Old Recolor / BetterYoutubeMusic / BetterYoutube
  installs should be removed by hand, or both will restyle pages at once.

### 5.3 background.js

Opens the settings page when the toolbar button is clicked. There is no popup:
Firefox closes popups when focus moves to a file manager or a file picker,
which breaks drag-and-drop from the desktop. A full tab avoids that.

```js
browser.action.onClicked.addListener(() => {
  browser.runtime.openOptionsPage();
});
```

`openOptionsPage()` focuses the existing upload tab if one is open. The same
page is also reachable from `about:addons` → Custom Display → Preferences.

(The current background.js also handles the website-access badge and prompt
described in 5.2.)

### 5.4 content.js

Shared by all sites. Resolves which image to show and passes its URL to the
site stylesheet through the `--cd-bg-image` custom property on `<html>`. Keeps
open tabs in sync when the image changes.

```js
// Simplified; content.js also hands the default over as a data: URL.
const portrait = matchMedia("(orientation: portrait)");
const backgrounds = {}; // customBackground, customBackgroundPortrait

function apply() {
  const url = (portrait.matches && backgrounds.customBackgroundPortrait) ||
    backgrounds.customBackground || DEFAULT_URL;
  document.documentElement.style.setProperty("--cd-bg-image", `url("${url}")`);
}
// Read both keys from storage.local, then apply(); re-apply on
// storage.onChanged for either key and on portrait "change" (rotation).
```

- The storage read is async. Until it resolves, each stylesheet shows its
  fallback color (`var(--cd-bg-image, none)`), so the default image never
  flashes before a custom one.
- The script must not touch the DOM in any other way, listen to page events,
  or talk to the page's scripts.

### 5.5 Dedicated site stylesheets — shared pattern

Every dedicated site stylesheet follows the same pattern:

1. **Wallpaper layer** on `html`: fallback color matching the site's own
   background, then a tint gradient over `var(--cd-bg-image, none)`, with
   `center / cover no-repeat fixed`.
2. **Transparent surfaces**: the site's page-level containers get
   `background: transparent !important`.
3. **Readability layers**: bars and panels that sit over the image get a
   translucent tint plus `backdrop-filter: blur(...)`.
4. **Untouched**: menus, dropdowns, dialogs, tooltips, media players,
   thumbnails and all foreground colors.

All selectors **must be checked against the live DOM**, because these sites
change their markup often.

### 5.6 css/youtube.css (www.youtube.com)

- Theme variables overridden to `transparent` on `html`, `[dark]`, `ytd-app`:
  `--yt-spec-base-background`, `--yt-spec-general-background-a/b/c`.
  `--yt-spec-raised-background`, `--yt-spec-menu-background` and
  `--yt-spec-brand-background-*` are left alone (menus, dialogs, tooltips).
- Transparent surfaces: `body`, `ytd-app`, `#content.ytd-app`,
  `ytd-page-manager`, `ytd-masthead` (+ `#background`), mini guide, guide,
  browse/rich grid/section list, chips bar, search, channel header and tabs,
  watch page columns and metadata, Shorts containers.
- Readability: `#frosted-glass` (behind masthead and chips bar)
  `rgba(0,0,0,0.45)` + blur 12px; expanded guide
  (`tp-yt-app-drawer #contentContainer`) `rgba(0,0,0,0.35)` + blur 8px.
- Light theme (`html:not([dark])`): white tints instead of black.
- Kept solid black: `#player-full-bleed-container`, `#movie_player`,
  `.html5-video-player`. Fullscreen, miniplayer, menus and dialogs untouched.

### 5.7 css/youtube-music.css (music.youtube.com)

Carried over from BetterYoutubeMusic v1 (only the variable name changed):

- Theme variables `--ytmusic-background`,
  `--ytmusic-general-background-a/b/c` set to `transparent`.
  `--ytmusic-brand-background-*` left alone (menus, dialogs, toasts).
- `--ytmusic-background` is also used as a foreground color by the sidebar
  play button and as the search box background; both get the original color
  back via `--yt-sys-color-baseline--base-background`.
- `ytmusic-browse-response .background-gradient` wraps all page content:
  strip its background only, never hide it.
- `#nav-bar-background`, `#mini-guide-background` and
  `#player-bar-background` live in `ytmusic-app-layout`'s shadow root and are
  styled through `--ytmusic-nav-bar` and `--ytmusic-player-bar-background`.
- Readability: nav bar `rgba(0,0,0,0.45)`, player bar `rgba(0,0,0,0.55)` +
  blur 12px, guide `rgba(0,0,0,0.35)` + blur 8px.

### 5.8 Settings page (`upload/upload.html`, `upload.css`, `upload.js`)

A standalone extension page. It follows the system light/dark theme
(`prefers-color-scheme`) and has no external resources.

#### Layout

1. Heading: "Custom Display: settings". If website access isn't granted, an
   "Allow on all websites" box comes first.
2. **Backgrounds**: two slots side by side (stacked under 480 px), each a
   dashed-border preview that is also its drop zone:
   - **Wide screens** (16:9, `customBackground`): label "Default" or
     "Custom (uploaded <date>)".
   - **Tall screens (phones)** (9:19.5, `customBackgroundPortrait`): empty
     ("Add a portrait photo", label "Same as wide screens") or the image
     with a **Remove** button, which deletes the key so tall screens fall
     back to the wide image.
3. Clicking a slot or pressing Enter/Space on it opens the shared hidden
   `<input type="file" accept="image/png,image/jpeg,image/webp">` for that
   slot.
4. A status line (`role="status"`, `aria-live="polite"`) for success and
   error messages.
5. **YouTube Music** section: "Hide music videos" (5.10), "Initials instead
   of thumbnails" (5.11), "Hide YouTube's other rows" (5.12) and "Related
   rows" (5.13) checkboxes. "Hide music videos" and "Hide YouTube's other
   rows" are on by default, "Initials instead of thumbnails" is off, and
   "Related rows" is off and opt-in with Firefox's data collection prompt
   (explained under it).
   Changing one saves immediately; there is no Save button. The page loads
   `../ytm-settings.js` for the defaults.

#### Drag-and-drop behavior

- `dragenter`/`dragover` on the drop zone: `preventDefault()`, add a
  highlighted "drag-over" style. `dragleave`/`drop`: remove it.
- `preventDefault()` on `dragover`/`drop` for the whole window, so a file
  dropped outside the zone doesn't make Firefox navigate to it.
- On `drop`, take `dataTransfer.files[0]`. If more than one file is dropped,
  use the first and say so in the status line.
- The file input path goes through the same handler.

#### Save flow

1. Validate type (PNG/JPEG/WebP) and size (≤ 20 MB). On failure, show an
   error and change nothing.
2. Normalize as described in 4.2.
3. `browser.storage.local.set({ [key]: dataUrl, [key + "Updated"]:
   Date.now() })` for the slot's key. This overwrites that slot's previous
   image.
4. Update the preview and show "Background updated. Open tabs have been
   updated."
5. If decoding or saving fails, show the error and leave the stored image
   unchanged.

### 5.9 Generic mode (`generic.js` + `css/generic.css`)

Used on every site without a dedicated stylesheet. Arbitrary sites have no
common theme variables, so the background is found by measuring the page.

**Activation**

- Skips documents whose `contentType` isn't `text/html` or
  `application/xhtml+xml`.
- Waits for `DOMContentLoaded` (so the site's CSS has applied), then:
  1. **Find the base color**: the first plain opaque background (alpha ≥ 0.9,
     no `background-image`) on `body`, then `html`, then the first large
     child/grandchild of `body`. Fallback: white. Colors are resolved to sRGB
     through a 1×1 canvas so any CSS color syntax works.
  2. Set `--cd-base` (base color) on `<html>`. If the base color is light
     (luminance > 128), set `data-cd-invert` on `<html>` (forced dark mode,
     below) and `--cd-tint: rgba(0, 0, 0, 0.6)`. Otherwise set `--cd-tint`
     to the base color at 0.55 alpha.
  3. Set `data-cd` on `<html>`. Every rule in `generic.css` is gated on it,
     so nothing changes before this point and non-HTML documents are never
     styled.

**Clearing backgrounds and panels**

- Depth-first walk of every element under `body` (capped at 50,000 per
  pass), skipping `img`, `video`, `canvas`, `iframe`, `svg`, `picture`,
  `object`, `embed`, form controls, `dialog`. `display: none` subtrees are
  skipped and re-checked when shown; `display: contents` is passed through.
- Each pass reads all styles first and writes all attributes after, so
  layout is computed once per pass.
- Each element is classified once (remembered in a `WeakMap`) using the
  context it sits in: the color **behind** it (page base color, or the
  nearest opaque ancestor's original color), whether an ancestor panel is
  **flipped**, and whether it's inside an **overlay** (an `absolute`/`fixed`
  element smaller than layout size, or `role` = dialog, alertdialog, menu,
  listbox, tooltip).
- Elements with a plain opaque background (alpha ≥ 0.9, no
  `background-image`) are classified as:
  - **Clear** (`data-cd-clear` → transparent): its color is within RGB
    distance 30 of the color behind it, it isn't `absolute`/`fixed`/`sticky`,
    and it isn't in an overlay. This covers wrappers, cards, search result
    boxes, and buttons painted in the page or panel color. Clearing these is
    visually neutral on its own; once what's behind them is cleared too, the
    wallpaper shows through.
  - **Panel** (`data-cd-panel`): layout-sized (≥ 50% of the viewport's width
    **or** height, ≥ 24 px in the other dimension), not in an overlay, and
    not cleared, e.g. a white sticky header, a gray sidebar, a colored nav
    bar, a content column, a fixed app shell. It gets its own color at 0.6
    alpha (`--cd-panel`) plus `backdrop-filter: blur(12px)`.
  - **Flip** (`data-cd-flip`, panels only): a panel that would otherwise end
    up light is inverted on its own (`invert(1) hue-rotate(180deg)`), so
    light panels with dark text/buttons come out dark. "Ends up light" = the
    panel is light on a page that isn't inverted, or dark on a page that is.
    Panels inside a flipped panel are not flipped again.
  - **Solid**: anything else (cards in their own color, popups, menus,
    dropdowns, tooltips) keeps its look.
- Media inside a flipped panel is inverted back, so it looks normal.

**Updates**

- A `MutationObserver` on `body` watches added nodes and `class`, `style`,
  `hidden`, `open` attribute changes. Changed subtrees are batched every
  300 ms and processed with the context rebuilt from their ancestors; only
  elements not yet classified are read. `resize` re-processes from `body`.

**generic.css**

```css
html[data-cd] {
  background-color: var(--cd-base) !important;
  background-image:
    linear-gradient(var(--cd-tint), var(--cd-tint)),
    var(--cd-bg-image, none) !important;
  /* center / cover / no-repeat / fixed */
}

html[data-cd] [data-cd-clear] {
  background-color: transparent !important;
}

html[data-cd] [data-cd-panel] {
  background-color: var(--cd-panel) !important;
  backdrop-filter: blur(12px) !important;
}

html[data-cd]:not(:has(:fullscreen)) [data-cd-flip] {
  filter: invert(1) hue-rotate(180deg) !important;
}
```

On dark pages the tint uses the site's own base color, so text keeps
roughly the contrast the site designed for.

**Forced dark mode (light pages)**

Light pages would otherwise put dark text over a dark wallpaper (or need a
heavy white tint that hides the wallpaper). Instead they're turned dark with
a color inversion, the same approach as Dark Reader's "filter" mode:

- `html[data-cd-invert]` gets `filter: invert(1) hue-rotate(180deg)`.
  `hue-rotate` brings colors back near their original hue, so white → near
  black, dark text → light, blue links stay blue-ish. The filter goes on
  `<html>` because a filter on the root element is the one case that doesn't
  create a containing block, so `position: fixed`/`sticky` keep working.
- The wallpaper can't live in `<html>`'s own background (it would be
  inverted), so in this mode it moves to an `html::before` layer
  (`position: fixed; inset: 0; z-index: -2147483647; pointer-events: none`)
  that has the same filter applied again, which cancels out.
- Media is inverted back the same way so it looks normal: `img`, `video`,
  `canvas`, `iframe`, `embed`, `object`, and elements with an inline
  `background-image`, skipping descendants of an already re-inverted
  element or of a flipped panel (which is already inverted back).
- All forced-dark rules are gated on `:not(:has(:fullscreen))`, so
  fullscreen video is never shown inverted.
- Pages already dark (luminance ≤ 128) are not inverted.

**Known limits**

- Sites built with full-viewport `position: fixed` shells, canvas
  rendering, or backgrounds inside shadow DOM won't show the wallpaper (they
  look unchanged).
- Sites that paint their background with an image or gradient are left
  unchanged.
- The wallpaper and forced dark mode appear once the page has parsed, so
  light pages briefly show white while loading.
- Forced dark mode: images set as CSS `background-image` from a stylesheet
  (not inline) can't be found by selector and show inverted. Brand colors
  shift (e.g. a dark blue header becomes light blue). Sites that apply their
  own `filter` to images lose it.
- Large dark sections of a light page that are smaller than half the
  viewport in both directions (e.g. a dark card) are inverted to light.
- `filter` and `backdrop-filter` on a panel make it the containing block for
  `position: fixed` descendants, so a fixed dropdown inside a header may
  position relative to the header instead of the viewport.
- Like any visual change, a page's own scripts can read the computed
  background, including a custom image's data URL.

### 5.10 YouTube Music: Hide music videos (`youtube-music.js`)

Same behavior as the "YouTube Music Video Disabler" add-on
(<https://github.com/luimu64/yt-music-video-disabler>): on the Now Playing
page, the left pane (the music video or album art, `ytmusic-player-page
#main-panel`) is hidden and the right pane (Up next / Lyrics / Related,
`ytmusic-player-page #side-panel`) is widened to the full width.

- Setting: `browser.storage.local` key `ytmHideVideo` (boolean, default
  **on**: a missing key counts as on).
- `youtube-music.js` (content script on `music.youtube.com`, after
  `content.js`) reads the setting and toggles `data-cd-hide-video` on
  `<html>`. It listens to `storage.onChanged`, so open tabs switch at once
  without a reload.
- `css/youtube-music.css`, gated on `html[data-cd-hide-video]`:
  `#main-panel` → `display: none`; `#side-panel` → `margin: 0; width: 100%;
  max-width: unset`.
- Done in CSS rather than by editing the DOM once (as the original add-on
  does), so it survives YouTube Music's in-app navigation and re-renders,
  and turning it off restores the page exactly.
- Visual only: the video element keeps playing (audio is unaffected), the
  Song/Video switch is left alone, and no bandwidth is saved. The player bar
  and its thumbnail are unchanged.
- **Phones** (Firefox for Android, tested in Nightly 164): YouTube Music
  serves its mobile layout (`ytmusic-player-page[is-mweb-modernization-enabled]`),
  where `#main-panel` also holds the playback controls (title, seek bar,
  previous / play / next, repeat) and the queue is a sheet over it (tabs at
  the bottom). There only `#main-panel #av-id` (Song/Video switch) and
  `#main-panel #music-player-wrapper` (the video) are hidden, so the
  controls stay over the wallpaper, and `#side-panel` is left as is. The
  desktop rules apply only to `:not([is-mweb-modernization-enabled])`. The
  same layout appears in a desktop window about 400 px wide, which is how
  it can be checked on a PC.
- **Phones: Up next first.** There the Now Playing page opens on the full
  player (`player-page-ui-state="FULL_PLAYER_VIEW"`). With the setting on,
  starting a song opens Up next straight away instead: the script calls the
  player page element's own `transition("TABS_VIEW")` (through
  `wrappedJSObject`), falling back to clicking the first `tp-yt-paper-tab`
  (Up next), which does the same but ignores clicks until the new song's
  queue has loaded (~4 s on a phone). This switches YouTube Music to
  its tabs view (`TABS_VIEW`, a mini player at the top with play / next,
  the queue below). Tapping the mini player still opens the full player.
  Only when a song was started: the last press before the player opened was
  outside it (`ytmusic-player-page`, `ytmusic-player-bar`,
  `ytmusic-miniplayer`), or the page loaded on `/watch` (a related-row
  link); tapping the player bar to open the full player is left alone.
  Presses are `pointerdown` events: on touch screens YouTube Music starts
  the song from the touch and cancels the `click`. The script tries for
  10 s from when the player opens. While waiting,
  `data-cd-upnext` on `<html>` hides `#main-panel` (`visibility: hidden`)
  so the full player doesn't show for a moment first. This is
  retried every 500 ms until the view switches. This doesn't depend on
  "Initials instead of thumbnails" (5.11).
- **Phones held sideways**: YouTube Music makes the whole page fullscreen
  when a song starts and hides the queue (`[player-fullscreened]`:
  `#side-panel` `display: none` and `inert`), which left Up next empty
  up to 3.1.2. With the setting on, once the tabs view is open the
  script leaves fullscreen (not before: leaving it from the full player
  closes the Now Playing page; if fullscreen arrives after the tabs view
  opened, `player-ui-state` is `FULLSCREEN` again, so the tabs view is set
  again first) and clears `inert`; the CSS shows
  `#side-panel` and hides the second player bar at the bottom.

### 5.11 YouTube Music: Initials instead of thumbnails

Replaces all artwork (songs, albums, artists, playlists, page covers and
banners) with two lines of initials: the first letter of each word of the
title, and below it the first letter of each word of the artist/channel name
(e.g. "Never Gonna Give You Up" by Rick Astley → `NGGYU` / `RA`). Lavender
`#8B85FF` text on navy `#1F1D3A` (the icon's background).

- Setting: `browser.storage.local` key `ytmInitialsThumb` (boolean, default
  **off**: a missing key counts as off).
- Where, and where the text comes from:

  | Place | Element | Title | Artist/channel |
  | --- | --- | --- | --- |
  | Song playing: player bar thumbnail and Now Playing art | `ytmusic-player-bar .thumbnail-image-wrapper img`, `ytmusic-player #song-image img` | `ytmusic-player-bar .content-info-wrapper .title` | first `•` part of its `.byline` |
  | Queue (Up next) | `ytmusic-player-queue-item` | `.song-title` | first `•` part of `.byline` |
  | Rows in search results, playlists, albums, artist pages, charts, history (songs, artists, albums, playlists) | `ytmusic-responsive-list-item-renderer` | `.title-column .title` | `.secondary-flex-columns a[href*="channel/"]` |
  | Phones: the mini player (song playing) | `ytmusic-track-info .ytmusicTrackInfoThumbnailWrapper img` | `.ytmusicTrackInfoTitle` | first `•` part of `.ytmusicTrackInfoByline` |
  | Cards (albums, videos, playlists, artists, Listen again) | `ytmusic-two-row-item-renderer` | `.title` | `.subtitle a[href*="channel/"]` |
  | Podcast episodes | `ytmusic-multi-row-list-item-renderer` | `.title` | none |
  | Search: top result and the banner behind it | `ytmusic-card-shelf-renderer` | `.main-card-container .title` | its `.subtitle` channel link |
  | Page headers: artist banner, album/playlist cover | `ytmusic-immersive-header-renderer`, `-visual-`, `-responsive-`, `-detail-` | `.title`, else `h1` | `.strapline` / `.subtitle` channel link |
  | Any other `ytmusic-thumbnail-renderer` / `ytmusic-fullbleed-thumbnail-renderer` (dialogs, new kinds of row) | closest parent with a title and no other artwork | `.title, #title` | none |

  Anything without an artist link shows only the title line. Banners show
  the whole initials square instead of cropping it (`contain`), on the right
  in an artist's header, clear of the name. The still shown before a music
  video starts gets the playing song's initials; the corner channel picture
  on video cards is hidden; the "Tell us which artists you like" collage is
  plain navy. Not covered: a music video playing in Video mode, the YouTube
  Music logo and the account picture.
- Initials: the first letter or digit (`[\p{L}\p{N}]`) of each
  whitespace-separated word, upper-cased; words with neither (`&`, `-`) are
  skipped. Bracketed parts are left out first: `(…)`, `[…]`, `{…}`, and
  an unclosed one to the end (a title the page cut off), so "Señor Juez
  (feat. Anthony Santos)" → `SJ` and "Waka Waka (This Time for Africa)
  [Official Song]" → `WW`. A title that is all brackets keeps them
  ("(Untitled)" → `U`).
- `youtube-music.js` sets `data-cd-initials` on `<html>`, marks each of these
  `data-cd-song`, and builds a square SVG (navy background, one `<text>` per
  line, font shrunk so the longest line fits 92% of the width) as a `data:`
  URL in `--cd-initials-image`: inline on each song row, and on `<html>` for
  the song playing. A `MutationObserver` on the whole document (rows are
  added, removed and reused with new text) re-scans once per frame
  (`requestAnimationFrame`, before the frame is drawn); a
  `WeakMap` of what each row last showed skips unchanged rows. (A 200 ms
  delay let the real thumbnails show for a moment when going between the
  home page and a song.) Rows with no text get `--cd-initials-image:
  none`, so they don't inherit the playing song's image from `<html>`. Turning the
  setting off disconnects the observer and removes the marks and images.
- `css/youtube-music.css` pushes the real image out of the `img` box
  (`object-position: -100000px 0`) and paints the SVG as the `img`'s
  background (`center / cover`, navy fill). The page's layout and the
  thumbnail sizes are never changed. (A `::after` overlay with size
  container queries was tried first and showed nothing in the live page.)
  Artwork the script hasn't marked yet is pushed out and navy too
  (background color only), so a just-added row never shows its real image.
  `opacity: 1`: YouTube Music keeps an `img` hidden until it has loaded.

### 5.12 YouTube Music: Hide YouTube's other rows, collapsible rows

The home page keeps only **Listen again**, **Song mixes** and the related rows
(5.13). Everything else YouTube puts there ("The holiday season",
"Throwbacks", "Listen together", "New releases", the "Tell us which artists
you like" box, ...) is hidden, and no more rows are loaded on scroll.

- Setting: `ytmHideMixes` (boolean, default on; the key predates the wider
  meaning).
- Home page only (`location.pathname === "/"`); the visible
  `ytmusic-section-list-renderer > #contents`.
- Kept rows: Listen again is the `ytmusic-carousel-shelf-renderer` titled
  "Listen again" (English UI only); Song mixes is the first other one
  whose `#items` are `ytmusic-responsive-list-item-renderer` (song rows).
  They get `data-cd-keep="<lower-cased title>"`; every other child of
  `#contents` except `#cd-related` gets `data-cd-hide`, and the section list
  `data-cd-trim`. With `html[data-cd-hide-mixes]`, `[data-cd-hide]` and
  `[data-cd-trim] > #continuations` are `display: none` (hiding the
  continuation spinner stops YouTube Music fetching more rows that would
  only be hidden). The section list is only marked once Song mixes is
  there: for new listeners it arrives in a later batch, and trimming
  before then left the home page empty. Marks are recomputed on every scan and removed off the
  home page, except while the Now Playing page is open (`/watch`): it
  slides up over the home page, which stays underneath, and un-marking it
  then made YouTube's layout (full-size Listen again, hidden rows) flash
  during the slide up and down. On `/watch` the home page is left as it
  is.
- **Collapsing** (works whether or not the setting is on): clicking the
  title of a kept row or a related row (capture-phase `click` listener on
  `window`, `preventDefault` + `stopPropagation`, so a title that is a link
  doesn't navigate) toggles its key in `ytmCollapsed` (array, default
  empty, kept across reloads): a kept row's lower-cased title, or a related
  row's position (`related 1`–`related 3`, since their titles change).
  Collapsed rows get `data-cd-collapsed`: a kept row hides its
  `ytmusic-carousel` and arrow buttons, a related row its grid. A chevron
  after each title (CSS borders) points down when open, right when
  collapsed. Related row titles are
  `role="button"` with `tabindex="0"`; Enter/Space toggles them.
- **Listen again with initials on** (5.11): laid out like Song mixes:
  `#items` becomes a grid of 4 rows × 48 px flowing in columns
  (`--cd-col`, set by the script: as wide as one Song mixes row, like the
  related rows (5.13), so 300 px and three side by side on a desktop
  window, one full-width column on phones; a third of the width squeezed
  all three onto a phone screen with unreadable titles), and each `ytmusic-two-row-item-renderer` a 48 px row: 48 px
  image box (the card's `padding-top: 100%` square trick is removed), title
  and subtitle on one line each. The initials are painted on the
  `.image-wrapper` (its `img` stays hidden until loaded, so painting the
  `img` showed nothing) from the card's `--cd-initials-image`: title
  initials and, when the subtitle links an artist, artist initials below.

### 5.13 YouTube Music: Related rows

Adds three rows below Song mixes, one for each of three different kinds of
music in Song mixes. Each row is a "MORE LIKE" strapline, a title naming
the kind by its artists ("Ella Langley, Brenda Lee & Morgan Wallen") and a
3×3 grid of related songs styled like Song mixes (48 px thumbnail, title,
byline). Each song links to `/watch?v=<id>&list=RDAMVM<id>` (its radio,
like Song mixes); this is a normal link, so it loads the page.

(Replaces genre rows built from YouTube Music's "Moods & genres" pages,
which matched poorly: a song has no genre, and genre pages only list a few
popular artists.)

- Setting: `ytmRelatedRows` (boolean, **default off**), in
  `ytm-settings.js`. **Opt-in with consent**: ticking it on the settings
  page first calls `permissions.request({ data_collection:
  ["websiteContent"] })` (`YTM_RELATED_CONSENT`, the first call in the
  click handler) and only saves `true` if granted. Unticking saves `false`
  and calls `permissions.remove` for it. The checkbox shows on only when
  the setting is on *and* the permission is held. `background.js` turns
  the setting off if the permission is removed (about:addons) or missing
  at startup, since content scripts can't check permissions.
- **Seeds**: the Song mixes songs (`#items >
  ytmusic-responsive-list-item-renderer`): video ID from the `watch?v=`
  link, artist names and channel IDs from `.secondary-flex-columns
  a[href*="channel/UC"]`. Song mixes fills in over a moment, so this waits
  until the count has held for a second.
- **Radios**: for each seed, YouTube Music's radio for that song (what the
  player queues after it, ~40 songs): `POST
  https://music.youtube.com/youtubei/v1/next` with `videoId`, `playlistId:
  "RDAMVM<id>"`, `isAudioOnly: true`, client `WEB_REMIX` with the page's
  `INNERTUBE_CLIENT_VERSION`, `hl: "en"`, `gl: "US"`, `credentials: "omit"`
  (signed out). From `playlistPanelRenderer.contents[]
  .playlistPanelVideoRenderer`: video ID, title, byline, artist channel IDs
  (byline runs linking to `UC…`), a ≥120 px thumbnail. 8 at a time (~4 s
  for 20 songs); a failed request is tried once more after 1 s. Cached per
  video ID in `storage.local` `ytmRadioCache` for 24 hours, read once and
  written once per batch (expired entries dropped); per-song reads and
  writes of the whole cache were slow on phones.
- **Grouping** (k-medoids, k = 3): a seed's profile is the set of artist
  channel IDs in its radio (plus its own artists); two seeds' similarity is
  the Jaccard index of their profiles. Starting centres are farthest-first
  (the seed most like all others, then each next seed least like the chosen
  centres); every seed joins its most similar centre, each centre moves to
  its group's most typical seed, repeated until stable (≤10 rounds).
  Groups are ordered biggest first.
- **Row songs**: across a group's radios, each song scores `1 / (1 + i/10)`
  per appearance at queue position `i`. Highest first, skipping Song mixes
  songs, songs already in an earlier row (by ID or title + artist) and a
  third song by the same artist; 9 picked at random from the best 15, so
  reloads vary. Title: the group's three most frequent artist names. On
  phones Song mixes doesn't link its artists, so a seed with none takes
  its names and channel IDs from its own entry in its radio (radio songs
  carry `artists`, the linked byline names).
- **Layout**: columns of 3 songs filled top to bottom
  (`grid-auto-flow: column`), each as wide as one of Song mixes' own rows
  (`--cd-col-width`, measured, capped at the grid's width): 300 px, three
  side by side, on a desktop window; one full-width column on phones (title
  24 px under 616 px). Screen-width media queries alone squeezed all three
  columns onto one phone screen in Firefox for Android; they remain only as
  the fallback before Song mixes has been measured (3 columns over 900 px,
  2 down to 616 px, else 1). The grid scrolls sideways, snapping to
  columns, and the header has ‹ › buttons like Song mixes (scroll by as many
  whole columns as are in view); they show only when the columns don't all
  fit, each disabled at its end (`data-cd-scrolls`).
- Worked out once per page load; logged with `console.info` ("related rows
  from Song mixes: … (n songs)"). If no row comes out (every radio failed),
  tried again a minute later, up to twice.
- Closing the Now Playing page back to the home page changes only
  attributes and the URL, so the script also watches `player-page-open`,
  `player-ui-state` and `player-page-ui-state` and checks the path every
  500 ms; before, the rows often didn't come back until something else on
  the page changed.
- Page: `#cd-related` goes after Song mixes (else after Listen again, else
  first), lined up with that row's header (`#header-group`, still visible
  when collapsed) through `--cd-inset-left/right`. Built with DOM APIs
  (`textContent`, no HTML strings); removed off the home page or when the
  setting is off. Song links carry `data-cd-song` and
  `--cd-initials-image`, so 5.11 applies.
- A radio that fails to load is skipped (`console.warn`); its song is left
  out of the grouping.
- Content scripts share one global scope with `content.js`, so
  `youtube-music.js` must not reuse its names (`apply` once replaced the
  wallpaper code).

### 5.14 YouTube Music: Poor reception

For phones on a weak connection. "Hide music videos" (5.10) only hides the
video, which still downloads; this plays the Song (audio-only) version
instead. The one setting that changes playback.

- Setting: `browser.storage.local` key `ytmPoorReception` (boolean, default
  **off**).
- Whenever `ytmusic-av-toggle` is in Video mode
  (`is-video-playback-mode-selected="true"`) and has
  `audio-only-playback-available`, the script clicks its `.song-button`, at
  most once a second. It is left alone while `toggle-disabled` (ads, signed
  out). While the setting is on, songs can't be switched back to Video.
- Runs straight from the `MutationObserver`, not the next frame: no frames
  are drawn with the screen off, and songs still change then.
- **Playback log**: `storage.local` `ytmPlaybackLog`, the last 20 songs:
  `time`, `title`, `startSecs` (from the end of the previous song, or from
  loading if it was skipped), `stalls`, `stallSecs`, `song` (played as
  Song). Measured from the `<video>`'s `loadstart`, `playing`, `waiting`
  and `ended` events; ads are not counted. Logged only while the setting is
  on, never sent anywhere, and kept when it is turned off. The settings
  page shows a summary under the option, updated live.

## 6. Behavior Requirements

| ID   | Requirement                                                                                     |
| ---- | ----------------------------------------------------------------------------------------------- |
| R1   | The wallpaper is visible on every dedicated site and on standard HTML pages elsewhere.           |
| R1a  | Light pages are shown in dark mode; photos, video, and the wallpaper are not inverted.           |
| R2   | The wallpaper stays applied after in-app (SPA) navigation without a reload.                      |
| R3   | The wallpaper is fixed; it does not scroll with content.                                        |
| R4   | The wallpaper covers the full viewport at any window size, without stretching (`cover`).         |
| R5   | No flash of the default image when a custom image is set. Generic mode never paints a wrong background color (a light page may show white until it has parsed). |
| R6   | Playback, search, email, controls, and navigation work exactly as without the extension.        |
| R7   | The extension makes no network requests, except signed-out "Related rows" requests to `music.youtube.com`, which only happen after the user opts in and grants the optional "website content" data collection permission. |
| R8   | Iframes, non-HTML documents, and browser-protected pages are never changed.                       |
| R9   | The toolbar button opens the settings page (or focuses it if already open).                       |
| R10  | Dropping or choosing a valid image replaces the wallpaper on all open tabs within ~1 s, without a reload. |
| R11  | Only one custom image is stored; a new upload overwrites the previous one.                       |
| R12  | Invalid files (wrong type, too large, corrupt) show an error and leave the current wallpaper unchanged. |
| R13  | The custom image survives browser restarts.                                                     |
| R14  | Disabling the extension fully restores each site's original look. Removing it also deletes the stored image. |
| R15  | Text contrast stays readable (target WCAG AA, 4.5:1, for main body text over tinted surfaces).   |
| R16  | With "Hide music videos" on, YouTube Music's Now Playing page shows no video or album art and the queue fills the width; playback continues. On phones, upright or sideways, starting a song opens Up next. Toggling it updates open tabs without a reload. |
| R17  | With "Initials instead of thumbnails" on, the song playing and song rows (queue, search, playlists, albums) show title and artist initials instead of thumbnails, updating when songs change; so do album, artist and playlist images, page covers and banners. |
| R18  | With "Hide YouTube's other rows" on, the home page shows only Listen again, Song mixes and the related rows, and loads no more rows on scroll. Clicking any of their titles collapses/expands it, and that survives a reload. |
| R19  | With "Related rows" on, the home page shows three 3×3 rows below Song mixes, each of songs related to a different kind of music in Song mixes; songs play when clicked. |
| R20  | With "Poor reception" on and signed in, songs that have a Song version play as Song, not Video; the settings page shows start times and stalls for the last 20 songs. The log never leaves the device. |

## 7. Testing

Manual test pass in Firefox (load via `about:debugging` → *This Firefox* →
*Load Temporary Add-on* → select `manifest.json`). Temporary add-ons lose
`storage.local` data on unload; use `npx web-ext run` with a persistent
profile to test R13.

**YouTube**

1. Visit Home, Subscriptions, Shorts, You, a search, a channel, a playlist,
   and a video. The wallpaper shows everywhere; the player stays black.
2. Try theater mode, fullscreen, and the miniplayer.
3. Open the three-dot menu, account menu, Share, "Save to playlist". They
   are opaque and readable.
4. Switch YouTube to light theme. Text stays readable.

**YouTube Music**

5. Visit Home, Explore, Library, a search, an artist, an album, a playlist.
6. Play a song and open Now Playing (Song and Video modes).
7. Open a track menu and "Save to playlist". They are opaque.
7a. Turn on "Hide music videos" on the settings page with a song playing on
    Now Playing. The video/album art disappears at once, the queue fills the
    width, audio keeps playing. Switch Up next / Lyrics / Related tabs,
    navigate to another page and back, reload: it stays hidden. Turn it off:
    the original layout returns without a reload.
7b. Turn on "Initials instead of thumbnails" (off by default): the player bar,
    the Now Playing art (with "Hide music videos" off), every queue row and
    the song/video rows of a search show title initials over artist
    initials, and artist, album and playlist rows and cards, album and
    playlist covers and artist banners show theirs. Skip
    songs and scroll the queue: initials update. Turn it off: the real
    thumbnails return without a reload.
7c. Fresh profile, defaults: the home page shows Song mixes (it arrives in
    a later batch for new listeners) and nothing else from YouTube; no
    related rows and no requests to `youtubei/v1/next`. On the settings page
    tick "Related rows": Firefox asks to share website content. Decline: it
    stays off. Allow: three "More like …" rows appear below Song mixes, each
    fitting a different part of Song mixes (console: "related rows from Song
    mixes"), sharing no songs with Song mixes or each other. Revoke the
    permission in about:addons: the setting turns off. Signed in: Listen
    again shows 48 px initials in the Song mixes layout. Click a song: it
    plays with its radio queue. Click "Song mixes" and a related row's
    title: they collapse; reload: still collapsed. Open and close Up next
    from the player bar: the home page doesn't flash YouTube's layout.
7d. Firefox for Android (or a desktop window about 400 px wide), with
    initials and related rows on: each "More like" row shows one column of
    3 songs at a time, as wide as a Song mixes row, and › moves one column.
    Start a song from Song mixes and from a related row: Up next opens
    straight away (the full player doesn't show first); tapping the mini
    player opens the full player and stays there. Close Now Playing: the
    related rows are back below Song mixes at once. Going between home and
    a song, no real thumbnail shows before its initials (including the mini
    player). A "(feat. …)" or "[…]" in a title isn't in its initials.
7e. Signed in, turn on "Poor reception" (off by default) and play a music
    video: it switches to Song. Play a few more songs: the settings page
    shows their start times and stalls. Turn it off: songs can be switched
    to Video again.

**Generic mode and forced dark**

8. Gmail: inbox, an email with images, Compose, account menu. Everything is
   dark and readable; photos and avatars look normal.
9. Google Search: home page, results, Images tab, a video result. The search
   box and dropdown are dark; thumbnails look normal.
10. A light site with a fixed/sticky header: the header stays in place while
    scrolling.
11. Play an embedded video and make it fullscreen. It isn't inverted.
12. A site that's already dark (e.g. GitHub in dark mode): not inverted; the
    wallpaper shows with a tint in the site's own color.
12a. Google results: the box around each result and the result chips show
    the wallpaper; the search suggestion dropdown stays opaque.
12b. Sites with a white header or sidebar (on a light or dark page) and a
    dark-colored nav bar on a light page: every bar ends up dark, translucent
    and blurred, with light text and buttons; logos and avatars look normal;
    dropdown menus open in the right place.
13. Visit a range of sites: a light news site, a dark site (e.g. GitHub in
    dark mode), Wikipedia, Reddit, a docs site, a web app (e.g. Google
    Docs). The wallpaper shows where the page background was; cards, images,
    sticky headers, and menus keep their look; text stays readable.
14. On an infinite-scroll page, scroll a long way. New content keeps the
    effect and scrolling stays smooth.
15. Open a direct image URL and a `.txt` file URL. They are unchanged.
16. A page with an embedded YouTube video: the embed itself is unchanged.

**Settings page**

17. Click the toolbar button. The settings page opens. Click again; the same
    tab is focused.
18. Drag a JPEG from the file manager onto the drop zone. After the drop, the
    preview and every open tab switch to the new image.
19. Drop a second image. It replaces the first everywhere.
20. Click the drop zone and pick a PNG through the file picker.
21. Drop a `.gif`, a `.txt`, and a file over 20 MB. Each shows an error.
22. Drop a file outside the drop zone. Firefox does not navigate away.
23. Restart Firefox (persistent profile). The custom image is still in use.

**Cleanup**

24. DevTools Network tab: no requests from the extension origin other than
    the local default image.
25. Disable the extension and reload each site. The original look comes back.

Optional: `npx web-ext lint --ignore-files spec.md privacy.md`.

## 8. Packaging & Distribution

- Source lives at <https://github.com/PocketStudiosLLC/Firefox-Custom-Display>.
- Published on AMO as a new listing under the new developer account. The
  `gecko.id` must not be changed after the first submission.
- Build with `npx web-ext build` (`web-ext-config.mjs` leaves out amo-listing/, spec.md, privacy.md and thumbnail.png) →
  `web-ext-artifacts/custom_display-3.1.3.zip`.
- For permanent install outside AMO, the add-on must be signed (via AMO
  unlisted submission) or used in Firefox Developer Edition/Nightly with
  `xpinstall.signatures.required = false`.

## 9. Future Ideas

- More YouTube / YouTube Music options on the settings page (e.g. a switch to
  turn the wallpaper off on non-YouTube sites).

- Per-site wallpapers and per-site on/off toggles (e.g. to turn generic
  mode off on a site where it misbehaves).
- A "Reset to default" button.
- Sliders for dim/blur strength on the settings page.
- Dedicated stylesheets for more sites where generic mode falls short.
- Remember per-site light/dark detection to avoid the brief white flash.
- A toggle to turn forced dark mode off.
- Paste an image from the clipboard on the settings page.
- Animated (GIF/WebP) wallpapers.
