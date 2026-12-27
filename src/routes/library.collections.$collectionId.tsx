import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod/mini"
import { libraryScreens } from "@/domains/library"
import { ReadBeside } from "@/shell/ReadBeside"
import { readBesideSearch } from "@/shell/read-beside-search"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /library/collections/$collectionId?read=<recipe>&servings= (S5): a collection, or the Cooked and
// Archived shelves.
export const Route = createFileRoute("/library/collections/$collectionId")({
	validateSearch: z.object(readBesideSearch),
	component: Collection,
})

function Collection() {
	const { collectionId } = Route.useParams()
	return (
		<ReadBeside key={collectionId} {...Route.useSearch()}>
			{(beside) => (
				<libraryScreens.Collection
					collectionId={collectionId}
					Frame={ScreenFrame}
					beside={beside}
				/>
			)}
		</ReadBeside>
	)
}
