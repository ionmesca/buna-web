// Buna's own first question: who eats here. One sentence, and everyone it names joins the table as it is
// typed. Whoever the kitchen knows is tapped to put their name right, or to leave; until then the sentence
// is where a name is changed.
import { useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { FIELD } from "@/design-system/primitives/input"
import type { KitchenPerson } from "../data"
import { personOf } from "../table"
import { Failure, Frame, MainButton, QuietButton } from "./Frame"
import { NameSheet } from "./NameSheet"
import { PeopleRow, type RowPerson } from "./PeopleRow"

type Seated = RowPerson & Pick<KitchenPerson, "you">

interface TableStepProps {
	text: string
	/** Everyone the kitchen knows, the signed-in person first. */
	people: readonly Seated[]
	/** Those the sentence names. */
	joining: readonly RowPerson[]
	onText: (text: string) => void
	onName: (key: string, name: string) => void
	onRemove: (key: string) => void
	onNext: () => void
	/** Those who join are on their way. */
	saving: boolean
	onBack: () => void
	onSkip: () => void
	skipping: boolean
	error: string | null
}

/** The table, and the sheet of whoever is tapped. */
function Seats({
	people,
	joining,
	onName,
	onRemove,
	onField,
}: Pick<TableStepProps, "people" | "joining" | "onName" | "onRemove"> & {
	/** To the sentence. */
	onField: () => void
}) {
	const [open, setOpen] = useState<string>()
	const table = useRef<HTMLDivElement>(null)
	const person = personOf(people, open)
	const all = [...people, ...joining]
	const remove = (key: string) => {
		onRemove(key)
		// Their seat is gone. In the field, a phone's keyboard would come up over Undo.
		table.current?.querySelector("button")?.focus()
	}
	return (
		<>
			<div
				ref={table}
				className="flex min-h-56 flex-col justify-center rounded-panel bg-surface p-lg split:min-h-[27rem] split:p-xxl"
			>
				<PeopleRow
					people={all}
					onOpen={(key) => (personOf(people, key) ? setOpen(key) : onField())}
				/>
			</div>
			{person ? (
				<NameSheet
					key={open}
					person={person}
					people={all}
					onName={(name) => onName(person.key, name)}
					onRemove={person.you ? undefined : () => remove(person.key)}
					onClose={() => setOpen(undefined)}
				/>
			) : null}
		</>
	)
}

export function TableStep({
	text,
	people,
	joining,
	onText,
	onName,
	onRemove,
	onNext,
	saving,
	onBack,
	onSkip,
	skipping,
	error,
}: TableStepProps) {
	const field = useRef<HTMLTextAreaElement>(null)
	const toField = () => field.current?.focus()
	const isAlone = people.length + joining.length < 2
	return (
		<Frame
			title="Who eats with you?"
			onBack={onBack}
			picture={
				<Seats
					people={people}
					joining={joining}
					onName={onName}
					onRemove={onRemove}
					onField={toField}
				/>
			}
			footer={
				<>
					<Failure>{error}</Failure>
					<MainButton onClick={onNext} busy={saving}>
						{isAlone && !text.trim() ? "Just me" : "Next"}
					</MainButton>
					<QuietButton onClick={onSkip} disabled={skipping}>
						Skip for now
					</QuietButton>
				</>
			}
		>
			<textarea
				ref={field}
				value={text}
				readOnly={saving}
				onChange={(event) => onText(event.target.value)}
				onKeyDown={(event) => {
					if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
					event.preventDefault()
					onNext()
				}}
				aria-label="Who eats with you?"
				placeholder={people.length > 1 ? "Someone else" : "Tom and the kids, Noah and Ida"}
				rows={2}
				maxLength={300}
				enterKeyHint="next"
				className={cn(FIELD, "resize-none rounded-card py-md")}
			/>
		</Frame>
	)
}
