// The Library's sheets, driven by its URL (`sheet=import`, `sheet=collection`, `review=<job>`) and
// the picker's local state: bring recipes in, name a new collection, review an import, file a
// recipe into collections. Without the assistant there is no import sheet.
import { useAssistant } from "@/backend"
import { useCollections } from "../data"
import { CollectionPicker } from "./CollectionPicker"
import { ReviewDialog } from "./ImportReview"
import { type ImportMode, ImportSheet } from "./ImportSheet"
import { NameDrawer } from "./NameDrawer"
import type { LeaveGuard } from "./ReviewEditor"
import type { LibrarySearch } from "./search"

export interface LibrarySheetsProps {
	search: LibrarySearch
	onSearch(patch: LibrarySearch): void
	importMode: ImportMode
	picking: { id: string; title: string } | null
	onPicked(): void
	/** The route's blocker asks this before Back or a link leaves a form with edits. */
	leaveGuard?: LeaveGuard
}

export function LibrarySheets({
	search,
	onSearch,
	importMode,
	picking,
	onPicked,
	leaveGuard,
}: LibrarySheetsProps) {
	const collections = useCollections()
	const assistant = useAssistant()
	return (
		<>
			<ImportSheet
				open={search.sheet === "import" && assistant}
				mode={importMode}
				leaveGuard={leaveGuard}
				onOpenChange={(open) => onSearch({ sheet: open ? "import" : undefined })}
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
