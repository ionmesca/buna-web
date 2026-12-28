// One shelf (native CollectionPageView): its recipes, newest filed first, as cards or rows; a
// collection's ⋯ renames or deletes it (Delete asks, then says "Deleted Soups" with Undo and goes
// back to the Library). Cooked and Archived are shelves the Library keeps: no rename, no delete,
// and an archived recipe's menu offers Restore and Delete forever. On the desktop the shelf opens
// with its head: the cover, the name, the count, and Add recipes for a collection.
import { type ReactNode, useState } from "react"
import { useRunAction, useRunner } from "@/actions"
import type { MenuSection } from "@/design-system/components/AdaptiveMenu"
import { EmptyState, type EmptyStateProps } from "@/design-system/components/EmptyState"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { SkeletonGate } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import { SHELF_NAME } from "../browse"
import { type LibraryPages, useCollections, useLibrary } from "../data"
import { recipeCountLine } from "../rules"
import { type ShelfCard, shelfCards } from "../shelves"
import type { Collection } from "../types"
import { CollectionActions } from "./CollectionActions"
import { SHELF_GLYPH, ShelfCover } from "./CollectionCard"
import { CollectionPicker } from "./CollectionPicker"
import { type Beside, RecipeGrid, RestOfLibrary } from "./RecipeGrid"
import { RecipePicker } from "./RecipePicker"
import { ShelfSkeleton } from "./Skeletons"

/** The frame the route wraps the page in (the shell's ScreenFrame). */
export type FrameComponent = (props: {
	title: string
	/** A count beside the title. */
	badge?: ReactNode
	actions?: ReactNode
	/** What the room can do, behind its name on a phone. */
	options?: readonly MenuSection[]
	back?: { href: string; action: string; label: string }
	children: ReactNode
}) => ReactNode

export interface CollectionScreenProps {
	collectionId: string
	Frame: FrameComponent
	/** On the desktop a recipe reads beside the shelf. */
	beside?: Beside
}

const isSystemShelf = (id: string): id is keyof typeof SHELF_NAME => id in SHELF_NAME

const BACK = { href: "/library", action: "go_library", label: "Library" }

const EMPTY: Record<string, Pick<EmptyStateProps, "art" | "title" | "message">> = {
	cooked: {
		art: "egg",
		title: "Nothing cooked yet",
		message: "Recipes you've made show up here.",
	},
	archived: {
		art: "jarShelf",
		title: "Nothing archived",
		message: "Recipes you archive land here, and you can restore them anytime.",
	},
	collection: {
		art: "cookbook",
		title: "No recipes yet",
		message: "Add recipes from their ⋯ menu, or ask Buna to fill it.",
	},
}

/** A page with no shelf to show: why, and Retry when it may come back. */
function Notice({ Frame, ...state }: { Frame: FrameComponent } & EmptyStateProps) {
	return (
		<Frame title="Collection" back={BACK}>
			<EmptyState {...state} />
		</Frame>
	)
}

/** The shelf's count line; on the desktop, the head around it (the phone has its large title):
 *  the cover, the name, and Add recipes for a collection. */
function ShelfHead({ shelf, onAdd }: { shelf: ShelfCard; onAdd?(): void }) {
	return (
		<div className="flex items-center gap-md max-desktop:-mt-sm">
			<div className="w-16 shrink-0 max-desktop:hidden">
				<ShelfCover
					coverUrls={shelf.coverUrls}
					count={shelf.count}
					tagKind={shelf.tagKind}
					glyph={shelf.system && SHELF_GLYPH[shelf.system]}
				/>
			</div>
			<div className="flex min-w-0 flex-1 flex-col gap-0.5">
				<p aria-hidden className="truncate text-title text-label-primary max-desktop:hidden">
					{shelf.name}
				</p>
				<p className="text-subtitle text-label-secondary">{recipeCountLine(shelf.count)}</p>
			</div>
			{onAdd ? (
				<Button size="sm" className="max-desktop:hidden" onClick={onAdd}>
					Add recipes
				</Button>
			) : null}
		</div>
	)
}

/** The shelf's head, then its recipes (or why it has none), then any page that failed. */
function ShelfContents({
	shelf,
	trial,
	collection,
	library,
	beside,
	onPick,
	onAdd,
}: {
	shelf: ShelfCard
	trial?: Collection
	collection?: Collection
	library: LibraryPages
	beside?: Beside
	onPick(recipe: { id: string; title: string }): void
	onAdd?(): void
}) {
	const empty = EMPTY[shelf.system ?? "collection"] ?? EMPTY.collection
	return (
		<ListMotion
			layout="grid"
			order={shelf.members.length ? ["#recipes"] : []}
			className="flex flex-col gap-xl"
		>
			<ShelfHead shelf={shelf} onAdd={onAdd} />
			{shelf.members.length === 0 ? (
				<EmptyState art={empty?.art} title={empty?.title ?? ""} message={empty?.message} />
			) : (
				<div {...listItem("#recipes")}>
					<RecipeGrid
						recipes={shelf.members}
						view="grid"
						now={Date.now()}
						trial={trial}
						collection={collection ? { id: collection.id, name: collection.name } : undefined}
						beside={beside}
						onReview={() => {}}
						onPickCollections={onPick}
					/>
				</div>
			)}
			<RestOfLibrary library={library} />
		</ListMotion>
	)
}

export function CollectionScreen({ collectionId, Frame, beside }: CollectionScreenProps) {
	const library = useLibrary()
	const collections = useCollections()
	const runner = useRunner()
	const deleting = useRunAction("delete_collection")
	const [picking, setPicking] = useState<{ id: string; title: string } | null>(null)
	const [adding, setAdding] = useState(false)
	const loading = library.status === "loading" || collections.status === "loading"
	const live = collections.status === "ready" ? collections.data : []
	const recipes = library.status === "ready" ? library.items : []
	const shelf = shelfCards(recipes, live).find((card) => card.id === collectionId)
	const collection = live.find((c) => c.id === collectionId)
	if (collections.status === "error")
		return (
			<Notice
				Frame={Frame}
				art="toast"
				title="Couldn't load this collection"
				message={collections.error.message}
				action={<Button onClick={collections.retry}>Retry</Button>}
			/>
		)
	if (!loading && library.status === "ready" && !shelf)
		return (
			<Notice
				Frame={Frame}
				art="gingerbread"
				title="This collection isn't here"
				message="It may have been deleted. Your recipes are still in the Library."
			/>
		)
	const onDelete = async () => {
		if (!collection) return
		const result = await deleting.run({ collectionId: collection.id })
		if (result.ok) void runner.run("go_library", {}, { source: "pointer" })
	}
	return (
		<Frame
			title={shelf?.name ?? (isSystemShelf(collectionId) ? SHELF_NAME[collectionId] : "")}
			back={BACK}
			actions={
				collection ? (
					<CollectionActions collection={collection} collections={live} onDelete={onDelete} />
				) : null
			}
		>
			<div className="flex flex-col gap-lg px-xl desktop:px-lg desktop:pt-lg desktop:pb-xxl">
				{library.status === "error" ? (
					<EmptyState
						art="toast"
						title="Couldn't load your library"
						message={library.error.message}
						action={<Button onClick={library.retry}>Retry</Button>}
					/>
				) : (
					<SkeletonGate loading={loading} skeleton={<ShelfSkeleton />}>
						{shelf ? (
							<ShelfContents
								shelf={shelf}
								trial={live.find((c) => c.isTrial)}
								collection={collection}
								library={library}
								beside={beside}
								onPick={setPicking}
								onAdd={collection ? () => setAdding(true) : undefined}
							/>
						) : null}
					</SkeletonGate>
				)}
			</div>
			<CollectionPicker recipe={picking} onClose={() => setPicking(null)} />
			<RecipePicker
				collection={adding ? (collection ?? null) : null}
				onClose={() => setAdding(false)}
			/>
		</Frame>
	)
}
