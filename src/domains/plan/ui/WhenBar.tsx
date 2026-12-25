// "For [Today ▾] [Dinner ▾]" (native AddMealSheet when-bar): the when is decided before the what,
// so tapping a recipe is the whole action. The move sheet leads with "To" instead. A chip opens its options inline (the next seven days,
// or the four meals); choosing one sets it and closes.
import { useState } from "react"
import { Chip } from "@/design-system/components/Chip"
import { Icon } from "@/design-system/icons/Icon"
import { addDays, type Day, relativeDay } from "../days"
import { type MealType, mealTypeLabel } from "../rows"

const MEALS: readonly MealType[] = ["breakfast", "lunch", "dinner", "snack"]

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
	const [open, setOpen] = useState<"day" | "meal" | null>(null)
	const days = Array.from({ length: 7 }, (_, i) => addDays(today, i))
	if (!days.includes(date)) days.push(date)
	const toggle = (field: "day" | "meal") => setOpen((o) => (o === field ? null : field))
	return (
		<div className="flex flex-col gap-sm">
			<div className="flex items-center gap-sm">
				<span className="text-subtitle text-label-secondary">{lead}</span>
				<Chip
					className="aria-expanded:bg-fill-press"
					aria-expanded={open === "day"}
					aria-label={`Day: ${relativeDay(date, today)}`}
					onClick={() => toggle("day")}
				>
					{relativeDay(date, today)}
					<Icon name="chevronDown" size="xs" className="text-label-secondary" />
				</Chip>
				<Chip
					className="aria-expanded:bg-fill-press"
					aria-expanded={open === "meal"}
					aria-label={`Meal type: ${mealTypeLabel(mealType)}`}
					onClick={() => toggle("meal")}
				>
					{mealTypeLabel(mealType)}
					<Icon name="chevronDown" size="xs" className="text-label-secondary" />
				</Chip>
			</div>
			{open ? (
				<fieldset className="flex flex-wrap gap-xs">
					<legend className="sr-only">{open === "day" ? "Day" : "Meal type"}</legend>
					{open === "day"
						? days.map((day) => (
								<Chip
									key={day}
									selected={day === date}
									onClick={() => {
										onChange({ date: day, mealType })
										setOpen(null)
									}}
								>
									{relativeDay(day, today)}
								</Chip>
							))
						: MEALS.map((meal) => (
								<Chip
									key={meal}
									selected={meal === mealType}
									onClick={() => {
										onChange({ date, mealType: meal })
										setOpen(null)
									}}
								>
									{mealTypeLabel(meal)}
								</Chip>
							))}
				</fieldset>
			) : null}
		</div>
	)
}
