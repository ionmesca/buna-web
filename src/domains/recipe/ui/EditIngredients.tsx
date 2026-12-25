// The editor's ingredients: name, amount, and a note that opens under the name when you write in the row.
// A row with an amount or a note but no name is marked like a line in doubt, until it has one.
import { type FocusEvent, useState } from "react"
import { cn } from "@/design-system/cn"
import {
	AddRow,
	EditorSection,
	FIELD_ROW,
	FIELD_TEXT,
	RemoveRow,
	ROWS,
	useRowFocus,
} from "@/design-system/components/EditorCard"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { DOUBTED } from "@/design-system/components/LineRows"
import type { RecipeEditSource } from "../data"
import { type IngredientRow, isUnnamed, rowKey } from "../draft"

/** The wash and rule of a line in doubt, not an error's ring; the placeholders darken to be read on it. */
const UNNAMED = cn(
	DOUBTED,
	"overflow-clip has-aria-invalid:shadow-none [&_input]:placeholder:text-label-secondary",
)

function Ingredient(props: {
	row: IngredientRow
	name: string
	/** The stored row, while its name is still the stored one: its picture. */
	stored?: RecipeEditSource["ingredients"][number]
	onEdit(patch: Partial<IngredientRow>): void
	onRemove(): void
}) {
	const { row, name, stored, onEdit } = props
	// Opened by writing in the row, and open from then on: a row that folded as you left it would
	// move the next one from under the pointer.
	const [open, setOpen] = useState(row.note !== "")
	const unnamed = isUnnamed(row)
	const known = stored && stored.label.trim() === row.name.trim() ? stored.write : undefined
	const onFocus = (event: FocusEvent) => {
		if (event.target instanceof HTMLInputElement) setOpen(true)
	}
	return (
		<li
			onFocus={onFocus}
			className={cn(
				FIELD_ROW,
				"grid min-h-13 grid-cols-[34px_minmax(0,1fr)_5.5rem_auto] grid-rows-[1fr_auto] items-center gap-x-md px-lg py-sm desktop:grid-cols-[34px_minmax(0,1fr)_9rem_auto]",
				unnamed && UNNAMED,
			)}
		>
			<span className="row-span-2">
				<IngredientThumb size={34} category={known?.category} imageUrl={known?.imageUrl} />
			</span>
			<input
				data-first
				aria-label={name}
				aria-invalid={unnamed || undefined}
				placeholder="Ingredient"
				value={row.name}
				onChange={(event) => onEdit({ name: event.target.value })}
				className={cn(FIELD_TEXT, "self-stretch py-[2px]")}
			/>
			<input
				aria-label={`${name} amount`}
				placeholder="Amount"
				value={row.amount}
				onChange={(event) => onEdit({ amount: event.target.value })}
				className={cn(
					FIELD_TEXT,
					"self-stretch py-[2px] text-right text-subtitle text-label-secondary",
				)}
			/>
			<span className="col-start-4 row-span-2 row-start-1 flex">
				<RemoveRow name={name} onRemove={props.onRemove} />
			</span>
			<div
				inert={!open}
				className={cn(
					"col-span-2 col-start-2 grid transition-[grid-template-rows,opacity] duration-(--dur-expand) ease-snappy motion-reduce:transition-none",
					open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0",
				)}
			>
				<div className="min-h-0 overflow-hidden">
					<input
						aria-label={`${name} note`}
						placeholder="Add a note"
						value={row.note}
						onChange={(event) => onEdit({ note: event.target.value })}
						className={cn(FIELD_TEXT, "block text-subtitle text-label-secondary")}
					/>
				</div>
			</div>
		</li>
	)
}

export function IngredientRows({
	rows,
	source,
	onChange,
}: {
	rows: IngredientRow[]
	source: RecipeEditSource["ingredients"]
	onChange(rows: IngredientRow[]): void
}) {
	const focus = useRowFocus()
	return (
		<EditorSection label="Ingredients">
			<div ref={focus.card} className="contents">
				<ol className={ROWS}>
					{rows.map((row, index) => (
						<Ingredient
							key={row.key}
							row={row}
							name={`Ingredient ${index + 1}`}
							stored={row.from === undefined ? undefined : source[row.from]}
							onEdit={(patch) =>
								onChange(rows.map((r) => (r.key === row.key ? { ...r, ...patch } : r)))
							}
							onRemove={() => {
								onChange(rows.filter((r) => r.key !== row.key))
								focus.removed(index, rows.length - 1)
							}}
						/>
					))}
				</ol>
				<AddRow
					label="Add ingredient"
					first={rows.length === 0}
					onAdd={() => {
						onChange([...rows, { key: rowKey(), name: "", amount: "", note: "" }])
						focus.field(rows.length)
					}}
				/>
			</div>
		</EditorSection>
	)
}
