// Runtime configuration, read before the app bundle (ADR 0003, docs/self-host.md).
// Self-hosters overwrite this file after building; values here win over build-time env:
//   window.BUNA_CONFIG = { convexUrl: "https://<deployment>.convex.cloud", convexSiteUrl: "https://<deployment>.convex.site" }
window.BUNA_CONFIG = { appUrl: window.location.origin, ...window.BUNA_CONFIG }
