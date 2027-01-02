// The Plan as a calendar: one month at a time, what was cooked and what is planned in one place. A day opens
// beside it on the desktop, where the coming evenings stand until one does, else as a sheet.
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react"
import { IconButton } from "@/design-system/components/IconButton"
import { HoldOpen } from "@/design-system/presence"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
import { type Day, fullDay } from "@/lib/days"
import { useFocusBack } from "@/lib/focus-kept"
import { addMonths, monthName } from "../month"
import type { PlanMonth } from "../month-data"
import type { PlanMeal } from "../rows"
import { applyFilters, type FilterId } from "../rules"
import { CalendarMonth } from "./CalendarMonth"
import { usePlanHost, useShownMeals } from "./context"
import { DayMeals } from "./DayMeals"
import type { Beside } from "./Evenings"
import { READING } from "./layout"
import { byDay } from "./listed-days"
import { PlanError } from "./PlanStates"

function Header({ month, onMonth }: { month: string; onMonth(next: string): void }) {
	const { today } = usePlanHost()
	return (
		<header className="flex min-h-(--touch-target) items-center gap-xs">
			<h2 aria-live="polite" className="flex-1 text-section text-label-primary">
				{monthName(month, today)}
			</h2>
			<IconButton
				icon="chevronLeft"
				size="adaptive"
				aria-label="The month before"
				onClick={() => onMonth(addMonths(month, -1))}
			/>
			<IconButton
				icon="chevronRight"
				size="adaptive"
				aria-label="The month after"
				onClick={() => onMonth(addMonths(month, 1))}
				className="-mr-2.5 desktop:-mr-1.5"
			/>
		</header>
	)
}

/** The day that is open. A recipe opened from its sheet takes the page (`covered`), so the sheet goes; a
 *  day's card waits under the recipe. */
function useOpenDay(covered: boolean) {
	const day = useState<Day | null>(null)
	const [, setOpen] = day
	useClosedWhenHidden(setOpen, null)
	useEffect(() => {
		if (covered) setOpen(null)
	}, [covered])
	return day
}

export function PlanCalendar({
	month,
	show,
	meals: read,
	filters,
	Beside,
	rest,
}: PlanMonth & {
	filters: FilterId[]
	/** The desktop's card beside the page; without one (a phone, a narrow window) its days open as sheets. */
	Beside?: Beside
	/** What stands there until a day is opened. */
	rest: ReactNode
}) {
	const { today, reading, closeRecipe } = usePlanHost()
	const [open, setOpen] = useOpenDay(Boolean(reading && !Beside))
	const page = useRef<HTMLDivElement>(null)
	useFocusBack(page, open)
	const rows = read.status === "ready" ? read.data : NONE
	const planned = useMemo(() => rows.filter((row) => row.status !== "skipped"), [rows])
	const meals = useMemo(() => byDay(planned, today), [planned, today])
	const matches = useMemo(
		() => (filters.length ? byDay(applyFilters(planned, filters), today) : meals),
		[planned, filters, meals, today],
	)
	useShownMeals(open ? (meals.get(open) ?? NONE) : rows)
	const close = () => setOpen(null)
	// An open day has all its dishes, also those the filter leaves out of the month.
	const day = open ? { day: open, meals: meals.get(open) ?? NONE } : null
	const press = (next: Day) => {
		// A recipe lies over the day beside the page: the press is for what is under it.
		if (reading) closeRecipe?.()
		setOpen(next === open && !reading ? null : next)
	}
	return (
		<div ref={page} className={`px-xl pb-xxl desktop:px-lg desktop:pt-xs ${READING}`}>
			<Header
				month={month}
				onMonth={(next) => {
					show(next)
					close()
				}}
			/>
			{read.status === "error" ? (
				<PlanError message={read.error.message} retry={read.retry} />
			) : (
				<CalendarMonth
					month={month}
					{...{ meals, matches }}
					open={open ?? undefined}
					onOpen={press}
				/>
			)}
			{Beside ? (
				day ? (
					<Beside title={fullDay(day.day)} onClose={close}>
						<DayMeals key={day.day} {...day} />
					</Beside>
				) : (
					rest
				)
			) : (
				<HoldOpen value={day}>
					{(held) => (
						<Drawer open onOpenChange={(next) => !next && close()}>
							<DrawerContent data-testid="day-sheet" size="narrow">
								<DrawerHeader>
									<DrawerTitle>{fullDay(held.day)}</DrawerTitle>
								</DrawerHeader>
								<DayMeals {...held} />
							</DrawerContent>
						</Drawer>
					)}
				</HoldOpen>
			)}
		</div>
	)
}

const NONE: PlanMeal[] = []
