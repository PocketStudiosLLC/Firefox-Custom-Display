// Firefox only asks for website access on a fresh install. Over an earlier
// install, or after the user switches it off in about:addons, access stays
// ungranted and nothing is restyled. Until it's granted, the toolbar button
// shows a "!" badge and clicking it asks for access (Firefox only shows its
// permission prompt in response to a click).
const HOSTS = { origins: browser.runtime.getManifest().host_permissions };
const TITLE = browser.runtime.getManifest().action.default_title;

const hasAccess = () => browser.permissions.contains(HOSTS);

async function updateBadge() {
  const granted = await hasAccess();
  browser.action.setBadgeText({ text: granted ? "" : "!" });
  browser.action.setBadgeBackgroundColor({ color: "#d70022" });
  browser.action.setTitle({
    title: granted ? TITLE : "Custom Display: click to allow on websites",
  });
  return granted;
}

browser.action.onClicked.addListener(() => {
  // permissions.request must be the first call in the click handler, or
  // Firefox no longer treats it as coming from the click.
  browser.permissions.request(HOSTS).then(
    (granted) => { if (granted) updateBadge(); },
    () => {}
  );
  browser.runtime.openOptionsPage();
});

browser.permissions.onAdded.addListener(updateBadge);
browser.permissions.onRemoved.addListener(updateBadge);
browser.runtime.onStartup.addListener(updateBadge);

// On install or update without access, also show the background page, which
// explains what's missing and has its own Allow button.
browser.runtime.onInstalled.addListener(async () => {
  if (!(await updateBadge())) browser.runtime.openOptionsPage();
});

// "Related rows" (YouTube Music) only runs with the optional "websiteContent"
// data collection permission. If the user takes it back (about:addons →
// Permissions), or it's missing at startup, turn the setting off too, since
// content scripts can't check permissions themselves.
const RELATED_CONSENT = { data_collection: ["websiteContent"] };

async function syncRelatedRows() {
  if (!(await browser.permissions.contains(RELATED_CONSENT))) {
    const { ytmRelatedRows } = await browser.storage.local.get("ytmRelatedRows");
    if (ytmRelatedRows) await browser.storage.local.set({ ytmRelatedRows: false });
  }
}

browser.permissions.onRemoved.addListener(syncRelatedRows);
browser.runtime.onStartup.addListener(syncRelatedRows);
syncRelatedRows();
