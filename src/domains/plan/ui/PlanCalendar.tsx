// The Plan as a calendar: one month at a time, what was cooked and what is planned in one place. A day opens
// beside it on the desktop, where the coming evenings stand until one does, and as a sheet on a phone.
import { type ReactNode, useMemo, useState } from "react"
import { IconButton } from "@/design-system/components/IconButton"
import { HoldOpen } from "@/design-system/presence"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
import { type Day, fullDay } from "../days"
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

export function PlanCalendar({
	month,
	show,
	meals: read,
	filters,
	Beside,
	rest,
}: PlanMonth & {
	filters: FilterId[]
	/** The desktop's card beside the page; a phone has none, and its days open as sheets. */
	Beside?: Beside
	/** What stands there until a day is opened. */
	rest: ReactNode
}) {
	const { today } = usePlanHost()
	const [open, setOpen] = useState<Day | null>(null)
	useClosedWhenHidden(setOpen, null)
	const rows = read.status === "ready" ? read.data : NONE
	const meals = useMemo(
		() =>
			byDay(
				applyFilters(rows, filters).filter((row) => row.status !== "skipped"),
				today,
			),
		[rows, filters, today],
	)
	useShownMeals(open ? (meals.get(open) ?? NONE) : rows)
	const close = () => setOpen(null)
	const day = open ? { day: open, meals: meals.get(open) ?? NONE } : null
	return (
		<div className={`px-xl pb-xxl desktop:px-lg desktop:pt-xs ${READING}`}>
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
					meals={meals}
					open={open ?? undefined}
					onOpen={(next) => setOpen(next === open ? null : next)}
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
