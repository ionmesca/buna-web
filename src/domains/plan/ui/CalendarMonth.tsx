// A month of dinners as a table: each day's main dish, how many more there are, and a blue ring round a
// suggestion. A day that has something, or can still get something, opens; an empty day that is over
// does not. The arrow keys go from day to day.
import type { KeyboardEvent } from "react"
import { cn } from "@/design-system/cn"
import { Thumb } from "@/design-system/components/Thumb"
import { type Day, monthDay, weekdayName } from "@/lib/days"
import { type Month, monthOf, monthWeeks } from "../month"
import type { PlanMeal } from "../rows"
import { usePlanHost } from "./context"
import { useDishPictures } from "./DishPicture"

const WEEK = [1, 2, 3, 4, 5, 6, 0]
const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

/** To the next day that opens, in the arrow's own direction. */
function walk(event: KeyboardEvent<HTMLTableElement>) {
	const step = STEPS[event.key]
	const from = (event.target as HTMLElement).closest("td")
	if (!step || !from) return
	event.preventDefault()
	const cells = [...event.currentTarget.querySelectorAll("td")]
	for (let at = cells.indexOf(from) + step; at >= 0 && at < cells.length; at += step) {
		const button = cells[at]?.querySelector("button")
		if (button) return button.focus()
	}
}

/** What the day shows: its dinner's main dish, or its first meal's. */
const mainOf = (meals: PlanMeal[]) => meals.find((meal) => meal.mealType === "dinner") ?? meals[0]

function Dish({ meal }: { meal: PlanMeal }) {
	const { shown, lose } = useDishPictures(meal)
	if (shown.cutoutUrl)
		return (
			<img
				src={shown.cutoutThumbUrl ?? shown.cutoutUrl}
				alt=""
				loading="lazy"
				onError={lose}
				className="size-full scale-128 object-contain drop-shadow-[0_2px_3px_rgb(0_0_0/.16)]"
			/>
		)
	return <Thumb src={shown.imageUrl} alt="" pale={shown.drawn} className="size-[84%] rounded-row" />
}

function DayFace({ day, meals, faint }: { day: Day; meals: PlanMeal[]; faint: boolean }) {
	const { today } = usePlanHost()
	const main = mainOf(meals)
	return (
		<>
			<span
				className={cn(
					"tabular grid h-6 min-w-6 place-items-center rounded-full px-xs text-subtitle",
					day === today
						? "bg-label-primary text-subtitle-strong text-background"
						: faint
							? "text-label-secondary"
							: "text-label-primary",
				)}
			>
				{Number(day.slice(8))}
			</span>
			<span
				className={cn(
					"relative grid aspect-square w-full max-w-16 place-items-center rounded-full",
					main?.status === "suggested" && "shadow-[0_0_0_1.5px_var(--color-status-attention)]",
				)}
			>
				{main ? <Dish meal={main} /> : null}
				{meals.length > 1 ? (
					<span className="tabular absolute right-0 bottom-0 rounded-capsule bg-label-primary px-1.5 py-px text-micro text-background">
						+{meals.length - 1}
					</span>
				) : null}
			</span>
		</>
	)
}

export interface CalendarMonthProps {
	month: Month
	/** The month's meals by day, without the skipped ones. */
	meals: ReadonlyMap<Day, PlanMeal[]>
	/** Those of them that match the filters: what the days show. */
	matches: ReadonlyMap<Day, PlanMeal[]>
	/** The day that is open. */
	open?: Day
	onOpen(day: Day): void
}

export function CalendarMonth({ month, meals, matches, open, onOpen }: CalendarMonthProps) {
	const { today } = usePlanHost()
	const cell = "flex w-full flex-col items-center gap-0.5 rounded-card px-0.5 pt-0.5 pb-1.5"
	return (
		<table className="w-full table-fixed border-separate border-spacing-y-xs" onKeyDown={walk}>
			<thead>
				<tr>
					{WEEK.map((weekday) => (
						<th
							key={weekday}
							scope="col"
							abbr={weekdayName(weekday)}
							className="pb-xs text-footnote text-label-secondary"
						>
							{weekdayName(weekday).slice(0, 3)}
						</th>
					))}
				</tr>
			</thead>
			<tbody>
				{monthWeeks(month).map((week) => (
					<tr key={week[0]}>
						{week.map((day) => {
							const own = matches.get(day) ?? []
							const face = (
								<DayFace day={day} meals={own} faint={day < today || monthOf(day) !== month} />
							)
							if (!own.length && day < today)
								return (
									<td key={day} className="p-0 align-top">
										<span className={cell}>{face}</span>
									</td>
								)
							const holds = own.map((meal) =>
								meal.status === "suggested" ? `${meal.title}, suggested` : meal.title,
							)
							const without = meals.has(day) ? "nothing that matches" : "nothing planned"
							return (
								<td key={day} className="p-0 align-top">
									<button
										type="button"
										aria-label={`${monthDay(day)}: ${holds.join(", ") || without}`}
										aria-pressed={open === day}
										data-opens={day}
										onClick={() => onOpen(day)}
										className={cn(
											cell,
											"press-scale hover-wash cursor-pointer aria-pressed:bg-muted",
										)}
									>
										{face}
									</button>
								</td>
							)
						})}
					</tr>
				))}
			</tbody>
		</table>
	)
}
