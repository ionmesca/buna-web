// Leaving an edited import review, or a recipe half told, asks first, for every Library route that
// opens one (`/library` and `/library/imports`, by `?review=` and `?sheet=import`). The route holds this blocker and hands its guard to the
// screen; the editor fills the guard in. The blocker answers at once and never waits on the
// person: an edited review stays put, the editor asks "Discard changes?", and Discard makes the
// asked-for move itself, past the blocker. Waiting instead would let a second Back, pressed while
// the question is up, roll the browser's history back twice. Closing or reloading the tab with
// edits gets the browser's own prompt.
import { useBlocker, useRouter } from "@tanstack/react-router"
import { useRef } from "react"
import type { LeaveGuard } from "./review-guards"

type Place = { pathname: string; search: unknown }
/** How the router says the person moved (its history's own words). */
type HistoryAction = "PUSH" | "REPLACE" | "FORWARD" | "BACK" | "GO"

/** The form an address opens: an import's review, or the import sheet. */
const formIn = (place: Place) => {
	const { review, sheet } = (place.search ?? {}) as { review?: string; sheet?: string }
	return review ?? (sheet === "import" ? sheet : undefined)
}

/** An entry's place in the router's history (its own state key), when the entry has one. */
const entryIndex = (state: unknown) => {
	const index = (state as { __TSR_index?: unknown } | null)?.__TSR_index
	return typeof index === "number" ? index : undefined
}

/** The move the person asked for, made again past the blocker once they discard. */
function replayOf(router: ReturnType<typeof useRouter>, next: Place, action: HistoryAction) {
	if (action === "BACK") return () => router.history.back({ ignoreBlocker: true })
	if (action === "FORWARD") return () => router.history.forward({ ignoreBlocker: true })
	if (action === "GO") {
		// A jump of several entries: the browser already stands on the entry asked for while the
		// router still holds the review's, so the jump is their distance; take it again.
		const to = entryIndex(window.history.state)
		const from = entryIndex(router.history.location.state)
		if (to !== undefined && from !== undefined && to !== from)
			return () => router.history.go(to - from, { ignoreBlocker: true })
	}
	// A link, or a pushed or replaced entry: go straight there.
	const search = router.options.stringifySearch((next.search ?? {}) as Record<string, unknown>)
	return () =>
		void router.navigate({
			href: `${next.pathname}${search}`,
			replace: action !== "PUSH",
			ignoreBlocker: true,
		})
}

/** For a route that opens these forms (`open`: one is up): blocks leaving an edited one; hand the
 *  guard to the screen. */
export function useReviewLeaveGuard(open: boolean): LeaveGuard {
	const router = useRouter()
	const guard: LeaveGuard = useRef(null)
	useBlocker({
		disabled: !open,
		enableBeforeUnload: () => guard.current?.dirty() ?? false,
		shouldBlockFn: ({ current, next, action }) => {
			const form = formIn(current)
			if (!form || (next.pathname === current.pathname && formIn(next) === form)) return false
			const editor = guard.current
			if (!editor?.dirty()) return false
			editor.ask(replayOf(router, next, action))
			return true
		},
	})
	return guard
}
