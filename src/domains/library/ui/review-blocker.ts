// Leaving an edited import review asks first, for every Library route that opens one (`/library`
// and `/library/imports`, by `?review=`). The route holds this blocker and hands its guard to the
// screen; the editor fills the guard in. The blocker answers at once and never waits on the
// person: an edited review stays put, the editor asks "Discard your edits?", and Discard makes the
// asked-for move itself, past the blocker. Waiting instead would let a second Back, pressed while
// the question is up, roll the browser's history back twice. Closing or reloading the tab with
// edits gets the browser's own prompt.
import { useBlocker, useRouter } from "@tanstack/react-router"
import { useRef } from "react"
import type { LeaveGuard } from "./review-guards"

type Place = { pathname: string; search: unknown }
/** How the router says the person moved (its history's own words). */
type HistoryAction = "PUSH" | "REPLACE" | "FORWARD" | "BACK" | "GO"

const reviewIn = (place: Place) => (place.search as { review?: string } | undefined)?.review

/** The move the person asked for, made again past the blocker once they discard. */
function replayOf(router: ReturnType<typeof useRouter>, next: Place, action: HistoryAction) {
	if (action === "BACK") return () => router.history.back({ ignoreBlocker: true })
	if (action === "FORWARD") return () => router.history.forward({ ignoreBlocker: true })
	// A link, a pushed or replaced entry, or a jump of several entries: go straight there.
	const search = router.options.stringifySearch((next.search ?? {}) as Record<string, unknown>)
	return () =>
		void router.navigate({
			href: `${next.pathname}${search}`,
			replace: action !== "PUSH",
			ignoreBlocker: true,
		})
}

/** For a route that opens reviews: blocks leaving an edited one; hand the guard to the screen. */
export function useReviewLeaveGuard(reviewing: boolean): LeaveGuard {
	const router = useRouter()
	const guard: LeaveGuard = useRef(null)
	useBlocker({
		disabled: !reviewing,
		enableBeforeUnload: () => guard.current?.dirty() ?? false,
		shouldBlockFn: ({ current, next, action }) => {
			const open = reviewIn(current)
			if (!open || (next.pathname === current.pathname && reviewIn(next) === open)) return false
			const editor = guard.current
			if (!editor?.dirty()) return false
			editor.ask(replayOf(router, next, action))
			return true
		},
	})
	return guard
}
