import { createFileRoute, useBlocker } from "@tanstack/react-router"
import { useRef } from "react"
import { z } from "zod"
import { libraryScreens } from "@/domains/library"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /library?view=list&q=&tags=&cuisines=&time=&sheet=import|collection&review=<job> (S5).
// Defaults are stripped.
const words = z.array(z.string().max(80)).max(30).optional().catch(undefined)
const search = z.object({
	view: z.enum(["grid", "list"]).optional().catch(undefined),
	q: z.string().max(200).optional().catch(undefined),
	tags: words,
	cuisines: words,
	time: z.array(z.number().int().min(1).max(600)).max(4).optional().catch(undefined),
	sheet: z.enum(["import", "collection"]).optional().catch(undefined),
	review: z.string().max(64).optional().catch(undefined),
})

export const Route = createFileRoute("/library/")({
	validateSearch: search,
	component: Library,
})

/** The review open in a location, if any (the blocker sees every route's search). */
const reviewIn = (location: { search: unknown }) =>
	(location.search as { review?: string } | undefined)?.review

function Library() {
	const current = Route.useSearch()
	const navigate = Route.useNavigate()
	// Back, Forward or a link that leaves an edited review asks first, in the editor's own words.
	// The Library's own steps (Save, Close, Discard) already asked, so they pass the blocker by.
	const leaveGuard = useRef<(() => Promise<boolean>) | null>(null)
	useBlocker({
		disabled: !current.review,
		enableBeforeUnload: false,
		shouldBlockFn: async ({ current: from, next }) => {
			const open = reviewIn(from)
			if (!open || (next.pathname === from.pathname && reviewIn(next) === open)) return false
			return !(await (leaveGuard.current?.() ?? true))
		},
	})
	return (
		<libraryScreens.Library
			Frame={ScreenFrame}
			search={current}
			leaveGuard={leaveGuard}
			// Opening a sheet or a review is a step Back can undo; typing, filtering and the view
			// toggle replace the entry.
			onSearch={(next) =>
				void navigate({
					search: next,
					replace: next.sheet === current.sheet && next.review === current.review,
					ignoreBlocker: true,
				})
			}
		/>
	)
}
