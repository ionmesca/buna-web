// The single-field add drawers (native InputDrawer "Add item" / "Add to pantry"), opened by the
// "+" tiles through `?sheet=`. Add closes at once; the line lands on the list optimistically and the
// acknowledgement offers Undo. Enter adds; an empty field adds nothing.
import { useState } from "react"
import { useRunAction } from "@/actions"
import { InputDrawer, InputDrawerField } from "@/design-system/components/InputDrawer"
import { HoldOpen } from "@/design-system/presence"
import type { ShoppingSheet } from "../search"

const COPY = {
	"add-item": { title: "Add item", placeholder: "Add item", action: "add_shopping_item" },
	"add-pantry": {
		title: "Add to pantry",
		placeholder: "Add to pantry",
		action: "add_pantry_items",
	},
} as const

export function AddDrawer({ sheet, onClose }: { sheet: ShoppingSheet | null; onClose(): void }) {
	return <HoldOpen value={sheet}>{(kind) => <AddForm kind={kind} onClose={onClose} />}</HoldOpen>
}

function AddForm({ kind, onClose }: { kind: ShoppingSheet; onClose(): void }) {
	const copy = COPY[kind]
	const { run } = useRunAction(copy.action)
	const [name, setName] = useState("")
	const value = name.trim()
	return (
		<InputDrawer
			onOpenChange={(open) => !open && onClose()}
			title={copy.title}
			action="Add"
			ready={value !== ""}
			onSubmit={() => {
				void run(kind === "add-item" ? { name: value } : { items: [{ name: value }] })
				onClose()
			}}
			fields={
				<InputDrawerField
					label="Item"
					value={name}
					onValueChange={setName}
					placeholder={copy.placeholder}
					autoCapitalize="words"
					enterKeyHint="done"
					maxLength={120}
				/>
			}
		/>
	)
}
