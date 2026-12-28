// History (native ThisWeekView › History): past days newest first, an ordinary downward scroll, and what
// was cooked most beside it (over it on a phone). Cooked, skipped and unmarked meals recede alike; nothing
// here asks to be closed.
import { useMemo } from "react"
import { cookedMost } from "../cooked-most"
import { usePlanHistory } from "../data"
import { CookedMost } from "./CookedMost"
import { usePlanHost, useShownMeals } from "./context"
import { PastDays } from "./DayList"
import type { Beside } from "./Evenings"
import { HistoryEmpty, PlanError, PlanLoading } from "./PlanStates"

const COOKED_MOST = "Cooked most"

export function PlanHistory({ Beside }: { Beside?: Beside }) {
	const { today } = usePlanHost()
	const history = usePlanHistory(today)
	const days = history.status === "ready" ? history.data : null
	const most = useMemo(() => cookedMost(days ?? []), [days])
	useShownMeals(days?.flatMap((day) => day.meals) ?? [])
	if (history.status === "loading")
		return (
			<>
				{/* The list has its width from the start. */}
				{Beside ? <Beside title={COOKED_MOST}>{null}</Beside> : null}
				<PlanLoading />
			</>
		)
	if (history.status === "error")
		return <PlanError message={history.error.message} retry={history.retry} />
	if (history.data.length === 0) return <HistoryEmpty />
	const prints = most.length ? <CookedMost dishes={most} strip={!Beside} /> : null
	return (
		<>
			{Beside ? prints && <Beside title={COOKED_MOST}>{prints}</Beside> : prints}
			<PastDays days={history.data} />
		</>
	)
}
