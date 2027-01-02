// The place the Plan stands in (Upcoming, History or the calendar), with the evening beside it on the desktop
// and the days as stickers over the list on a phone and in a window with no room beside it.
import type { PlanMeal } from "../rows"
import { type Beside as BesideCard, EveningBeside, EveningStrip } from "./Evenings"
import { MealMenus } from "./MealMenu"
import { PlanCalendar } from "./PlanCalendar"
import { PlanHistory } from "./PlanHistory"
import type { ScreenMeals } from "./screen-state"
import { WeekView } from "./WeekView"

export function PlanPlaceView({
	meals,
	Beside,
	glow,
	clearFilters,
}: {
	meals: ScreenMeals
	Beside: BesideCard | undefined
	/** When this meal was added a moment ago: its row lights once. */
	glow(row: PlanMeal): number | null
	clearFilters(): void
}) {
	const { place, nights, filters, loaded, nothing } = meals
	const tonight =
		Beside && !nothing ? <EveningBeside evenings={loaded ? nights : []} Beside={Beside} /> : null
	return (
		<>
			{place === "upcoming" && !Beside && loaded && !nothing ? (
				<EveningStrip evenings={nights} />
			) : null}
			<MealMenus rows={meals.known}>
				{place === "calendar" ? (
					<PlanCalendar {...meals.month} filters={filters} Beside={Beside} rest={tonight} />
				) : place === "history" ? (
					<PlanHistory Beside={Beside} />
				) : (
					<WeekView
						window={meals.plan}
						rows={meals.shown}
						state={meals.state}
						settled={meals.settled}
						filtered={filters.length > 0}
						{...{ glow, clearFilters }}
					/>
				)}
			</MealMenus>
			{place === "upcoming" ? tonight : null}
		</>
	)
}
