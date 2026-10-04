// The review editor's rows (native ImportReviewView ingredient and step rows): one field per line,
// a row the extraction was unsure of on a muted wash with a leading warning rule and a spoken hint,
// a remove button per row, and "Add" at the foot. Return in a step adds the next one.
import { type KeyboardEvent, useId, useRef } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { FIELD } from "@/design-system/primitives/input"
import type { DraftLine } from "../types"

export const DOUBT_HINT = "Worth a check: we're less sure about this"

/** A doubted field's wash and rule (advisory warning is ink, never a fill). */
export const DOUBTED =
	"bg-muted shadow-[inset_3px_0_0_var(--color-warning-ink),var(--shadow-hairline)]"

export interface ReviewLinesProps {
	label: string
	/** "Ingredient", "Step": names each row for assistive tech. */
	noun: string
	lines: DraftLine[]
	/** Extraction indexes it was unsure of; a line is marked by where it came from, not its place. */
	doubted: Set<number>
	multiline?: boolean
	onChange(lines: DraftLine[]): void
}

interface LineRowProps {
	name: string
	line: string
	doubt: boolean
	hint: string
	multiline?: boolean
	onEdit(value: string): void
	onRemove(): void
	/** Return in a row: a new row after it. */
	onEnter(): void
}

function LineRow({ name, line, doubt, hint, multiline, onEdit, onRemove, onEnter }: LineRowProps) {
	const shared = {
		"data-line": true,
		value: line,
		"aria-label": name,
		"aria-describedby": doubt ? hint : undefined,
		onKeyDown: (event: KeyboardEvent) => {
			if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
			event.preventDefault()
			onEnter()
		},
	}
	const look = cn(FIELD, "py-sm", doubt && DOUBTED)
	return (
		<li className="flex items-start gap-xs">
			{multiline ? (
				<textarea
					{...shared}
					rows={2}
					onChange={(event) => onEdit(event.target.value)}
					className={cn(look, "min-h-(--touch-target) resize-none [field-sizing:content]")}
				/>
			) : (
				<input
					{...shared}
					type="text"
					onChange={(event) => onEdit(event.target.value)}
					className={cn(look, "h-(--touch-target) pointer-fine:h-9")}
				/>
			)}
			<IconButton
				icon="removeCircle"
				aria-label={`Remove ${name.toLowerCase()}`}
				register="content"
				onClick={onRemove}
			/>
		</li>
	)
}

export function ReviewLines({
	label,
	noun,
	lines,
	doubted,
	multiline,
	onChange,
}: ReviewLinesProps) {
	const id = useId()
	const hint = useId()
	const list = useRef<HTMLOListElement>(null)
	const focusRow = (index: number) =>
		requestAnimationFrame(() =>
			list.current?.querySelectorAll<HTMLElement>("[data-line]")[index]?.focus(),
		)
	const edit = (index: number, value: string) =>
		onChange(lines.map((line, i) => (i === index ? { ...line, text: value } : line)))
	const remove = (index: number) => onChange(lines.filter((_, i) => i !== index))
	const add = (at = lines.length) => {
		onChange([...lines.slice(0, at), { text: "", from: null }, ...lines.slice(at)])
		focusRow(at)
	}
	return (
		<section aria-labelledby={id} className="flex flex-col gap-sm">
			<h3 id={id} className="px-xs text-group-label text-label-secondary">
				{label}
			</h3>
			<span id={hint} hidden>
				{DOUBT_HINT}
			</span>
			<ol ref={list} className="flex flex-col gap-xs">
				{lines.map((line, index) => (
					<LineRow
						// biome-ignore lint/suspicious/noArrayIndexKey: rows are positions being edited; a line's text is not stable while typed.
						key={index}
						name={`${noun} ${index + 1}`}
						line={line.text}
						doubt={line.from !== null && doubted.has(line.from)}
						hint={hint}
						multiline={multiline}
						onEdit={(value) => edit(index, value)}
						onRemove={() => remove(index)}
						onEnter={() => add(index + 1)}
					/>
				))}
			</ol>
			<button
				type="button"
				onClick={() => add()}
				className="self-start rounded-chip px-xs py-xs text-subtitle-strong text-action-ordinary outline-offset-2 pointer-coarse:min-h-(--touch-target)"
			>
				Add {noun.toLowerCase()}
			</button>
		</section>
	)
}
