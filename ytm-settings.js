// YouTube Music settings shared by the settings page and youtube-music.js.
// A missing storage key means the default below.
const YTM_DEFAULTS = {
  ytmHideVideo: true,
  ytmInitialsThumb: false,
  ytmHideMixes: true,
  // Off until the user turns it on and grants the "websiteContent" data
  // collection permission (it sends Song mixes song IDs to YouTube Music).
  ytmRelatedRows: false,
  // "Poor reception": always play the Song (audio-only) version, and log how
  // long songs take to start (ytmPlaybackLog). Off by default.
  ytmPoorReception: false,
  // Collapsed home rows: lower-cased titles of YouTube's ("song mixes",
  // "listen again") and positions of related rows ("related 1").
  ytmCollapsed: [],
};

// The optional data collection permission "Related rows" needs.
const YTM_RELATED_CONSENT = { data_collection: ["websiteContent"] };
