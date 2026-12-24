// "Add to collection" (native CollectionPicker.swift): every collection as a row with a check disc
// when the recipe is in it and a ring when not; a tap files or unfiles it at once ("Added to Soups",
// Undo). "New collection" turns into a field in place: Create makes it and files the recipe there.
import { type FormEvent, useId, useState } from "react"
import { useRunAction } from "@/actions"
import { EmptyState } from "@/design-system/components/EmptyState"
import { Icon } from "@/design-system/icons/Icon"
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
import { Input } from "@/design-system/primitives/input"
import { useCollections } from "../data"
import { collectionNameProblem, recipeCountLine } from "../rules"
import type { Collection } from "../types"

export interface CollectionPickerProps {
	/** The recipe being filed; null keeps the sheet closed. */
	recipe: { id: string; title: string } | null
	onClose(): void
}

export function CollectionPicker({ recipe, onClose }: CollectionPickerProps) {
	return (
		<HoldOpen value={recipe}>
			{(recipe) => (
				<Drawer
					open
					onOpenChange={(open) => {
						if (!open) onClose()
					}}
				>
					<DrawerContent>
						<DrawerHeader>
							<DrawerTitle>Add to collection</DrawerTitle>
							<DrawerDescription>{recipe.title}</DrawerDescription>
						</DrawerHeader>
						<PickerRows recipeId={recipe.id} />
					</DrawerContent>
				</Drawer>
			)}
		</HoldOpen>
	)
}

function PickerRows({ recipeId }: { recipeId: string }) {
	const collections = useCollections()
	const file = useRunAction("file_recipes")
	const unfile = useRunAction("unfile_recipes")
	if (collections.status === "error")
		return (
			<EmptyState
				art="toast"
				icon="warning"
				title="Couldn't load your collections"
				message={collections.error.message}
				action={<Button onClick={collections.retry}>Retry</Button>}
			/>
		)
	if (collections.status !== "ready") return <div className="h-24" aria-busy />
	const toggle = (collection: Collection, filed: boolean) =>
		void (filed ? unfile : file).run({ collectionId: collection.id, recipeIds: [recipeId] })
	return (
		<DrawerSection>
			{collections.data.map((collection) => {
				const filed = collection.recipeIds.includes(recipeId)
				return (
					<Button
						key={collection.id}
						variant="row"
						aria-pressed={filed}
						aria-description={filed ? "In this collection" : "Not in this collection"}
						onClick={() => toggle(collection, filed)}
					>
						<span className="flex min-w-0 flex-col">
							<span className="truncate">{collection.name}</span>
							<span className="text-caption text-label-secondary">
								{recipeCountLine(collection.count)}
							</span>
						</span>
						<Mark filed={filed} />
					</Button>
				)
			})}
			<NewCollectionRow recipeId={recipeId} collections={collections.data} />
		</DrawerSection>
	)
}

/** Native's marks: a green disc with a check when filed, a quiet ring when not. */
export function Mark({ filed }: { filed: boolean }) {
	return filed ? (
		<span className="grid size-7 shrink-0 place-items-center rounded-full bg-selection-solid text-selection-on-solid">
			<Icon name="check" size="sm" />
		</span>
	) : (
		<span className="size-7 shrink-0 rounded-full border-[1.5px] border-separator" />
	)
}

function NewCollectionRow({
	recipeId,
	collections,
}: {
	recipeId: string
	collections: Collection[]
}) {
	const id = useId()
	const [naming, setNaming] = useState(false)
	const [name, setName] = useState("")
	const create = useRunAction("create_collection")
	const file = useRunAction("file_recipes")
	const problem = collectionNameProblem(name, collections)
	if (!naming)
		return (
			<Button variant="row" className="justify-start gap-md" onClick={() => setNaming(true)}>
				<Icon name="add" />
				New collection
			</Button>
		)
	const submit = async (event: FormEvent) => {
		event.preventDefault()
		if (problem || create.pending) return
		const made = await create.run({ name: name.trim() })
		const collectionId = made.ok
			? (made.data as { collectionId?: string } | undefined)?.collectionId
			: undefined
		if (!collectionId) return
		await file.run({ collectionId, recipeIds: [recipeId] })
		setNaming(false)
		setName("")
	}
	return (
		<form onSubmit={submit} className="flex items-start gap-sm px-md py-sm">
			<label htmlFor={id} className="sr-only">
				Name the collection
			</label>
			<Input
				id={id}
				autoFocus
				value={name}
				placeholder="Name the collection"
				aria-invalid={name && problem ? true : undefined}
				onValueChange={setName}
			/>
			<Button type="submit" variant="ordinary" disabled={Boolean(problem) || create.pending}>
				Create
			</Button>
		</form>
	)
}
