// YouTube Music: "Hide music videos" setting. When on, sets
// [data-cd-hide-video] on <html>; css/youtube-music.css then hides the
// video / album-art pane on the Now Playing page and widens the queue.
// Visual only: playback, audio and the Song/Video switch are untouched.
function applyHideVideo(on) {
  document.documentElement.toggleAttribute("data-cd-hide-video", !!on);
}

browser.storage.local.get("ytmHideVideo").then(
  ({ ytmHideVideo }) => applyHideVideo(ytmHideVideo),
  () => applyHideVideo(false)
);

browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && "ytmHideVideo" in changes) {
    applyHideVideo(changes.ytmHideVideo.newValue);
  }
});
