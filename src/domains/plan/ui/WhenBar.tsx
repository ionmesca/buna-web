// "For [Today ▾] [Dinner ▾]" (native AddMealSheet when-bar): the when is decided before the what,
// so tapping a recipe is the whole action. The move sheet leads with "To" instead. A chip opens its options inline (the next seven days,
// or the four meals); choosing one sets it and closes.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { addDays, type Day, relativeDay } from "../days"
import { type MealType, mealTypeLabel } from "../rows"

const MEALS: readonly MealType[] = ["breakfast", "lunch", "dinner", "snack"]

const CHIP = cn(
	"inline-flex min-h-(--touch-target) cursor-pointer items-center gap-xs rounded-capsule bg-muted px-md",
	"text-subtitle-strong text-label-primary hover:bg-fill-hover pointer-fine:min-h-8",
	"aria-expanded:bg-fill-press aria-pressed:bg-selection-solid aria-pressed:text-selection-on-solid",
)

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
				<button
					type="button"
					className={CHIP}
					aria-expanded={open === "day"}
					aria-label={`Day: ${relativeDay(date, today)}`}
					onClick={() => toggle("day")}
				>
					{relativeDay(date, today)}
					<Icon name="chevronDown" size="xs" className="text-label-secondary" />
				</button>
				<button
					type="button"
					className={CHIP}
					aria-expanded={open === "meal"}
					aria-label={`Meal type: ${mealTypeLabel(mealType)}`}
					onClick={() => toggle("meal")}
				>
					{mealTypeLabel(mealType)}
					<Icon name="chevronDown" size="xs" className="text-label-secondary" />
				</button>
			</div>
			{open ? (
				<fieldset className="flex flex-wrap gap-xs">
					<legend className="sr-only">{open === "day" ? "Day" : "Meal type"}</legend>
					{open === "day"
						? days.map((day) => (
								<button
									key={day}
									type="button"
									className={CHIP}
									aria-pressed={day === date}
									onClick={() => {
										onChange({ date: day, mealType })
										setOpen(null)
									}}
								>
									{relativeDay(day, today)}
								</button>
							))
						: MEALS.map((meal) => (
								<button
									key={meal}
									type="button"
									className={CHIP}
									aria-pressed={meal === mealType}
									onClick={() => {
										onChange({ date, mealType: meal })
										setOpen(null)
									}}
								>
									{mealTypeLabel(meal)}
								</button>
							))}
				</fieldset>
			) : null}
		</div>
	)
}
