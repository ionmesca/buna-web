// An editor's rows of plain lines (steps, tips, an import's ingredients). Return opens the next one,
// Backspace in an empty one folds it away. A line the source was unclear about stands on a muted
// wash behind a warning rule, and its field says why (native ImportReviewView's low-confidence row).
import { type KeyboardEvent, type ReactNode, useId } from "react"
import { cn } from "../cn"
import {
	AddRow,
	EditorSection,
	FIELD_ROW,
	FIELD_TEXT,
	LEAD,
	RemoveRow,
	ROWS,
	useRowFocus,
} from "./EditorCard"

/** The ground of anything the source left in doubt (advisory warning is ink, never a fill). */
export const DOUBTED =
	"relative bg-muted before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-warning-ink before:content-['']"

/** One line of a step, with the room its field has around it. */
const LINE = "h-[calc(1lh+var(--spacing-sm)*2)]"

function Line(props: {
	name: string
	placeholder: string
	mark: ReactNode
	text: string
	/** The size of the words. */
	type: string
	/** The id of what says why this line is in doubt; absent when it is not. */
	doubt?: string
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
		<li
			className={cn(
				FIELD_ROW,
				"flex items-start gap-md px-lg py-[2px]",
				props.type,
				props.doubt && cn(DOUBTED, "overflow-clip"),
			)}
		>
			{/* On the wash, a mark that is itself muted takes the card's ground. */}
			<span aria-hidden className={cn(LEAD, LINE, props.doubt && "[&>*]:bg-card")}>
				{props.mark}
			</span>
			<textarea
				data-first
				aria-label={props.name}
				aria-describedby={props.doubt}
				placeholder={props.placeholder}
				rows={1}
				value={props.text}
				onKeyDown={onKeyDown}
				onChange={(event) => props.onText(event.target.value)}
				className={cn(FIELD_TEXT, "flex-1 resize-none py-sm [field-sizing:content]", props.type)}
			/>
			<span className={cn("flex items-center", LINE)}>
				<RemoveRow name={props.name} onRemove={props.onRemove} />
			</span>
		</li>
	)
}

export interface LineRowsProps<Row extends { key: string; text: string }> {
	label: string
	/** "Step", "Tip": names each row for assistive tech, and the Add row. */
	noun: string
	/** The size of the words: steps and tips read as prose, short lines as a list. */
	type?: "text-reading" | "text-body"
	/** What leads each row, as on the Read page: the step's number, a tip's mark. */
	mark(index: number): ReactNode
	rows: Row[]
	/** What stops a save here. */
	problem?: string
	/** A new, empty row. */
	blank(): Row
	/** Lines the source was unclear about, and the words that say so. */
	doubt?: { of(row: Row): boolean; why: string }
	onChange(rows: Row[]): void
}

export function LineRows<Row extends { key: string; text: string }>({
	label,
	noun,
	type = "text-reading",
	mark,
	rows,
	problem,
	blank,
	doubt,
	onChange,
}: LineRowsProps<Row>) {
	const focus = useRowFocus()
	const why = useId()
	const add = (at: number) => {
		onChange([...rows.slice(0, at), blank(), ...rows.slice(at)])
		focus.field(at)
	}
	const remove = (index: number) => onChange(rows.filter((_, i) => i !== index))
	return (
		<EditorSection label={label} problem={problem}>
			<div ref={focus.card} className="contents">
				{doubt ? (
					<span id={why} hidden>
						{doubt.why}
					</span>
				) : null}
				<ol className={ROWS}>
					{rows.map((row, index) => (
						<Line
							key={row.key}
							name={`${noun} ${index + 1}`}
							placeholder={noun}
							mark={mark(index)}
							text={row.text}
							type={type}
							doubt={doubt?.of(row) ? why : undefined}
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
		</EditorSection>
	)
}
