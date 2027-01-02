// Somebody at the table: tapped to put their name right, or because they don't eat here. Leaving it,
// whichever way, keeps the name. Whatever they are called, it is the same person.
import { useEffect, useRef, useState } from "react"
import { Avatar } from "@/design-system/components/Avatar"
import { Button } from "@/design-system/primitives/button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { Input } from "@/design-system/primitives/input"
import { namedSo } from "../table"
import type { RowPerson } from "./PeopleRow"

export function NameSheet({
	person,
	people,
	onName,
	onRemove,
	onClose,
}: {
	person: RowPerson
	/** Everybody here: two of them can't have one name. */
	people: readonly RowPerson[]
	onName: (name: string) => void
	/** Left out for the signed-in person, who stays. */
	onRemove?: () => void
	/** The sheet is closed. */
	onClose: () => void
}) {
	const [typed, setTyped] = useState(person.name)
	const [leaves, setLeaves] = useState(false)
	const [open, setOpen] = useState(true)
	const name = typed.trim()
	const other = namedSo(people, person.key, name)
	const isNew = name !== "" && !other && name !== person.name
	/** What is kept once the sheet is gone, also when the page under it goes first. */
	const keep = useRef<(() => void) | undefined>(undefined)
	useEffect(() => {
		keep.current = leaves ? onRemove : isNew ? () => onName(name) : undefined
	})
	useEffect(() => () => keep.current?.(), [])
	return (
		<Drawer
			open={open}
			onOpenChange={setOpen}
			onOpenChangeComplete={(nowOpen) => {
				if (!nowOpen) onClose()
			}}
		>
			<DrawerContent size="narrow" data-density="comfortable">
				<DrawerHeader>
					<DrawerTitle>{(!other && name) || person.name}</DrawerTitle>
				</DrawerHeader>
				<div className="flex items-center gap-lg">
					<Avatar name={person.name} picture={person.picture} size={76} />
					<Input
						aria-label="Name"
						aria-invalid={other ? true : undefined}
						value={typed}
						maxLength={30}
						autoComplete="off"
						enterKeyHint="done"
						onChange={(event) => setTyped(event.target.value)}
						onKeyDown={(event) => {
							if (event.key !== "Enter" || event.nativeEvent.isComposing) return
							// Closed, the person who was tapped has the focus: this Enter is not for them.
							event.preventDefault()
							if (!other) setOpen(false)
						}}
					/>
				</div>
				{other ? (
					<p role="alert" className="text-pretty text-body text-error-ink">
						There is already a {other.name} here.
					</p>
				) : null}
				{onRemove ? (
					<Button
						variant="destructive"
						size="block"
						onClick={() => {
							setLeaves(true)
							setOpen(false)
						}}
					>
						Remove
					</Button>
				) : null}
			</DrawerContent>
		</Drawer>
	)
}
