// One shelf (native CollectionPageView): its recipes, newest filed first, as cards or rows; a
// collection's ⋯ renames or deletes it (Delete asks, then says "Deleted Soups" with Undo and goes
// back to the Library). Cooked and Archived are shelves the Library keeps: no rename, no delete,
// and an archived recipe's menu offers Restore and Delete forever.
import { type ReactNode, useState } from "react"
import { useRunAction, useRunner } from "@/actions"
import { EmptyState } from "@/design-system/components/EmptyState"
import { SkeletonGate } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import { useCollections, useLibrary } from "../data"
import { recipeCountLine } from "../rules"
import { shelfCards } from "../shelves"
import { CollectionActions } from "./CollectionActions"
import { CollectionPicker } from "./CollectionPicker"
import { GridSkeleton, RecipeGrid, RestOfLibrary } from "./RecipeGrid"

/** The frame the route wraps the page in (the shell's ScreenFrame). */
export type FrameComponent = (props: {
	title: string
	actions?: ReactNode
	back?: { href: string; action: string; label: string }
	children: ReactNode
}) => ReactNode

export interface CollectionScreenProps {
	collectionId: string
	Frame: FrameComponent
}

const BACK = { href: "/library", action: "go_library", label: "Library" }

const EMPTY: Record<string, { title: string; message: string }> = {
	cooked: { title: "Nothing cooked yet", message: "Recipes you've made show up here." },
	archived: {
		title: "Nothing archived",
		message: "Recipes you archive land here, and you can restore them anytime.",
	},
	collection: {
		title: "No recipes yet",
		message: "Add recipes from their ⋯ menu, or ask Buna to fill it.",
	},
}

export function CollectionScreen({ collectionId, Frame }: CollectionScreenProps) {
	const library = useLibrary()
	const collections = useCollections()
	const runner = useRunner()
	const deleting = useRunAction("delete_collection")
	const [picking, setPicking] = useState<{ id: string; title: string } | null>(null)
	const loading = library.status === "loading" || collections.status === "loading"
	const live = collections.status === "ready" ? collections.data : []
	const recipes = library.status === "ready" ? library.items : []
	const shelf = shelfCards(recipes, live).find((card) => card.id === collectionId)
	const collection = live.find((c) => c.id === collectionId)
	if (!loading && !shelf)
		return (
			<Frame title="Collection" back={BACK}>
				<EmptyState
					icon="stack"
					title="This collection isn't here"
					message="It may have been deleted. Your recipes are still in the Library."
				/>
			</Frame>
		)
	const onDelete = async () => {
		if (!collection) return
		const result = await deleting.run({ collectionId: collection.id })
		if (result.ok) void runner.run("go_library", {}, { source: "pointer" })
	}
	const empty = EMPTY[shelf?.system ?? "collection"] ?? EMPTY.collection
	return (
		<Frame
			title={shelf?.name ?? ""}
			back={BACK}
			actions={
				collection ? (
					<CollectionActions collection={collection} collections={live} onDelete={onDelete} />
				) : null
			}
		>
			<div className="flex flex-col gap-lg px-lg pb-[calc(var(--chrome-height)+var(--chrome-bottom-inset)+var(--spacing-xl))] desktop:pt-lg desktop:pb-xxl">
				{library.status === "error" ? (
					<EmptyState
						icon="warning"
						title="Couldn't load your library"
						message={library.error.message}
						action={<Button onClick={library.retry}>Retry</Button>}
					/>
				) : (
					<SkeletonGate loading={loading} skeleton={<GridSkeleton />}>
						{shelf ? (
							<div className="flex flex-col gap-xl">
								<p className="text-subtitle text-label-secondary">{recipeCountLine(shelf.count)}</p>
								{shelf.members.length === 0 ? (
									<EmptyState icon="stack" title={empty?.title ?? ""} message={empty?.message} />
								) : (
									<RecipeGrid
										recipes={shelf.members}
										view="grid"
										now={Date.now()}
										trial={live.find((c) => c.isTrial)}
										collection={
											collection ? { id: collection.id, name: collection.name } : undefined
										}
										onReview={() => {}}
										onPickCollections={setPicking}
									/>
								)}
								<RestOfLibrary library={library} />
							</div>
						) : null}
					</SkeletonGate>
				)}
			</div>
			<CollectionPicker recipe={picking} onClose={() => setPicking(null)} />
		</Frame>
	)
}
