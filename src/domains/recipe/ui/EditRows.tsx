// The editor's rows (native RecipeEditView's ingredient, step and tip sections): one row per line
// with a remove button, "Add …" at the foot, and Return in a step or tip opening the next one.
// An ingredient is one card: its name and amount on the first line, its note under them.
import { type KeyboardEvent, type ReactNode, useId, useRef } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { FIELD } from "@/design-system/primitives/input"
import { type IngredientRow, type LineRow, rowKey } from "../draft"

const BARE =
	"w-full min-w-0 bg-transparent text-body text-label-primary placeholder:text-placeholder outline-hidden"

function Section({
	label,
	add,
	onAdd,
	children,
}: {
	label: string
	add: string
	onAdd(): void
	children: ReactNode
}) {
	const id = useId()
	return (
		<section aria-labelledby={id} className="flex flex-col gap-sm">
			<h2 id={id} className="px-xs text-group-label text-label-secondary">
				{label}
			</h2>
			{children}
			<button
				type="button"
				onClick={onAdd}
				className="self-start rounded-chip px-xs py-xs text-subtitle-strong text-action-ordinary outline-offset-2 pointer-coarse:min-h-(--touch-target)"
			>
				{add}
			</button>
		</section>
	)
}

/** Focuses the n-th field marked `data-first` in a list once React has drawn it. */
function useFocusRow() {
	const list = useRef<HTMLOListElement>(null)
	const focus = (index: number) =>
		requestAnimationFrame(() =>
			list.current?.querySelectorAll<HTMLElement>("[data-first]")[index]?.focus(),
		)
	return { list, focus }
}

export function IngredientRows({
	rows,
	onChange,
}: {
	rows: IngredientRow[]
	onChange(rows: IngredientRow[]): void
}) {
	const { list, focus } = useFocusRow()
	const edit = (index: number, patch: Partial<IngredientRow>) =>
		onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))
	const add = () => {
		onChange([...rows, { key: rowKey(), name: "", amount: "", note: "" }])
		focus(rows.length)
	}
	return (
		<Section label="Ingredients" add="Add ingredient" onAdd={add}>
			<ol ref={list} className="flex flex-col gap-xs">
				{rows.map((row, index) => {
					const name = `Ingredient ${index + 1}`
					return (
						<li key={row.key} className="flex items-start gap-xs">
							<div
								className={cn(
									FIELD,
									"flex flex-col gap-xs py-sm focus-within:shadow-[inset_0_0_0_1.5px_var(--color-label-secondary)]",
								)}
							>
								<div className="flex items-baseline gap-sm">
									<input
										data-first
										aria-label={name}
										placeholder="Ingredient"
										value={row.name}
										onChange={(event) => edit(index, { name: event.target.value })}
										className={cn(BARE, "flex-1")}
									/>
									<input
										aria-label={`${name} amount`}
										placeholder="Amount"
										value={row.amount}
										onChange={(event) => edit(index, { amount: event.target.value })}
										className={cn(BARE, "w-28 shrink-0 text-right text-label-secondary")}
									/>
								</div>
								<input
									aria-label={`${name} note`}
									placeholder="Add a note"
									value={row.note}
									onChange={(event) => edit(index, { note: event.target.value })}
									className={cn(BARE, "text-subtitle text-label-secondary")}
								/>
							</div>
							<IconButton
								icon="removeCircle"
								aria-label={`Remove ${name.toLowerCase()}`}
								register="content"
								onClick={() => onChange(rows.filter((_, i) => i !== index))}
							/>
						</li>
					)
				})}
			</ol>
		</Section>
	)
}

export function LineRows({
	label,
	noun,
	numbered,
	rows,
	onChange,
}: {
	label: string
	/** "Step", "Tip": names each row for assistive tech, and the Add button. */
	noun: string
	numbered?: boolean
	rows: LineRow[]
	onChange(rows: LineRow[]): void
}) {
	const { list, focus } = useFocusRow()
	const add = (at = rows.length) => {
		onChange([...rows.slice(0, at), { key: rowKey(), text: "" }, ...rows.slice(at)])
		focus(at)
	}
	const onKeyDown = (index: number) => (event: KeyboardEvent) => {
		if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
		event.preventDefault()
		add(index + 1)
	}
	return (
		<Section label={label} add={`Add ${noun.toLowerCase()}`} onAdd={() => add()}>
			<ol ref={list} className="flex flex-col gap-xs">
				{rows.map((row, index) => {
					const name = `${noun} ${index + 1}`
					return (
						<li key={row.key} className="flex items-start gap-xs">
							{numbered ? (
								<span
									aria-hidden
									className="mt-[calc((var(--touch-target)-25px)/2)] grid min-h-[25px] min-w-[25px] shrink-0 place-items-center rounded-full bg-muted text-[11px] font-bold text-label-secondary tabular pointer-fine:mt-[calc((36px-25px)/2)]"
								>
									{index + 1}
								</span>
							) : null}
							<textarea
								data-first
								aria-label={name}
								placeholder={noun}
								rows={1}
								value={row.text}
								onKeyDown={onKeyDown(index)}
								onChange={(event) =>
									onChange(
										rows.map((r, i) => (i === index ? { ...r, text: event.target.value } : r)),
									)
								}
								className={cn(
									FIELD,
									"min-h-(--touch-target) resize-none py-sm [field-sizing:content] pointer-fine:min-h-9",
								)}
							/>
							<IconButton
								icon="removeCircle"
								aria-label={`Remove ${name.toLowerCase()}`}
								register="content"
								onClick={() => onChange(rows.filter((_, i) => i !== index))}
							/>
						</li>
					)
				})}
			</ol>
		</Section>
	)
}
