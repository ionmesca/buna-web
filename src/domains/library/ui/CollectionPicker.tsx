// "Add to collection" (native CollectionPicker.swift): every collection as a row with a check disc
// when the recipe is in it and a ring when not; a tap files or unfiles it at once ("Added to Soups",
// Undo). "New collection" turns into a field in place: Create makes it and files the recipe there.
import { type FormEvent, useId, useState } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { FIELD_ROW, FIELD_TEXT } from "@/design-system/components/EditorCard"
import { EmptyState } from "@/design-system/components/EmptyState"
import { SkeletonBlock } from "@/design-system/components/Skeleton"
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
import { focusInPlace } from "@/design-system/primitives/sheet-keyboard"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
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
							<DrawerDescription className="line-clamp-1">{recipe.title}</DrawerDescription>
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
				title="Couldn't load your collections"
				message={collections.error.message}
				action={<Button onClick={collections.retry}>Retry</Button>}
			/>
		)
	if (collections.status !== "ready") return <PickerSkeleton detail />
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
						className="gap-md py-md"
						aria-pressed={filed}
						aria-description={filed ? "In this collection" : "Not in this collection"}
						onClick={() => toggle(collection, filed)}
					>
						<span className="flex min-w-0 flex-col gap-px">
							<span className="truncate text-body">{collection.name}</span>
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
		<span className="grid size-[22px] shrink-0 place-items-center rounded-full bg-selection-solid text-selection-on-solid">
			<Icon name="check" size="xs" />
		</span>
	) : (
		<span className="size-[22px] shrink-0 rounded-full border-[1.5px] border-separator" />
	)
}

/** The rows on their way, at their own height; `detail` when they have a second line. */
export function PickerSkeleton({ detail = false }: { detail?: boolean }) {
	return (
		<DrawerSection aria-busy="true" className="shrink-0">
			{[0, 1, 2].map((index) => (
				<span key={index} aria-hidden className="flex items-center justify-between px-lg py-md">
					<span className="flex flex-1 flex-col gap-px">
						<span className="flex h-lh items-center text-body">
							<SkeletonBlock className="h-md w-2/5" />
						</span>
						{detail ? (
							<span className="flex h-lh items-center text-caption">
								<SkeletonBlock className="h-2.5 w-1/5" />
							</span>
						) : null}
					</span>
					<Mark filed={false} />
				</span>
			))}
		</DrawerSection>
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
	useClosedWhenHidden(setNaming)
	const [name, setName] = useState("")
	const create = useRunAction("create_collection")
	const file = useRunAction("file_recipes")
	const problem = collectionNameProblem(name, collections)
	if (!naming)
		return (
			<Button
				variant="row"
				className="justify-start gap-md py-md text-body"
				onClick={() => setNaming(true)}
			>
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
	const wrong = name.trim() !== "" && problem ? problem : undefined
	return (
		<form
			onSubmit={submit}
			className={cn(FIELD_ROW, "flex items-center gap-md rounded-b-card py-xs pr-xs pl-lg")}
		>
			<div className="flex min-w-0 flex-1 flex-col">
				<input
					aria-label="Name the collection"
					// The row the person just pressed became this field.
					ref={focusInPlace}
					value={name}
					placeholder="Name the collection"
					aria-invalid={wrong ? true : undefined}
					aria-describedby={wrong ? id : undefined}
					onChange={(event) => setName(event.target.value)}
					className={FIELD_TEXT}
				/>
				{wrong ? (
					<p id={id} role="status" className="text-caption text-error-ink">
						{wrong}
					</p>
				) : null}
			</div>
			<Button
				type="submit"
				variant="quiet"
				className="text-subtitle-strong text-label-primary"
				disabled={Boolean(problem) || create.pending}
			>
				Create
			</Button>
		</form>
	)
}
