// A collection's ⋯ (native CollectionPageView menu): Rename opens the name sheet; Delete asks
// "Delete Soups?" first (its recipes stay in the Library), then the write says so with Undo.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { Icon } from "@/design-system/icons/Icon"
import { buttonVariants } from "@/design-system/primitives/button"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
import type { Collection } from "../types"
import { NameDrawer } from "./NameDrawer"

export interface CollectionActionsProps {
	collection: Collection
	collections: Collection[]
	onDelete(): void
}

export function CollectionActions({ collection, collections, onDelete }: CollectionActionsProps) {
	const [renaming, setRenaming] = useState(false)
	useClosedWhenHidden(setRenaming)
	const [confirming, setConfirming] = useState(false)
	useClosedWhenHidden(setConfirming)
	return (
		<>
			<AdaptiveMenu
				label="Collection actions"
				title={collection.name}
				align="end"
				sections={[
					{
						rows: [
							{ label: "Rename", icon: "edit", onSelect: () => setRenaming(true) },
							{
								label: "Delete",
								icon: "delete",
								destructive: true,
								onSelect: () => setConfirming(true),
							},
						],
					},
				]}
				trigger={
					<button
						type="button"
						aria-label="Collection actions"
						data-tip=""
						className={cn(
							// The phone's deep-page circle beside ‹ (ScreenFrame); a quiet glyph in the desktop header.
							buttonVariants({ variant: "chrome", size: "icon" }),
							"desktop:size-(--icon-button) desktop:bg-transparent desktop:text-subtitle desktop:shadow-none",
						)}
					>
						<Icon name="more" />
					</button>
				}
			/>
			<NameDrawer
				open={renaming}
				onOpenChange={setRenaming}
				collections={collections}
				renaming={collection}
			/>
			<ConfirmDialog
				open={confirming}
				onOpenChange={setConfirming}
				title={`Delete ${collection.name}?`}
				description="Recipes stay in your library."
				confirmLabel="Delete collection"
				onConfirm={onDelete}
			/>
		</>
	)
}
