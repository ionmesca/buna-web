import { createFileRoute } from "@tanstack/react-router"
import { CollectionScreen } from "@/domains/library"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /library/collections/$collectionId (S5): a collection, or the Cooked and Archived shelves.
export const Route = createFileRoute("/library/collections/$collectionId")({
	component: Collection,
})

function Collection() {
	const { collectionId } = Route.useParams()
	return <CollectionScreen key={collectionId} collectionId={collectionId} Frame={ScreenFrame} />
}
