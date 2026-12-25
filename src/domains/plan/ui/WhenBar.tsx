// "For [Today ▾] [Dinner ▾]" (native PlanWhenBar): the when is decided before the what, so tapping a
// recipe is the whole action. The move sheet leads with "To" instead. A chip opens its options inline
// (the next seven days, or the four meals); choosing one sets it and closes. The two chips report a
// value, so open or closed they are the same neutral capsule, and open only adds a hairline.
import { type Ref, useRef, useState } from "react"
import { Chip } from "@/design-system/components/Chip"
import { Icon } from "@/design-system/icons/Icon"
import { addDays, type Day, relativeDay } from "../days"
import { type MealType, mealTypeLabel } from "../rows"
import { Morph } from "./Morph"

const MEALS: readonly MealType[] = ["breakfast", "lunch", "dinner", "snack"]

type Field = "day" | "meal"

function WhenChip({
	name,
	value,
	open,
	onToggle,
	ref,
}: {
	ref: Ref<HTMLButtonElement>
	name: string
	value: string
	open: boolean
	onToggle(): void
}) {
	return (
		<Chip
			ref={ref}
			className="text-subtitle-strong aria-expanded:shadow-hairline"
			aria-expanded={open}
			aria-label={`${name}: ${value}`}
			onClick={onToggle}
		>
			{value}
			<Icon name="chevronDown" size="xs" className="text-label-secondary" />
		</Chip>
	)
}

function Options<T extends string>({
	title,
	options,
	value,
	name,
	onPick,
}: {
	title: string
	options: readonly T[]
	value: T
	name(option: T): string
	onPick(option: T): void
}) {
	return (
		<fieldset>
			{/* The open chip above says which it is; only a screen reader needs it said again. */}
			<legend className="sr-only">{title}</legend>
			<div className="flex flex-wrap gap-sm pt-sm">
				{options.map((option) => (
					<Chip key={option} selected={option === value} onClick={() => onPick(option)}>
						{name(option)}
					</Chip>
				))}
			</div>
		</fieldset>
	)
}

export function WhenBar({
	lead = "For",
	today,
	date,
	mealType,
	onChange,
}: {
	/** The word before the chips: "For" when adding, "To" when moving. */
	lead?: "For" | "To"
	today: Day
	date: Day
	mealType: MealType
	onChange(next: { date: Day; mealType: MealType }): void
}) {
	const [open, setOpen] = useState<Field | null>(null)
	const days = Array.from({ length: 7 }, (_, i) => addDays(today, i))
	if (!days.includes(date)) days.push(date)
	const toggle = (field: Field) => setOpen((o) => (o === field ? null : field))
	const chips = { day: useRef<HTMLButtonElement>(null), meal: useRef<HTMLButtonElement>(null) }
	const pick = (next: Partial<{ date: Day; mealType: MealType }>) => {
		onChange({ date, mealType, ...next })
		// The options fold away under the finger: the keyboard goes back to the chip that opened them.
		if (open) chips[open].current?.focus({ preventScroll: true })
		setOpen(null)
	}
	const dayName = (day: Day) => relativeDay(day, today)
	return (
		<div className="flex shrink-0 flex-col">
			<div className="flex items-center gap-sm">
				<span className="text-group-label text-label-secondary">{lead}</span>
				<WhenChip
					ref={chips.day}
					name="Day"
					value={dayName(date)}
					open={open === "day"}
					onToggle={() => toggle("day")}
				/>
				<WhenChip
					ref={chips.meal}
					name="Meal type"
					value={mealTypeLabel(mealType)}
					open={open === "meal"}
					onToggle={() => toggle("meal")}
				/>
			</div>
			<Morph id={open ?? "closed"} pace="expand">
				{open === "day" ? (
					<Options
						title="Day"
						options={days}
						value={date}
						name={dayName}
						onPick={(day) => pick({ date: day })}
					/>
				) : open === "meal" ? (
					<Options
						title="Meal type"
						options={MEALS}
						value={mealType}
						name={mealTypeLabel}
						onPick={(meal) => pick({ mealType: meal })}
					/>
				) : null}
			</Morph>
		</div>
	)
}
