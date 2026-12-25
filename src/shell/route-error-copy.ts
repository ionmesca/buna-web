// What a route that cannot draw says (RouteError.tsx and its screen share it). A chunk that will not
// load is almost always a tab left open across a deploy: its old chunk names are gone.
export const ROUTE_ERROR = {
	updated: { title: "Buna has been updated", body: "Reload to open the latest version." },
	other: { title: "Couldn't open this page", body: "Reload to try again." },
} as const

export { isChunkLoadError } from "@/lib/chunk-load"
