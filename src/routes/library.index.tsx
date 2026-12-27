import { createFileRoute } from "@tanstack/react-router"
import { libraryScreens } from "@/domains/library"
import { keptRoom } from "@/shell/kept-room"
import { ReadBeside } from "@/shell/ReadBeside"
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
						here() &&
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
