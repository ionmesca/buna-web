// The editor's steps and tips. Return opens the next one, Backspace in an empty one folds it away.
import type { KeyboardEvent, ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { type LineRow, rowKey } from "../draft"
import {
	AddRow,
	FIELD_ROW,
	FIELD_TEXT,
	LEAD,
	RemoveRow,
	ROWS,
	Section,
	useRowFocus,
} from "./EditSection"

/** One line of a step, with the room its field has around it. */
const LINE = "h-[calc(1lh+var(--spacing-sm)*2)]"

function Line(props: {
	name: string
	placeholder: string
	mark: ReactNode
	text: string
	onText(text: string): void
	/** Return: a new line under this one. */
	onNext(): void
	/** Backspace with nothing left to delete. */
	onFold?(): void
	onRemove(): void
}) {
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.nativeEvent.isComposing) return
		if (event.key === "Enter" && !event.shiftKey) {
			event.preventDefault()
			props.onNext()
		}
		if (event.key === "Backspace" && props.text === "" && props.onFold) {
			event.preventDefault()
			props.onFold()
		}
	}
	return (
		<li className={cn(FIELD_ROW, "flex items-start gap-md px-lg py-[2px] text-reading")}>
			<span aria-hidden className={cn(LEAD, LINE)}>
				{props.mark}
			</span>
			<textarea
				data-first
				aria-label={props.name}
				placeholder={props.placeholder}
				rows={1}
				value={props.text}
				onKeyDown={onKeyDown}
				onChange={(event) => props.onText(event.target.value)}
				className={cn(FIELD_TEXT, "flex-1 resize-none py-sm text-reading [field-sizing:content]")}
			/>
			<span className={cn("flex items-center", LINE)}>
				<RemoveRow name={props.name} onRemove={props.onRemove} />
			</span>
		</li>
	)
}

export function LineRows({
	label,
	noun,
	mark,
	rows,
	onChange,
}: {
	label: string
	/** "Step", "Tip": names each row for assistive tech, and the Add row. */
	noun: string
	/** What leads each row, as on the Read page: the step's number, a tip's mark. */
	mark(index: number): ReactNode
	rows: LineRow[]
	onChange(rows: LineRow[]): void
}) {
	const focus = useRowFocus()
	const add = (at: number) => {
		onChange([...rows.slice(0, at), { key: rowKey(), text: "" }, ...rows.slice(at)])
		focus.field(at)
	}
	const remove = (index: number) => onChange(rows.filter((_, i) => i !== index))
	return (
		<Section label={label}>
			<div ref={focus.card} className="contents">
				<ol className={ROWS}>
					{rows.map((row, index) => (
						<Line
							key={row.key}
							name={`${noun} ${index + 1}`}
							placeholder={noun}
							mark={mark(index)}
							text={row.text}
							onText={(text) => onChange(rows.map((r, i) => (i === index ? { ...r, text } : r)))}
							onNext={() => add(index + 1)}
							onFold={
								index === 0
									? undefined
									: () => {
											remove(index)
											focus.field(index - 1)
										}
							}
							onRemove={() => {
								remove(index)
								focus.removed(index, rows.length - 1)
							}}
						/>
					))}
				</ol>
				<AddRow
					label={`Add ${noun.toLowerCase()}`}
					first={rows.length === 0}
					onAdd={() => add(rows.length)}
				/>
			</div>
		</Section>
	)
}
