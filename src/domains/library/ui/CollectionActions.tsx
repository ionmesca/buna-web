// A collection's ⋯ (native CollectionPageView menu): Rename opens the name sheet; Delete asks
// "Delete Soups?" first (its recipes stay in the Library), then the write says so with Undo.
import { useState } from "react"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { Icon } from "@/design-system/icons/Icon"
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuIcon,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/design-system/primitives/dropdown-menu"
import type { Collection } from "../types"
import { NameDrawer } from "./NameDrawer"

export interface CollectionActionsProps {
	collection: Collection
	collections: Collection[]
	onDelete(): void
}

export function CollectionActions({ collection, collections, onDelete }: CollectionActionsProps) {
	const [renaming, setRenaming] = useState(false)
	const [confirming, setConfirming] = useState(false)
	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger
					aria-label="Collection actions"
					className="grid size-(--touch-target) place-items-center rounded-full text-label-primary [@media(hover:hover)]:hover:bg-fill-hover pointer-fine:size-8"
				>
					<Icon name="more" />
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end">
					<DropdownMenuItem onClick={() => setRenaming(true)}>
						Rename
						<DropdownMenuIcon>
							<Icon name="edit" />
						</DropdownMenuIcon>
					</DropdownMenuItem>
					<DropdownMenuItem variant="destructive" onClick={() => setConfirming(true)}>
						Delete
						<DropdownMenuIcon>
							<Icon name="delete" />
						</DropdownMenuIcon>
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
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
