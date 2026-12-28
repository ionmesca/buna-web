// Route motion (scout motion.md §3): on a phone a change of depth (a deep page pushes in, back pops out),
// and in both frames Cook, which comes up over the page it was opened from and goes down to it again.
// Rooms switch instantly, desktop animates no other route, and anything the keyboard, the palette, voice, a
// test or an agent started changes at once. TanStack Router owns startViewTransition; this module is its
// `types` function.
import type { ActionSource } from "@/actions"
import { placeOf } from "./rooms"

/** Without type selectors TanStack would start an untyped transition on every navigation. */
export function supportsTypedViewTransitions(): boolean {
	return (
		typeof document !== "undefined" &&
		"startViewTransition" in document &&
		typeof CSS !== "undefined" &&
		CSS.supports("selector(:active-view-transition-type(a))")
	)
}

let pendingSource: ActionSource | null = null
let lastWasPop = false

/** A navigation action calls this before it navigates, so the motion knows who asked. */
export function noteNavigationSource(source: ActionSource) {
	pendingSource = source
}

if (typeof window !== "undefined")
	window.addEventListener("popstate", () => {
		lastWasPop = true
	})

export interface NavMotionInput {
	fromPath: string | undefined
	toPath: string
	pathChanged: boolean
	source: ActionSource | null
	frame: "mobile" | "desktop"
	reducedMotion: boolean
	/** A browser back on a touch screen: the browser's own swipe already animated. */
	touchPop: boolean
}

/** Pure: which view-transition types a navigation gets, or false for none. */
export function navTypes(input: NavMotionInput): string[] | false {
	if (!input.fromPath || !input.pathChanged) return false
	if (input.source && input.source !== "pointer") return false
	if (input.reducedMotion || input.touchPop) return false
	const from = placeOf(input.fromPath)
	const to = placeOf(input.toPath)
	if (from.layer === "frame" && to.layer === "cook") return ["cook-up"]
	if (from.layer === "cook" && to.layer === "frame") return ["cook-down"]
	if (input.frame !== "mobile" || from.layer !== "frame" || to.layer !== "frame") return false
	if (to.depth > from.depth) return ["nav-forward"]
	if (to.depth < from.depth) return ["nav-back"]
	return false
}

interface Locations {
	fromLocation?: { pathname: string }
	toLocation: { pathname: string }
}

/** The page on screen. The router's own `fromLocation` stays the page before while a step is still on its way:
 *  Cook writing its step into the address as it opens would come up a second time, over itself. */
let onScreen: string | undefined

/** The router's `defaultViewTransition.types`, asked each time it is about to put a page on screen. */
export function navTransitionTypes({ fromLocation, toLocation }: Locations) {
	const source = pendingSource
	const pop = lastWasPop
	// A router that has just started has no page yet, whatever another one had (a story, a test).
	const from = fromLocation && (onScreen ?? fromLocation.pathname)
	pendingSource = null
	lastWasPop = false
	onScreen = toLocation.pathname
	const types = navTypes({
		fromPath: from,
		toPath: toLocation.pathname,
		pathChanged: from !== toLocation.pathname,
		source,
		frame: document.documentElement.dataset.frame === "mobile" ? "mobile" : "desktop",
		reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
		// A page's own ‹ also goes back through the history, but it names itself first.
		touchPop: pop && !source && window.matchMedia("(pointer: coarse)").matches,
	})
	// Left again before it has begun, a motion is skipped, and the browser says so as an error.
	if (types) queueMicrotask(() => document.activeViewTransition?.ready.catch(() => {}))
	return types
}
