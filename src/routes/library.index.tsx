import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod/mini"
import { libraryScreens } from "@/domains/library"
import { KeptScreen } from "@/shell/kept"
import { ReadBeside, readBesideSearch } from "@/shell/ReadBeside"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /library?view=list&q=&tags=&cuisines=&time=&sheet=import|collection&review=<job>&read=<recipe>&servings= (S5).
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
	...readBesideSearch,
})

export const Route = createFileRoute("/library/")({
	validateSearch: search,
	component: LibraryRoute,
})

function LibraryRoute() {
	const current = Route.useSearch()
	const keep = !current.review && !current.sheet // Left mid-form: what was discarded stays gone.
	return <KeptScreen id="library" Screen={Library} search={current} keep={keep} />
}

function Library({ search: current }: { search: ReturnType<typeof Route.useSearch> }) {
	const navigate = Route.useNavigate()
	// Back, Forward or a link that leaves an edited review or a recipe half told asks first.
	// The Library's own steps (Save, Close, Discard) already asked, so they pass the blocker by.
	const leaveGuard = libraryScreens.useReviewLeaveGuard(
		Boolean(current.review) || current.sheet === "import",
	)
	const { read, servings, ...asked } = current
	return (
		<ReadBeside {...{ read, servings }}>
			{(beside) => (
				<libraryScreens.Library
					Frame={ScreenFrame}
					search={asked}
					beside={beside}
					leaveGuard={leaveGuard}
					// Opening a sheet or a review is a step Back can undo; typing, filtering and the view
					// toggle replace the entry.
					onSearch={(next) =>
						void navigate({
							search: { ...next, read, servings },
							replace: next.sheet === current.sheet && next.review === current.review,
							ignoreBlocker: true,
						})
					}
				/>
			)}
		</ReadBeside>
	)
}
