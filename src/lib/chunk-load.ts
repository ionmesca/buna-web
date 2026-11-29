// A dynamic import or chunk that failed to load. Online, it is almost always a tab left open across a
// deploy: the build's file names changed and the old ones are gone.

/** A dynamic import or chunk that failed to load, in each engine's words (and Vite's for CSS). */
export function isChunkLoadError(error: unknown): boolean {
	const message = error instanceof Error ? error.message : String(error)
	return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i.test(
		message,
	)
}
