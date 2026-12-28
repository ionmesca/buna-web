import { createFileRoute } from "@tanstack/react-router"
import { libraryScreens } from "@/domains/library"
import { keptRoom } from "@/shell/kept-room"
import { ReadBeside, useBeside } from "@/shell/ReadBeside"
import { useRest } from "@/shell/Rest"
import { ScreenFrame } from "@/shell/ScreenFrame"
import { useStillHere } from "@/shell/still-here"
import { type LibrarySearch, librarySearch } from "./-library-search"

export const Route = createFileRoute("/library/")({
	validateSearch: librarySearch,
	// Left mid-form, it is not kept: what was discarded stays gone.
	component: keptRoom("library", Library, (now) => !now.review && !now.sheet),
})

function Library({ search: current }: { search: LibrarySearch }) {
	const navigate = Route.useNavigate()
	const here = useStillHere(Route.id)
	const Card = useRest()
	const { close } = useBeside()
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
					Card={beside && Card}
					onReadClose={beside?.reading ? close : undefined}
					leaveGuard={leaveGuard}
					// Opening a sheet or a review is a step Back can undo; typing, filtering and the view
					// toggle replace the entry.
					onSearch={(next) => {
						const same = next.sheet === current.sheet && next.review === current.review
						// Add a recipe takes the place of the recipe that reads beside the list.
						const reads = next.sheet === "import" && !same ? {} : { read, servings }
						if (here())
							void navigate({ search: { ...next, ...reads }, replace: same, ignoreBlocker: true })
					}}
				/>
			)}
		</ReadBeside>
	)
}
