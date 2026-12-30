// Settings for `npx web-ext build` / `lint` / `run`: keep repository-only
// files out of the extension package.
export default {
  ignoreFiles: ["amo-listing", "spec.md", "privacy.md", "thumbnail.png", "web-ext-artifacts", "web-ext-config.mjs"],
};
