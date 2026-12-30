# Privacy Policy for Custom Display

Effective date: December 30, 2026

Custom Display ("the extension") does not collect, sell or share any
personal data or usage data. What it stores stays in your browser, and
nothing you do with the extension ever leaves your device. The one exception is the optional "Related rows"
feature on YouTube Music, which is off unless you turn it on and allow it
(see "Network requests" below).

## What the extension stores

- **Your background images.** If you upload a custom background (one for
  wide screens and, optionally, one for tall screens such as phones), it is
  stored in your browser using Firefox's local extension storage
  (`storage.local`). It is never uploaded anywhere. Before saving it, the
  extension re-encodes the image, which removes embedded metadata such as
  EXIF and location data.

- **Your settings.** Which YouTube Music options are on ("Hide music
  videos", "Initials instead of thumbnails", "Hide YouTube's other rows",
  "Related rows", "Poor reception") and which home page rows you collapsed, stored the same
  way.
- **Song radios.** For "Related rows", the public list of songs YouTube
  Music queues after each song in your Song mixes (titles, artists,
  thumbnail links), kept for up to 24 hours so it isn't fetched on every
  visit.
- **Playback log.** Only while "Poor reception" is on (it is off by
  default): for the last 20 songs played on YouTube Music, the title, when
  it was logged, how long the song took to start, how often and how long it
  stalled, and whether it played as Song (audio only). The settings page
  uses it to show how well songs are playing. It is never sent anywhere.
  Turning "Poor reception" off stops the logging; songs already logged stay
  until you remove the extension.

Nothing else is stored.

## What the extension does on websites

To place your background behind websites and darken light pages, the
extension reads the colors and layout of the pages you visit and changes
how they look. If "Initials instead of thumbnails" is on, it also reads
the titles and artists of the songs shown on YouTube Music to draw their
initials; these are used on the spot and never stored. If "Poor
reception" is on, it switches songs to their audio-only version and keeps
the playback log described above. This happens
entirely inside your browser. Apart from this, the extension does not
read, record or send page content, browsing history, form input, cookies
or any other information.

## Network requests

"Related rows" is **off by default**. Turning it on in the extension's
settings shows Firefox's permission prompt to share **website content**;
it only runs if you allow it. While it is on, the extension asks YouTube
Music
(`music.youtube.com`) for the radio of each song in your Song mixes on the
home page: the same list YouTube Music shows when you start a song's radio.
Each request contains the ID of one of those songs, which YouTube itself
recommended to you, and nothing else about you (apart from what any web
request reveals, such as your IP address, to YouTube). The requests are
sent **signed out**, without your cookies or account, so they are not tied
to your YouTube account and don't affect your history or recommendations.
Grouping the songs and picking the rows happens **inside your browser**.
Clicking one of those songs opens it on YouTube Music like any other link.
Turn "Related rows" off on the settings page, or remove the permission
under about:addons → Custom Display → Permissions, and no requests are
made (turning it off also gives the permission back).

## Permissions

- **storage**: saves your background image and settings locally, as
  described above.
- **Access to websites**: lets the extension restyle the pages you visit,
  and fetch song radios from YouTube Music as described above.

## What the extension does not do

- No analytics, tracking, telemetry or advertising.
- No accounts, sign-ins or remote servers of its own.
- No network requests to the developer or any third party; the only
  requests are the signed-out radio requests to YouTube Music above.
- No selling, sharing or transferring of data, because none is collected.

## Your control

To delete everything the extension has stored, remove the extension
from Firefox (about:addons). This deletes the saved background image,
settings, cached song radios and playback log.
Because no data is collected, there is nothing held anywhere else to
request, correct or delete.

## Children

The extension collects no information from anyone, including children
under 13 (or the minimum age in your country).

## Changes to this policy

If this policy changes, the updated version will be published in the
extension's repository with a new effective date. Any change that
introduces data collection would require your consent first.

## Contact

Questions about this policy can be raised as an issue at
https://github.com/PocketStudiosLLC/Firefox-Custom-Display/issues.
