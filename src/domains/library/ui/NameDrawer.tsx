// Naming a collection (native InputDrawer): "New collection" with Create, or "Rename collection"
// with Rename. The name is checked as it is typed (empty, too long, already used); the write runs
// through the runner, whose acknowledgement carries Undo. The sheet closes when the write lands.
import { useState } from "react"
import { useRunAction } from "@/actions"
import { InputDrawer, InputDrawerField } from "@/design-system/components/InputDrawer"
import { HoldOpen, useOwnClose } from "@/design-system/presence"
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
			{(form) => <NameForm {...form} onOpenChange={onOpenChange} />}
		</HoldOpen>
	)
}

function NameForm({
	collections,
	renaming,
	onCreated,
	onOpenChange: change,
}: Omit<NameDrawerProps, "open">) {
	const onOpenChange = useOwnClose(change)
	const [name, setName] = useState(renaming?.name ?? "")
	const [landed, setLanded] = useState(false)
	const create = useRunAction("create_collection")
	const rename = useRunAction("rename_collection")
	const problem = collectionNameProblem(name, collections, renaming?.id)
	const pending = create.pending || rename.pending
	const unchanged = renaming !== undefined && name.trim() === renaming.name

	const submit = async () => {
		if (unchanged) return onOpenChange(false)
		const result = renaming
			? await rename.run({ collectionId: renaming.id, name: name.trim() })
			: await create.run({ name: name.trim() })
		if (!result.ok) return
		const made = (result.data as { collectionId?: string } | undefined)?.collectionId
		// The new name is now on the list, so the leaving sheet must not call it already used.
		setLanded(true)
		if (made) onCreated?.(made)
		onOpenChange(false)
	}
	return (
		<InputDrawer
			onOpenChange={onOpenChange}
			title={renaming ? "Rename collection" : "New collection"}
			action={renaming ? "Rename" : "Create"}
			ready={!problem && !pending}
			onSubmit={() => void submit()}
			fields={
				<InputDrawerField
					label="Name"
					value={name}
					onValueChange={setName}
					placeholder="Weeknight favourites"
					enterKeyHint="done"
					// An empty field is not a mistake yet; the dimmed button says enough.
					problem={landed || name === "" ? null : problem}
				/>
			}
		/>
	)
}
