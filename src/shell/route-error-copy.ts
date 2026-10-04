// What a route that cannot draw says (RouteError.tsx and its screen share it). A chunk that will not
// load is almost always a tab left open across a deploy: its old chunk names are gone.
export const ROUTE_ERROR = {
	updated: { title: "Buna has been updated", body: "Reload to open the latest version." },
	other: { title: "Something went wrong", body: "Reload to try again." },
} as const

/** A dynamic import or chunk that failed to load, in each engine's words (and Vite's for CSS). */
export function isChunkLoadError(error: unknown): boolean {
	const message = error instanceof Error ? error.message : String(error)
	return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i.test(
		message,
	)
}
