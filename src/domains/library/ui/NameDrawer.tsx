// Naming a collection (native InputDrawer): "New collection" with Create, or "Rename collection"
// with Rename. The name is checked as it is typed (empty, too long, already used); the write runs
// through the runner, whose acknowledgement carries Undo. The sheet closes when the write lands.
import { type FormEvent, useId, useState } from "react"
import { useRunAction } from "@/actions"
import { HoldOpen } from "@/design-system/presence"
import { Button } from "@/design-system/primitives/button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { Input } from "@/design-system/primitives/input"
import { collectionNameProblem } from "../rules"
import type { Collection } from "../types"

export interface NameDrawerProps {
	open: boolean
	onOpenChange(open: boolean): void
	collections: Collection[]
	/** Renaming this collection; absent to make a new one. */
	renaming?: Collection
	/** After a new collection is made: its id. */
	onCreated?(collectionId: string): void
}

export function NameDrawer({ open, onOpenChange, ...rest }: NameDrawerProps) {
	return (
		<HoldOpen value={open && rest}>
			{(form) => (
				<Drawer open onOpenChange={onOpenChange}>
					<DrawerContent>
						<NameForm {...form} onDone={() => onOpenChange(false)} />
					</DrawerContent>
				</Drawer>
			)}
		</HoldOpen>
	)
}

function NameForm({
	collections,
	renaming,
	onCreated,
	onDone,
}: Omit<NameDrawerProps, "open" | "onOpenChange"> & { onDone(): void }) {
	const id = useId()
	const [name, setName] = useState(renaming?.name ?? "")
	const [touched, setTouched] = useState(false)
	const [landed, setLanded] = useState(false)
	const create = useRunAction("create_collection")
	const rename = useRunAction("rename_collection")
	const problem = collectionNameProblem(name, collections, renaming?.id)
	const pending = create.pending || rename.pending
	const unchanged = renaming !== undefined && name.trim() === renaming.name

	const submit = async (event: FormEvent) => {
		event.preventDefault()
		setTouched(true)
		if (problem || pending) return
		if (unchanged) return onDone()
		const result = renaming
			? await rename.run({ collectionId: renaming.id, name: name.trim() })
			: await create.run({ name: name.trim() })
		if (!result.ok) return
		const made = (result.data as { collectionId?: string } | undefined)?.collectionId
		// The new name is now on the list, so the leaving sheet must not call it already used.
		setLanded(true)
		if (made) onCreated?.(made)
		onDone()
	}
	const shown = touched && !landed && name.length > 0 ? problem : null
	return (
		<form onSubmit={submit} className="flex flex-col gap-lg">
			<DrawerHeader>
				<DrawerTitle>{renaming ? "Rename collection" : "New collection"}</DrawerTitle>
			</DrawerHeader>
			<label htmlFor={id} className="flex flex-col gap-xs">
				<span className="px-xs text-group-label text-label-secondary">Name</span>
				<Input
					id={id}
					autoFocus
					value={name}
					placeholder="Weeknight favourites"
					aria-invalid={shown ? true : undefined}
					aria-describedby={shown ? `${id}-problem` : undefined}
					onValueChange={(value) => {
						setName(value)
						setTouched(true)
					}}
				/>
				{shown ? (
					<span id={`${id}-problem`} className="px-xs text-caption text-error-ink">
						{shown}
					</span>
				) : null}
			</label>
			<Button type="submit" variant="affirmative" disabled={Boolean(problem) || pending}>
				{renaming ? "Rename" : "Create"}
			</Button>
		</form>
	)
}
