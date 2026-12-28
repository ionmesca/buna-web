// What opens over the Library or beside it, driven by its URL (`sheet=import`, `sheet=collection`,
// `review=<job>`) and the picker's local state: add a recipe, name a new collection, review an import, file
// a recipe into collections. Without the assistant nothing is imported, so there is no Add a recipe.
import { useAssistant } from "@/backend"
import { useCollections } from "../data"
import { AddRecipe } from "./AddRecipe"
import { CollectionPicker } from "./CollectionPicker"
import { ReviewDialog } from "./ImportReview"
import { NameDrawer } from "./NameDrawer"
import type { LeaveGuard } from "./ReviewEditor"
import type { Card } from "./SurpriseMe"
import type { LibrarySearch } from "./search"
import { WriteSheet } from "./WriteSheet"

const IN_WORDS = { mode: "text" } as const

export interface LibrarySheetsProps {
	search: LibrarySearch
	onSearch(patch: LibrarySearch): void
	/** Asked for by its words alone (an empty Library's door): only their sheet opens. */
	inWords: boolean
	/** The shell's card beside the page, where there is room for one. */
	Card?: Card
	/** Reads a recipe beside the page, where there is room. */
	onRead?(recipeId: string): void
	picking: { id: string; title: string } | null
	onPicked(): void
	/** The route's blocker asks this before Back or a link leaves a form with edits. */
	leaveGuard?: LeaveGuard
}

export function LibrarySheets({
	search,
	onSearch,
	inWords,
	Card,
	onRead,
	picking,
	onPicked,
	leaveGuard,
}: LibrarySheetsProps) {
	const collections = useCollections()
	const adding = useAssistant() && search.sheet === "import"
	const close = () => onSearch({ sheet: undefined })
	return (
		<>
			<AddRecipe
				open={adding && !inWords}
				aside={Boolean(search.review)}
				{...{ Card, onRead, leaveGuard }}
				onClose={close}
				onReview={(review) => onSearch({ review })}
			/>
			<WriteSheet
				writing={adding && inWords ? IN_WORDS : null}
				onClose={close}
				leaveGuard={leaveGuard}
			/>
			<NameDrawer
				open={search.sheet === "collection"}
				onOpenChange={(open) => onSearch({ sheet: open ? "collection" : undefined })}
				collections={collections.status === "ready" ? collections.data : []}
			/>
			<ReviewDialog
				jobId={search.review ?? null}
				onClose={() => onSearch({ review: undefined })}
				leaveGuard={leaveGuard}
			/>
			<CollectionPicker recipe={picking} onClose={onPicked} />
		</>
	)
}
