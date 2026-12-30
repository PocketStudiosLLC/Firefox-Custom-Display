// YouTube Music options (defaults in ytm-settings.js). Playback,
// audio and the Song/Video switch are never changed.
//
// - "Hide music videos" (ytmHideVideo): sets [data-cd-hide-video] on <html>;
//   css/youtube-music.css hides the video / album-art pane on the Now Playing
//   page and widens the queue.
// - "Initials instead of thumbnails" (ytmInitialsThumb): sets
//   [data-cd-initials] on <html>, marks everything with artwork (songs,
//   albums, artists, playlists, page covers and banners) [data-cd-song], and
//   puts an SVG of its initials in --cd-initials-image on it (on <html>
//   for the song playing). Line 1: first letter of each word of the
//   title; line 2: of the artist/channel. css/youtube-music.css shows
//   it in place of the image.
// - "Hide YouTube's other rows" (ytmHideMixes): the home page keeps only
//   Listen again, Song mixes and the related rows. Kept rows are marked
//   [data-cd-keep], everything else [data-cd-hide], and the section list
//   [data-cd-trim] (stops it loading more rows); css/youtube-music.css hides
//   them while [data-cd-hide-mixes] is on <html>.
// - "Related rows" (ytmRelatedRows): on the home page, below Song mixes,
//   three 3x3 song grids for three different kinds of song in Song mixes.
//   Each Song mixes song's radio is fetched from YouTube Music's own API
//   (music.youtube.com only, signed out, cached); songs whose radios share
//   artists are grouped, and each group's row shows the songs its radios
//   have most in common.
// - Clicking the title of Listen again, Song mixes or a related row
//   collapses it (ytmCollapsed).
// - "Poor reception" (ytmPoorReception): switches every song to its Song
//   (audio-only) version, so no video is downloaded, and logs how long each
//   song took to start and how long it stalled (ytmPlaybackLog, shown on the
//   settings page). The one setting that changes playback; opt-in.
//
// Content scripts on a page share one global scope: don't reuse content.js's
// names (DEFAULT_URL, defaultDataUrl, loadDefault, apply).
const root = document.documentElement;
let settings = { ...YTM_DEFAULTS };

const text = (el, selector) => el?.querySelector(selector)?.textContent.trim() || "";
const firstPart = (byline) => byline.split(/\s*•\s*/)[0];
const isHome = () => location.pathname === "/";
// The Now Playing page (opened from the player bar) slides up over whatever
// page was showing; the URL changes to /watch but that page stays put.
const isPlayerPage = () => location.pathname === "/watch";

/* ---------- Initials ---------- */

// "Taylor Swift" -> "TS". Takes the first letter or digit of each word; lone
// symbols like "&" or "-" are skipped. Bracketed parts ("(feat. X)",
// "[Live]", or an unclosed "(feat. X" cut off by the page) are left out,
// unless that leaves nothing.
const BRACKETS = /[(\[{][^)\]}]*(?:[)\]}]|$)/g;

function initials(str) {
  const bare = str.replace(BRACKETS, " ").trim();
  return (bare || str)
    .split(/\s+/)
    .map((word) => (word.match(/[\p{L}\p{N}]/u) || [""])[0])
    .join("")
    .toLocaleUpperCase();
}

const escapeXml = (str) =>
  str.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

// Square SVG, navy background, lavender text. The font shrinks so the
// longest line fits in 92% of the width.
function initialsImage(lines) {
  const longest = Math.max(...lines.map((line) => [...line].length));
  const size = Math.min(28, 92 / (longest * 0.66));
  const gap = size * 1.15;
  const top = 50 - (gap * (lines.length - 1)) / 2;
  const body = lines
    .map((line, i) => `<text x="50" y="${top + i * gap}">${escapeXml(line)}</text>`)
    .join("");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">` +
    `<rect width="100" height="100" fill="#1F1D3A"/>` +
    `<g fill="#8B85FF" font-family="system-ui, sans-serif" font-weight="500" ` +
    `font-size="${size}" text-anchor="middle" dominant-baseline="central">` +
    `${body}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// Line 1: the song title's initials; line 2: the artist's.
const songLines = (artist, title) => [initials(title), initials(artist)].filter(Boolean);

// Everything whose artwork gets initials: how to find the title and the
// artist/channel. Without an artist link (artists, playlists) only the
// title's initials show.
const CHANNEL_LINK = 'a[href*="channel/"]';
const ROWS = [
  {
    // Queue on the Now Playing page (Up next).
    selector: "ytmusic-player-queue-item",
    title: (row) => text(row, ".song-title"),
    artist: (row) => firstPart(text(row, ".byline")),
  },
  {
    // Rows in search results, playlists, albums, artist pages, charts,
    // history, home shelves: songs, and also artists, albums and playlists.
    selector: "ytmusic-responsive-list-item-renderer",
    title: (row) => text(row, ".title-column .title") || text(row, ".title"),
    artist: (row) => text(row, `.secondary-flex-columns ${CHANNEL_LINK}`),
  },
  {
    // Phones: the mini player (the song playing). Its byline is "Artist •
    // Album" like the player bar's.
    selector: "ytmusic-track-info",
    title: (row) => text(row, ".ytmusicTrackInfoTitle"),
    artist: (row) => firstPart(text(row, ".ytmusicTrackInfoByline")),
  },
  {
    // Cards: albums, singles, videos, playlists, artists, Listen again.
    selector: "ytmusic-two-row-item-renderer",
    title: (row) => text(row, ".title"),
    artist: (row) => text(row, `.subtitle ${CHANNEL_LINK}`),
  },
  {
    // Podcast episodes.
    selector: "ytmusic-multi-row-list-item-renderer",
    title: (row) => text(row, ".title"),
    artist: () => "",
  },
  {
    // Search: the top result, and the banner behind it. (The rows inside it
    // are marked on their own.)
    selector: "ytmusic-card-shelf-renderer",
    title: (row) => text(row, ".main-card-container .title"),
    artist: (row) => text(row, `.main-card-container .subtitle ${CHANNEL_LINK}`),
  },
  {
    // Page headers: an artist's banner, an album's or playlist's cover.
    selector:
      "ytmusic-immersive-header-renderer, ytmusic-visual-header-renderer, " +
      "ytmusic-responsive-header-renderer, ytmusic-detail-header-renderer",
    title: (row) => text(row, ".title") || text(row, "h1"),
    artist: (row) => text(row, `.strapline ${CHANNEL_LINK}`) || text(row, `.subtitle ${CHANNEL_LINK}`),
  },
];

// Artwork in anything not listed above (dialogs, new kinds of row): the
// closest element around it with a title, as long as it holds no other
// artwork (then the title would be a whole list's).
const ART = "ytmusic-thumbnail-renderer, ytmusic-fullbleed-thumbnail-renderer";

function titledParent(art) {
  for (let node = art.parentElement; node && node !== document.body; node = node.parentElement) {
    if (node.querySelectorAll(ART).length > 1) return null;
    if (text(node, ".title, #title")) return node;
  }
  return null;
}

// Last initials drawn for each element, so unchanged rows aren't redrawn.
let drawn = new WeakMap();

function setImage(el, lines) {
  const key = lines.join("\n");
  if (drawn.get(el) === key) return;
  drawn.set(el, key);
  if (lines.length) {
    el.style.setProperty("--cd-initials-image", initialsImage(lines));
  } else {
    // "none", not removed: a row would otherwise inherit the playing song's
    // image from <html>.
    el.style.setProperty("--cd-initials-image", "none");
  }
}

function updateInitials() {
  // The player bar shows the current song. Its byline is "Artist • Album •
  // Year" for songs and "Channel • Views • Likes" for videos. Its image is set
  // on <html> because the Now Playing art (ytmusic-player) is outside the bar.
  const info = document.querySelector("ytmusic-player-bar .content-info-wrapper");
  setImage(root, songLines(firstPart(text(info, ".byline")), text(info, ".title")));

  for (const kind of ROWS) {
    for (const row of document.querySelectorAll(kind.selector)) {
      row.setAttribute("data-cd-song", "");
      setImage(row, songLines(kind.artist(row), kind.title(row)));
    }
  }
  const known = ROWS.map((kind) => kind.selector).join(", ");
  for (const art of document.querySelectorAll(ART)) {
    if (art.closest(known)) continue;
    const row = titledParent(art);
    if (!row) continue;
    row.setAttribute("data-cd-song", "");
    setImage(row, songLines("", text(row, ".title, #title")));
  }
}

function clearInitials() {
  drawn = new WeakMap();
  root.style.removeProperty("--cd-initials-image");
  // Related-row songs (.cd-song) keep theirs; CSS only shows it while on.
  for (const row of document.querySelectorAll("[data-cd-song]:not(.cd-song)")) {
    row.removeAttribute("data-cd-song");
    row.style.removeProperty("--cd-initials-image");
  }
}

/* ---------- Home page rows ---------- */

// The home page's list of shelves (the visible one; YouTube Music keeps
// other pages' lists around, hidden).
function homeShelves() {
  for (const list of document.querySelectorAll("ytmusic-section-list-renderer > #contents")) {
    if (list.offsetParent !== null) return list;
  }
  return null;
}

const shelfTitle = (shelf) =>
  text(shelf, "ytmusic-carousel-shelf-basic-header-renderer .title").toLowerCase();

// Listen again by its title; Song mixes as the first other shelf of song
// rows (its title varies: "Song mixes", "Quick picks").
function findKept(shelves) {
  const all = [...shelves.querySelectorAll(":scope > ytmusic-carousel-shelf-renderer")];
  const listenAgain = all.find((shelf) => shelfTitle(shelf) === "listen again");
  const songMixes = all.find(
    (shelf) =>
      shelf !== listenAgain &&
      shelf.querySelector("#items > ytmusic-responsive-list-item-renderer")
  );
  return { listenAgain, songMixes };
}

function markHome(shelves, kept) {
  const keep = new Set([kept.listenAgain, kept.songMixes].filter(Boolean));
  for (const child of shelves.children) {
    if (child.id === "cd-related") continue;
    const isKept = keep.has(child);
    if (isKept) child.setAttribute("data-cd-keep", shelfTitle(child));
    else child.removeAttribute("data-cd-keep");
    child.toggleAttribute("data-cd-hide", !isKept);
    if (isKept) {
      child.toggleAttribute("data-cd-collapsed", settings.ytmCollapsed.includes(shelfTitle(child)));
    }
  }
  // Stop YouTube Music loading more rows (they'd only be hidden), but only
  // once Song mixes is here: for new listeners it comes in a later batch.
  shelves.parentElement.toggleAttribute("data-cd-trim", !!kept.songMixes);
}

function unmarkHome() {
  for (const node of document.querySelectorAll("[data-cd-hide], [data-cd-keep], [data-cd-trim]")) {
    node.removeAttribute("data-cd-hide");
    node.removeAttribute("data-cd-keep");
    node.removeAttribute("data-cd-trim");
    node.removeAttribute("data-cd-collapsed");
  }
}

// Collapsing: clicking a kept row's title or a related row's title. Runs before the
// page's own handlers (capture) so a title that is a link doesn't navigate.
function toggleCollapsed(key) {
  // Updated here too, not just via storage.onChanged, so quick clicks build
  // on each other.
  settings.ytmCollapsed = settings.ytmCollapsed.includes(key)
    ? settings.ytmCollapsed.filter((k) => k !== key)
    : [...settings.ytmCollapsed, key];
  browser.storage.local.set({ ytmCollapsed: settings.ytmCollapsed });
  scheduleUpdate();
}

window.addEventListener(
  "click",
  (event) => {
    if (!isHome()) return;
    const title = event.target.closest?.(
      "[data-cd-keep] ytmusic-carousel-shelf-basic-header-renderer .title, .cd-related-title"
    );
    if (!title) return;
    event.preventDefault();
    event.stopPropagation();
    const shelf = title.closest("[data-cd-keep], .cd-related-shelf");
    toggleCollapsed(shelf.getAttribute("data-cd-keep") ?? shelf.dataset.key);
  },
  true
);

/* ---------- Related rows: data ---------- */

const API = "https://music.youtube.com/youtubei/v1/next?prettyPrint=false";
const CACHE_KEY = "ytmRadioCache";
const CACHE_MS = 24 * 60 * 60 * 1000;
const ROW_COUNT = 3;
const ROW_SONGS = 9;

// The page's client version, so requests look like the page's own. Read
// through wrappedJSObject (the page's window); falls back to a fixed one.
function clientVersion() {
  try {
    const v = window.wrappedJSObject.ytcfg.get("INNERTUBE_CLIENT_VERSION");
    if (typeof v === "string" && v) return v;
  } catch {}
  return "1.20251201.01.00";
}

// Every object in a JSON tree with the given key.
function* findAll(node, key) {
  if (!node || typeof node !== "object") return;
  if (key in node) yield node[key];
  for (const value of Object.values(node)) yield* findAll(value, key);
}

const runsText = (runs) => (runs || []).map((r) => r.text).join("");

// A song's radio (what YouTube Music queues after it, ~40 related songs),
// from the same API the player uses. Signed out (credentials: "omit").
async function fetchRadio(videoId) {
  const response = await fetch(API, {
    method: "POST",
    credentials: "omit",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      context: { client: { clientName: "WEB_REMIX", clientVersion: clientVersion(), hl: "en", gl: "US" } },
      videoId,
      playlistId: `RDAMVM${videoId}`,
      isAudioOnly: true,
    }),
  });
  if (!response.ok) throw new Error(`YouTube Music API: HTTP ${response.status}`);
  const panel = findAll(await response.json(), "playlistPanelRenderer").next().value;
  const songs = [];
  for (const item of panel?.contents || []) {
    const r = item.playlistPanelVideoRenderer;
    if (!r?.videoId) continue;
    const byline = r.longBylineText?.runs || [];
    const artistRuns = byline.filter((run) =>
      run.navigationEndpoint?.browseEndpoint?.browseId?.startsWith("UC")
    );
    const thumbs = r.thumbnail?.thumbnails || [];
    songs.push({
      videoId: r.videoId,
      title: runsText(r.title?.runs),
      artist: artistRuns.map((run) => run.text).join(", ") || firstPart(runsText(byline)),
      artists: artistRuns.map((run) => run.text),
      artistIds: artistRuns.map((run) => run.navigationEndpoint.browseEndpoint.browseId),
      subtitle: runsText(byline),
      thumb: (thumbs.find((t) => t.width >= 120) || thumbs[thumbs.length - 1])?.url || "",
    });
  }
  return songs;
}

// Loads every seed's radio into seed.radio ([] if it failed), 8 at a time
// to go easy on YouTube Music. A failed request is tried once more after a
// second. Radios are cached in storage.local for 24 hours ({ videoId:
// {time, value} }); the cache is read once and written once per batch
// (dropping expired entries), which matters on phones, where reading and
// writing it per song was slow.
async function loadRadios(seeds) {
  const { [CACHE_KEY]: cache = {} } = await browser.storage.local.get(CACHE_KEY).catch(() => ({}));
  const now = Date.now();
  for (const [id, entry] of Object.entries(cache)) {
    if (now - entry.time >= CACHE_MS) delete cache[id];
  }
  const queue = seeds.filter((seed) => {
    seed.radio = cache[seed.videoId]?.value || null;
    return !seed.radio;
  });
  const missing = queue.length;
  const worker = async () => {
    while (queue.length) {
      const seed = queue.shift();
      for (let attempt = 1; !seed.radio; attempt++) {
        try {
          seed.radio = await fetchRadio(seed.videoId);
          cache[seed.videoId] = { time: Date.now(), value: seed.radio };
        } catch (err) {
          if (attempt === 2) {
            console.warn("Custom Display: couldn't load a song's radio.", err);
            seed.radio = [];
          } else {
            await new Promise((resolve) => setTimeout(resolve, 1000));
          }
        }
      }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  if (missing) await browser.storage.local.set({ [CACHE_KEY]: cache }).catch(() => {});
}

// Earlier versions' genre caches, no longer used.
browser.storage.local.remove(["ytmGenreCache", "ytmGenreData"]).catch(() => {});

/* ---------- Related rows: grouping ---------- */

// Song mixes songs: video ID, artist names and channel IDs, from the page.
function songMixesSeeds(songMixes) {
  const seeds = [];
  for (const row of songMixes.querySelectorAll("#items > ytmusic-responsive-list-item-renderer")) {
    const href = row.querySelector('a[href*="watch?v="]')?.getAttribute("href") || "";
    const videoId = href.match(/[?&]v=([\w-]{11})/)?.[1];
    if (!videoId || seeds.some((s) => s.videoId === videoId)) continue;
    const links = [...row.querySelectorAll('.secondary-flex-columns a[href*="channel/UC"]')];
    seeds.push({
      videoId,
      artists: links.map((a) => a.textContent.trim()).filter(Boolean),
      artistIds: links.map((a) => a.getAttribute("href").match(/channel\/(UC[\w-]+)/)?.[1]),
    });
  }
  return seeds;
}

function similarity(a, b) {
  let shared = 0;
  for (const id of a) if (b.has(id)) shared++;
  return shared / (a.size + b.size - shared || 1);
}

// Splits the Song mixes songs into ROW_COUNT groups that sound different:
// two songs are alike when their radios share artists. Group centres are
// picked farthest-first (the first is the song most like all the others),
// every other song joins the centre it's most like, and the biggest group
// comes first.
function groupSeeds(seeds) {
  const sims = seeds.map((a) => seeds.map((b) => similarity(a.radioArtists, b.radioArtists)));
  const total = (i) => sims[i].reduce((sum, v) => sum + v, 0);
  const centres = [seeds.map((_, i) => i).sort((i, j) => total(j) - total(i))[0]];
  while (centres.length < Math.min(ROW_COUNT, seeds.length)) {
    let best = -1;
    let bestScore = Infinity;
    seeds.forEach((_, i) => {
      if (centres.includes(i)) return;
      const score = Math.max(...centres.map((c) => sims[i][c]));
      if (score < bestScore) [best, bestScore] = [i, score];
    });
    centres.push(best);
  }
  // Assign every song to its closest centre, then move each centre to its
  // group's most typical song, and repeat until nothing changes (k-medoids).
  let members = [];
  for (let round = 0; round < 10; round++) {
    members = centres.map((c) => [c]);
    seeds.forEach((_, i) => {
      if (centres.includes(i)) return;
      let best = 0;
      centres.forEach((c, k) => {
        if (sims[i][c] > sims[i][centres[best]]) best = k;
      });
      members[best].push(i);
    });
    const next = members.map((group) =>
      group.reduce((best, i) => {
        const sum = (j) => group.reduce((s, k) => s + sims[j][k], 0);
        return sum(i) > sum(best) ? i : best;
      })
    );
    if (next.every((c, k) => c === centres[k])) break;
    centres.splice(0, centres.length, ...next);
  }
  const groups = members.map((group) => group.map((i) => seeds[i]));
  return groups.sort((a, b) => b.length - a.length);
}

function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// A group's row: the songs that come up most (and earliest) across its
// songs' radios, minus Song mixes and other rows' songs, at most 2 per
// artist; 9 picked at random from the best 15, so reloads vary.
function groupRow(group, used) {
  const scores = new Map();
  for (const seed of group) {
    seed.radio.forEach((song, i) => {
      const entry = scores.get(song.videoId) || { song, score: 0 };
      entry.score += 1 / (1 + i / 10);
      scores.set(song.videoId, entry);
    });
  }
  const perArtist = new Map();
  const best = [];
  for (const { song } of [...scores.values()].sort((a, b) => b.score - a.score)) {
    const key = `${song.title}|${song.artist}`.toLowerCase();
    const artistKey = (song.artistIds[0] || song.artist).toLowerCase();
    if (used.has(song.videoId) || used.has(key) || (perArtist.get(artistKey) || 0) >= 2) continue;
    perArtist.set(artistKey, (perArtist.get(artistKey) || 0) + 1);
    best.push(song);
    if (best.length === 15) break;
  }
  const songs = shuffle(best).slice(0, ROW_SONGS);
  for (const song of songs) {
    used.add(song.videoId);
    used.add(`${song.title}|${song.artist}`.toLowerCase());
  }
  // Titled after the group's most frequent artists.
  const counts = new Map();
  for (const seed of group) {
    for (const name of seed.artists) counts.set(name, (counts.get(name) || 0) + 1);
  }
  const names = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name).slice(0, 3);
  const title =
    names.length > 1 ? `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}` : names[0] || "your Song mixes";
  return { title, songs };
}

// Worked out once per page load, when Song mixes has loaded and every
// song's radio has loaded (or failed). null while loading.
let relatedRows = null;
let relatedStarted = false;
let relatedRetries = 0;
let seedCount = 0;
let seedCountSince = 0;

function chooseRows(songMixes) {
  if (relatedRows || relatedStarted || !songMixes) return relatedRows;
  const seeds = songMixesSeeds(songMixes);
  // Song mixes fills in over a moment: wait until its song count has held
  // for a second.
  if (seeds.length !== seedCount) {
    seedCount = seeds.length;
    seedCountSince = Date.now();
  }
  if (!seeds.length || Date.now() - seedCountSince < 1000) {
    setTimeout(scheduleUpdate, 1100);
    return null;
  }
  relatedStarted = true;
  (async () => {
    await loadRadios(seeds);
    for (const seed of seeds) {
      // On phones Song mixes doesn't link its artists: take them from the
      // song's own entry in its radio (normally the first).
      const self = seed.radio.find((s) => s.videoId === seed.videoId);
      if (!seed.artists.length && self) {
        seed.artists = self.artists?.length ? self.artists : [self.artist].filter(Boolean);
        seed.artistIds = self.artistIds;
      }
      seed.radioArtists = new Set([...seed.artistIds, ...seed.radio.flatMap((s) => s.artistIds)]);
    }
    const loaded = seeds.filter((s) => s.radio.length);
    const used = new Set(seeds.map((s) => s.videoId));
    const groups = loaded.length ? groupSeeds(loaded) : [];
    relatedRows = groups.map((group) => groupRow(group, used));
    relatedRows = relatedRows.filter((row) => row.songs.length);
    console.info(
      "Custom Display: related rows from Song mixes:",
      groups.map((g, i) => `${relatedRows[i]?.title} (${g.length} songs)`).join(" | ") || "none"
    );
    // Nothing came back (offline, or YouTube Music refused): try again in a
    // minute, up to twice.
    if (!relatedRows.length && relatedRetries < 2) {
      relatedRetries++;
      setTimeout(() => {
        relatedRows = null;
        relatedStarted = false;
        scheduleUpdate();
      }, 60000);
    }
    scheduleUpdate();
  })();
  return null;
}

/* ---------- Related rows: page ---------- */

function el(tag, className, textContent) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (textContent) node.textContent = textContent;
  return node;
}

function songItem(song) {
  const link = el("a", "cd-song");
  link.href = `/watch?v=${encodeURIComponent(song.videoId)}&list=RDAMVM${encodeURIComponent(song.videoId)}`;
  link.title = `${song.title} • ${song.artist}`;
  // Same initials markup as other song rows ([data-cd-song] .left-items img).
  link.setAttribute("data-cd-song", "");
  link.style.setProperty("--cd-initials-image", initialsImage(songLines(song.artist, song.title)));
  const thumb = el("span", "left-items");
  const img = el("img");
  img.src = song.thumb;
  img.alt = "";
  img.loading = "lazy";
  thumb.append(img);
  const info = el("span", "cd-song-text");
  info.append(el("span", "cd-song-title", song.title), el("span", "cd-song-subtitle", song.subtitle));
  link.append(thumb, info);
  return link;
}

// Collapse keys are by position ("related 1"), since titles change.
const rowKey = (i) => `related ${i + 1}`;

function buildRelated(rows) {
  const section = el("div", "cd-related");
  section.id = "cd-related";
  rows.forEach((row, i) => {
    const shelf = el("section", "cd-related-shelf");
    shelf.dataset.key = rowKey(i);
    const header = el("div", "cd-related-header");
    const heading = el("div", "cd-related-heading");
    const title = el("h2", "cd-related-title", row.title);
    title.setAttribute("role", "button");
    title.tabIndex = 0;
    heading.append(el("div", "cd-related-strapline", "More like"), title);
    const grid = el("div", "cd-related-grid");
    grid.append(...row.songs.map(songItem));
    // Like Song mixes: columns of 3 songs that scroll sideways when they
    // don't all fit (one column on phones), with arrows in the header.
    const nav = el("div", "cd-related-nav");
    for (const dir of [-1, 1]) {
      const button = el("button", dir < 0 ? "cd-related-prev" : "cd-related-next");
      button.type = "button";
      button.setAttribute("aria-label", dir < 0 ? "Previous" : "Next");
      // By as many whole columns as are in view (at least one).
      button.addEventListener("click", () => {
        const step = (grid.firstElementChild?.offsetWidth || grid.clientWidth) + 24;
        const columns = Math.max(1, Math.floor((grid.clientWidth + 24) / step));
        grid.scrollBy({ left: dir * columns * step, behavior: "smooth" });
      });
      nav.append(button);
    }
    grid.addEventListener("scroll", () => updateArrows(shelf), { passive: true });
    header.append(heading, nav);
    shelf.append(header, grid);
    section.append(shelf);
  });
  return section;
}

// Arrows: hidden when every column fits, each disabled at its end.
function updateArrows(shelf) {
  const grid = shelf.querySelector(".cd-related-grid");
  const max = grid.scrollWidth - grid.clientWidth;
  shelf.toggleAttribute("data-cd-scrolls", max > 1);
  shelf.querySelector(".cd-related-prev").disabled = grid.scrollLeft <= 1;
  shelf.querySelector(".cd-related-next").disabled = grid.scrollLeft >= max - 1;
}

function removeRelated() {
  document.getElementById("cd-related")?.remove();
}

function updateRelated(shelves, kept) {
  const rows = chooseRows(kept.songMixes);
  if (!rows) return; // still loading
  let section = document.getElementById("cd-related");
  if (!section) section = buildRelated(rows);

  // Below Song mixes, else below Listen again, else at the top.
  const anchor = kept.songMixes || kept.listenAgain;
  if (anchor ? anchor.nextElementSibling !== section : shelves.firstElementChild !== section) {
    if (anchor) anchor.after(section);
    else shelves.prepend(section);
  }
  setColumnWidth(section, kept.songMixes);
  for (const shelf of section.children) {
    shelf.toggleAttribute("data-cd-collapsed", settings.ytmCollapsed.includes(shelf.dataset.key));
    updateArrows(shelf);
  }
  // Lined up with the anchor shelf (its header, which stays visible when the
  // shelf is collapsed).
  const box = rowBox(anchor);
  if (box) {
    const from = shelves.getBoundingClientRect();
    section.style.setProperty("--cd-inset-left", `${Math.max(0, box.left - from.left)}px`);
    section.style.setProperty("--cd-inset-right", `${Math.max(0, from.right - box.right)}px`);
  }
}

// Columns as wide as Song mixes' own (one song row), so the related rows and
// Listen again (with initials) page the same way: one column at a time on
// phones, three on wide screens. Measured rather than worked out from the
// width (a third of it), which on phones squeezed every column onto one
// screen with unreadable titles. Song mixes' rows have no width while it's
// collapsed: then the last width is kept, or until there is one, the
// columns follow the available width (3 over 852 px, 2 over 568 px, else 1).
let songColumnWidth = 0;

function columnWidth(songMixes, available) {
  const row = songMixes?.querySelector("#items > ytmusic-responsive-list-item-renderer");
  songColumnWidth = row?.getBoundingClientRect().width || songColumnWidth;
  let width = songColumnWidth;
  if (!width) {
    const columns = available >= 852 ? 3 : available >= 568 ? 2 : 1;
    width = (available - (columns - 1) * 24) / columns;
  }
  return Math.min(width, available);
}

function setColumnWidth(section, songMixes) {
  const gridWidth = [...section.querySelectorAll(".cd-related-grid")]
    .map((g) => g.clientWidth)
    .find(Boolean);
  if (gridWidth) section.style.setProperty("--cd-col-width", `${columnWidth(songMixes, gridWidth)}px`);
}

// The content box of a home shelf: its header group (title to arrows).
function rowBox(shelf) {
  const box = shelf?.querySelector("#header-group")?.getBoundingClientRect();
  return box?.width ? box : null;
}

/* ---------- Phones: open Up next ---------- */

// On phones (the mobile layout, [is-mweb-modernization-enabled]) the Now
// Playing page opens on the full player: the video (hidden by "Hide music
// videos", 5.10) above the controls, with Up next / Lyrics / Related as tabs
// at the bottom. With videos hidden, starting a song opens Up next straight
// away instead (YouTube Music's tabs view, with a mini player at the top);
// the full player is a tap on that mini player away. Only when a song was
// started (the last press before the player opened was outside it, or the page
// loaded on a song), not when the player bar is tapped to open the full
// player.
//
// Presses are watched with pointerdown: on touch screens YouTube Music starts
// a song from the touch itself and cancels the click, so no click event comes.
// click is for the keyboard. Untrusted events (this script's own click on the tab)
// don't count.
let songPressed = isPlayerPage();
let playerWasOpen = false;
let upNextUntil = 0;
let upNextClickedAt = 0;

for (const type of ["pointerdown", "click"]) {
  window.addEventListener(
    type,
    (event) => {
      if (!event.isTrusted) return;
      songPressed = !event.target.closest?.("ytmusic-player-page, ytmusic-player-bar, ytmusic-miniplayer");
      if (!songPressed) upNextUntil = 0;
    },
    true
  );
}

// Held sideways, YouTube Music makes the whole page fullscreen when a song
// starts or the phone is turned. With the video hidden there's nothing to show
// fullscreen, so Up next leaves it. Only once Up next is open: leaving
// fullscreen from the full player closes the Now Playing page. It stays
// marked fullscreen, with the queue hidden (css/youtube-music.css shows it)
// and inert, so it couldn't be tapped.
function leaveFullscreen(page) {
  if (!page || !settings.ytmHideVideo) return;
  if (page.getAttribute("player-page-ui-state") !== "TABS_VIEW") return;
  if (document.fullscreenElement === root) {
    // Fullscreen can arrive after Up next opened and mark the player
    // FULLSCREEN again; leaving it like that also closes the page, so Up next
    // is set again first.
    if (page.getAttribute("player-ui-state") === "FULLSCREEN") showTabs(page);
    if (page.getAttribute("player-ui-state") === "FULLSCREEN") setTimeout(scheduleUpdate, 500);
    else document.exitFullscreen().catch(() => {});
  }
  const queue = page.querySelector("#side-panel");
  if (page.hasAttribute("player-fullscreened") && queue?.inert) queue.inert = false;
}
document.addEventListener("fullscreenchange", () => scheduleUpdate());

// Switches to Up next with the page's own function, the one its Up next tab
// calls. The tab itself ignores clicks until the new song's queue has loaded
// (about 4 s on a phone), so clicking it is only the fallback, for if YouTube
// Music renames the function.
function showTabs(page) {
  try {
    const raw = page.wrappedJSObject;
    const player = [raw?.polymerController, raw?.inst, raw].find((o) => typeof o?.transition === "function");
    if (player) {
      player.transition("TABS_VIEW");
      if (page.getAttribute("player-page-ui-state") === "TABS_VIEW") return;
    }
  } catch (err) {
    console.warn("Custom Display: couldn't open Up next directly.", err);
  }
  page.querySelector("tp-yt-paper-tab")?.click();
}

function openUpNext() {
  const page = document.querySelector("ytmusic-player-page[is-mweb-modernization-enabled][player-page-open]");
  leaveFullscreen(page);
  // The time limit starts when the player opens, however long the song took
  // to load.
  if (page && !playerWasOpen && songPressed) upNextUntil = Date.now() + 10000;
  playerWasOpen = !!page;
  const waiting = !!page && settings.ytmHideVideo && Date.now() < upNextUntil;
  if (waiting && page.getAttribute("player-page-ui-state") === "TABS_VIEW") upNextUntil = 0;
  // While waiting, the full player is hidden (css/youtube-music.css), so it
  // doesn't show for a moment before Up next.
  const pending = waiting && !!upNextUntil;
  root.toggleAttribute("data-cd-upnext", pending);
  if (!pending) return;
  if (Date.now() - upNextClickedAt > 500) {
    upNextClickedAt = Date.now();
    showTabs(page);
  }
  // Check again shortly: the switch to Up next changes only attributes.
  setTimeout(scheduleUpdate, 100);
}

/* ---------- Poor reception ---------- */

// YouTube Music plays a music video's video (Video mode) by default on
// phones; "Hide music videos" only hides it, so it still downloads. With
// "Poor reception" on, the Song/Video switch (ytmusic-av-toggle, in the
// player page even while it's closed) is pressed to Song whenever a song
// starts in Video mode and Song is available. The switch is disabled during
// ads and when signed out ([toggle-disabled]); it's left alone then. Runs
// straight from the MutationObserver, not the next frame: frames aren't
// drawn with the screen off, and songs still change then.
let songPressedAt = 0;

function preferSong() {
  if (!settings.ytmPoorReception) return;
  const toggle = document.querySelector(
    'ytmusic-av-toggle[is-video-playback-mode-selected="true"][audio-only-playback-available]:not([toggle-disabled])'
  );
  const button = toggle?.querySelector(".song-button");
  if (!button || Date.now() - songPressedAt < 1000) return;
  songPressedAt = Date.now();
  button.click();
}

// Playback log: for each song, how long from the end of the one before (or
// from the new song loading, when it was skipped) to sound, and how many
// times and how long it stalled. Media events don't bubble, but they do go
// through the capture phase, so document-level capture listeners see the
// player's <video>. Kept in storage.local ytmPlaybackLog (last 20 songs).
const LOG_KEY = "ytmPlaybackLog";
let lastEnded = 0;
let current = null; // the song being measured
let stallSince = 0;

function finishSong() {
  if (current?.startSecs == null) {
    current = null;
    return;
  }
  const entry = {
    time: Date.now(),
    title: current.title,
    startSecs: current.startSecs,
    stalls: current.stalls,
    stallSecs: Math.round(current.stallSecs * 10) / 10,
    song: current.song,
  };
  current = null;
  browser.storage.local
    .get(LOG_KEY)
    .then(({ [LOG_KEY]: log = [] }) => browser.storage.local.set({ [LOG_KEY]: [...log, entry].slice(-20) }))
    .catch(() => {});
}

const onMedia = (event) => {
  if (!settings.ytmPoorReception || event.target.tagName !== "VIDEO") return;
  const video = event.target;
  const now = performance.now();
  // Ads play in the same <video> (the player is marked .ad-showing): the
  // clock starts again after them, so only the song's own start is counted.
  if (document.querySelector(".ad-showing")) {
    if (current) {
      current.from = now;
      current.startSecs = null;
    }
    return;
  }
  if (event.type === "ended") {
    lastEnded = now;
  } else if (event.type === "loadstart") {
    // Pressing Song reloads the same song as audio: keep measuring it from
    // where it started.
    if (current && Date.now() - songPressedAt < 5000) {
      current.startSecs = null;
      return;
    }
    finishSong();
    stallSince = 0;
    // Counted from the end of the last song if it just ended, else from now.
    current = { from: now - lastEnded < 30000 ? lastEnded : now, stalls: 0, stallSecs: 0, startSecs: null };
  } else if (event.type === "playing" && current) {
    if (current.startSecs === null) {
      current.startSecs = Math.round((now - current.from) / 100) / 10;
      current.title = text(document, "ytmusic-player-bar .content-info-wrapper .title") ||
        text(document, "ytmusic-track-info .ytmusicTrackInfoTitle");
      console.info(`Custom Display: "${current.title}" started after ${current.startSecs} s.`);
    } else if (stallSince) {
      current.stallSecs += (now - stallSince) / 1000;
      stallSince = 0;
    }
    current.song = !document.querySelector("ytmusic-player-page[video-mode]");
  } else if (event.type === "waiting" && current?.startSecs !== null && current && !video.seeking) {
    current.stalls++;
    stallSince = now;
  }
};
for (const type of ["loadstart", "playing", "waiting", "ended"]) {
  document.addEventListener(type, onMedia, true);
}

/* ---------- Applying settings ---------- */

function update() {
  openUpNext();
  if (settings.ytmInitialsThumb) updateInitials();
  // Leave the page under the Now Playing page as it is: un-marking the home
  // page here made it flash back to YouTube's layout (full-size Listen
  // again, hidden rows) while the Now Playing page slid up and down.
  if (isPlayerPage()) return;
  const shelves = isHome() ? homeShelves() : null;
  if (!shelves) {
    unmarkHome();
    removeRelated();
    return;
  }
  const kept = findKept(shelves);
  markHome(shelves, kept);
  // Listen again in the Song mixes layout: columns as wide as Song mixes'.
  const items = kept.listenAgain?.querySelector("ytmusic-carousel #items");
  const available = items?.parentElement?.clientWidth || rowBox(kept.listenAgain)?.width;
  if (available) {
    kept.listenAgain.style.setProperty("--cd-col", `${columnWidth(kept.songMixes, available)}px`);
  }
  if (settings.ytmRelatedRows) updateRelated(shelves, kept);
  else removeRelated();
}

// Runs before the next frame is drawn, so new rows never show their real
// thumbnails (or YouTube's layout of the home page) for a moment first, as
// they did with a 200 ms delay when going between the home page and a song.
let pending = false;

function scheduleUpdate() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    update();
  });
}

function applySettings(changed) {
  root.toggleAttribute("data-cd-hide-video", !!settings.ytmHideVideo);
  root.toggleAttribute("data-cd-initials", !!settings.ytmInitialsThumb);
  root.toggleAttribute("data-cd-hide-mixes", !!settings.ytmHideMixes);
  if ("ytmInitialsThumb" in changed && !settings.ytmInitialsThumb) clearInitials();
  preferSong();
  scheduleUpdate();
}

// Rows are added, removed and reused (new text in an old row) as the user
// navigates and the queue changes, so watch the whole document.
// Closing the Now Playing page only changes its attributes and the URL (the
// home page is already underneath), so watch those too; without them the
// related rows didn't come back until something else on the page changed.
new MutationObserver(() => {
  preferSong();
  scheduleUpdate();
}).observe(root, {
  subtree: true,
  childList: true,
  characterData: true,
  attributes: true,
  attributeFilter: [
    "player-page-open",
    "player-ui-state",
    "player-page-ui-state",
    "player-fullscreened",
    // The Song/Video switch ("Poor reception").
    "is-video-playback-mode-selected",
    "toggle-disabled",
  ],
});
window.addEventListener("resize", scheduleUpdate);
window.addEventListener("popstate", scheduleUpdate);
let lastPath = location.pathname;
setInterval(() => {
  if (location.pathname !== lastPath) {
    lastPath = location.pathname;
    scheduleUpdate();
  }
}, 500);

browser.storage.local.get(YTM_DEFAULTS).then(
  (stored) => {
    settings = stored;
    applySettings(stored);
  },
  () => applySettings(settings)
);

browser.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  const changed = {};
  for (const key of Object.keys(YTM_DEFAULTS)) {
    if (key in changes) {
      // A removed key (newValue undefined) falls back to its default.
      settings[key] = changes[key].newValue ?? YTM_DEFAULTS[key];
      changed[key] = true;
    }
  }
  if (Object.keys(changed).length) applySettings(changed);
});

// Related row titles are buttons: Enter or Space toggles them too.
window.addEventListener("keydown", (event) => {
  const title = event.target.closest?.(".cd-related-title");
  if (!title || (event.key !== "Enter" && event.key !== " ")) return;
  event.preventDefault();
  toggleCollapsed(title.closest(".cd-related-shelf").dataset.key);
});
