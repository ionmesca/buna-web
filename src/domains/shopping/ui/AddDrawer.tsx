// The single-field add drawers (native InputDrawer "Add item" / "Add to pantry"), opened by the
// "+" tiles through `?sheet=`. Add closes at once; the line lands on the list optimistically and the
// acknowledgement offers Undo. Enter adds; an empty field adds nothing.
import { useId, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { Button } from "@/design-system/primitives/button"
import {
	Drawer,
	DrawerContent,
	DrawerFooter,
	DrawerHeader,
	DrawerTitle,
} from "@/design-system/primitives/drawer"
import { Input } from "@/design-system/primitives/input"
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
	const [kind, setKind] = useState<ShoppingSheet>(sheet ?? "add-item")
	if (sheet && sheet !== kind) setKind(sheet)
	const copy = COPY[kind]
	const { run } = useRunAction(copy.action)
	const [name, setName] = useState("")
	const fieldId = useId()
	const field = useRef<HTMLInputElement>(null)
	const add = () => {
		const value = name.trim()
		if (!value) return
		void run(kind === "add-item" ? { name: value } : { items: [{ name: value }] })
		onClose()
	}
	return (
		<Drawer
			open={sheet !== null}
			onOpenChange={(next) => !next && onClose()}
			onOpenChangeComplete={(next) => !next && setName("")}
		>
			<DrawerContent initialFocus={field}>
				<DrawerHeader>
					<DrawerTitle>{copy.title}</DrawerTitle>
				</DrawerHeader>
				<form
					className="flex flex-col gap-lg"
					onSubmit={(event) => {
						event.preventDefault()
						add()
					}}
				>
					<label htmlFor={fieldId} className="flex flex-col gap-sm">
						<span className="text-subtitle-strong text-label-secondary">Item</span>
						<Input
							id={fieldId}
							ref={field}
							value={name}
							onChange={(event) => setName(event.currentTarget.value)}
							placeholder={copy.placeholder}
							autoCapitalize="words"
							autoComplete="off"
							enterKeyHint="done"
							maxLength={120}
						/>
					</label>
					<DrawerFooter>
						<Button type="submit" variant="affirmative" disabled={!name.trim()}>
							Add
						</Button>
					</DrawerFooter>
				</form>
			</DrawerContent>
		</Drawer>
	)
}
