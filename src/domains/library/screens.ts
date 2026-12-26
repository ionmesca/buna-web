// The Library's pages, for its routes (src/routes/library.*): `libraryScreens.Library` and so on,
// and the review leave guard the routes that open reviews hold. Re-exports only, reached through `export * as` in index.ts, so each route's lazy chunk takes its
// screen while the first chunk, which imports this domain for its actions and the sidebar slot,
// takes none (docs/decisions/2026-10-04-int-bundle.md).
export { ActivityScreen as Activity } from "./ui/ActivityScreen"
export { CollectionScreen as Collection } from "./ui/CollectionScreen"
export { ImportsScreen as Imports } from "./ui/ImportsScreen"
export { LibraryScreen as Library } from "./ui/LibraryScreen"
export { useOpenedHousehold } from "./ui/opened-household"
export { useReviewLeaveGuard } from "./ui/review-blocker"
export { SaveFromCatalog } from "./ui/SaveFromCatalog"
