// History (native ThisWeekView › History): past days newest first, an ordinary downward scroll;
// a wide window lists them under day bands (DayBands). Cooked, skipped and unmarked meals recede
// alike; nothing here asks to be closed.
import { ListMotion } from "@/design-system/components/ListMotion"
import { usePlanHistory } from "../data"
import { markDishGroups, movingKey } from "../rows"
import { usePlanHost, useShownMeals } from "./context"
import { HistoryBands } from "./DayBands"
import { Divider, GroupHeader, RowList } from "./PlanList"
import { HistoryEmpty, PlanError, PlanLoading } from "./PlanStates"

export function PlanHistory({ bands = false }: { bands?: boolean }) {
	const { today } = usePlanHost()
	const history = usePlanHistory(today)
	useShownMeals(history.status === "ready" ? history.data.flatMap((day) => day.meals) : [])
	if (history.status === "loading") return <PlanLoading />
	if (history.status === "error")
		return <PlanError message={history.error.message} retry={history.retry} />
	if (history.data.length === 0) return <HistoryEmpty />
	if (bands)
		return (
			<HistoryBands
				days={history.data.map((day) => ({ ...day, meals: markDishGroups(day.meals) }))}
			/>
		)
	const order = history.data.flatMap((day, index) => [
		...(index > 0 ? [`#over plan-day-${day.date}`] : []),
		`#plan-day-${day.date}`,
		...day.meals.map(movingKey),
	])
	return (
		<ListMotion order={order} className="flex flex-col pb-xxl">
			{history.data.map((day, index) => (
				<section key={day.date} aria-labelledby={`plan-day-${day.date}`}>
					{index > 0 ? <Divider over={`plan-day-${day.date}`} /> : null}
					<div className={index > 0 ? "pt-1.5" : undefined}>
						<GroupHeader id={`plan-day-${day.date}`} title={day.title} sub={day.subtitle} />
					</div>
					<RowList rows={markDishGroups(day.meals)} label={day.title} />
				</section>
			))}
		</ListMotion>
	)
}
