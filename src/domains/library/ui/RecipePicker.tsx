// "Add recipes" (the desktop collection head's door; native files one recipe at a time from its ⋯):
// every recipe in the Library as a row with the picker's marks, a check disc when it is in this
// collection and a ring when not. A tap files or unfiles it at once ("Added to Soups", Undo). The
// Library's later pages arrive on their own; one that fails says so with Retry.
import { useRunAction } from "@/actions"
import { EmptyState } from "@/design-system/components/EmptyState"
import { HoldOpen } from "@/design-system/presence"
import { Button } from "@/design-system/primitives/button"
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerSection,
	DrawerTitle,
} from "@/design-system/primitives/drawer"
import { useLibrary } from "../data"
import type { Collection } from "../types"
import { Mark, PickerSkeleton } from "./CollectionPicker"
import { RestOfLibrary } from "./RecipeGrid"

export interface RecipePickerProps {
	/** The collection being filled; null keeps the sheet closed. */
	collection: Collection | null
	onClose(): void
}

export function RecipePicker({ collection, onClose }: RecipePickerProps) {
	return (
		<HoldOpen value={collection}>
			{(collection) => (
				<Drawer
					open
					onOpenChange={(open) => {
						if (!open) onClose()
					}}
				>
					<DrawerContent>
						<DrawerHeader>
							<DrawerTitle>Add recipes</DrawerTitle>
							<DrawerDescription className="line-clamp-1">{collection.name}</DrawerDescription>
						</DrawerHeader>
						<PickerRows collection={collection} />
					</DrawerContent>
				</Drawer>
			)}
		</HoldOpen>
	)
}

function PickerRows({ collection }: { collection: Collection }) {
	const library = useLibrary()
	const file = useRunAction("file_recipes")
	const unfile = useRunAction("unfile_recipes")
	if (library.status === "error")
		return (
			<EmptyState
				art="toast"
				title="Couldn't load your library"
				message={library.error.message}
				action={<Button onClick={library.retry}>Retry</Button>}
			/>
		)
	if (library.status !== "ready") return <PickerSkeleton />
	const recipes = library.items.filter((recipe) => !recipe.archived)
	if (recipes.length === 0 && !library.hasMore)
		return <EmptyState art="cookbook" title="No recipes yet" message="Import one to start." />
	return (
		<>
			{/* The drawer's body scrolls; the card keeps its height instead of clipping rows. */}
			<DrawerSection className="shrink-0">
				{recipes.map((recipe) => {
					const filed = collection.recipeIds.includes(recipe.id)
					return (
						<Button
							key={recipe.id}
							variant="row"
							className="gap-md py-md"
							aria-pressed={filed}
							aria-description={filed ? "In this collection" : "Not in this collection"}
							onClick={() =>
								void (filed ? unfile : file).run({
									collectionId: collection.id,
									recipeIds: [recipe.id],
								})
							}
						>
							<span className="min-w-0 truncate text-body">{recipe.title}</span>
							<Mark filed={filed} />
						</Button>
					)
				})}
			</DrawerSection>
			{library.hasMore && !library.moreError ? <div className="h-12 shrink-0" aria-busy /> : null}
			<RestOfLibrary library={library} />
		</>
	)
}
