import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod/mini"
import { libraryScreens } from "@/domains/library"
import { KeptScreen } from "@/shell/kept"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /library?view=list&q=&tags=&cuisines=&time=&sheet=import|collection&review=<job> (S5).
// Defaults are stripped.
const words = z.catch(
	z.optional(z.array(z.string().check(z.maxLength(80))).check(z.maxLength(30))),
	undefined,
)
const search = z.object({
	view: z.catch(z.optional(z.enum(["grid", "list"])), undefined),
	q: z.catch(z.optional(z.string().check(z.maxLength(200))), undefined),
	tags: words,
	cuisines: words,
	time: z.catch(
		z.optional(z.array(z.number().check(z.int(), z.gte(1), z.lte(600))).check(z.maxLength(4))),
		undefined,
	),
	sheet: z.catch(z.optional(z.enum(["import", "collection"])), undefined),
	review: z.catch(z.optional(z.string().check(z.maxLength(64))), undefined),
})

export const Route = createFileRoute("/library/")({
	validateSearch: search,
	component: LibraryRoute,
})

// A Library left with a review open is not kept: its edits were discarded or saved, so a return to
// the review draws it fresh, as before.
function LibraryRoute() {
	const current = Route.useSearch()
	return <KeptScreen id="library" Screen={Library} search={current} keep={!current.review} />
}

function Library({ search: current }: { search: ReturnType<typeof Route.useSearch> }) {
	const navigate = Route.useNavigate()
	// Back, Forward or a link that leaves an edited review asks first, in the editor's own words.
	// The Library's own steps (Save, Close, Discard) already asked, so they pass the blocker by.
	const leaveGuard = libraryScreens.useReviewLeaveGuard(Boolean(current.review))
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
