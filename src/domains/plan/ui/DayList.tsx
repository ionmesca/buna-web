// The Plan's days, on every width: a day's name and date with a + to add a meal, then its meals. Upcoming
// has the seven days the stickers show, an empty one as a clean plate that takes a dinner, then the days
// with meals further on. Where the list itself asks for the next dinner, it ends with that; History has its days newest first. Filtered, only days with matches.
import { type ReactNode, useEffect, useEffectEvent, useMemo, useRef } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { prefersReducedMotion, settleMs } from "@/design-system/motion"
import { type Day, dayDate, dayLabel, monthDay, relativeDay } from "@/lib/days"
import { type HistoryDay, movingKey, type PlanMeal } from "../rows"
import { keepAfter } from "../rules"
import { useAsking } from "./ask/asking"
import { DinnerAsk } from "./ask/DinnerAsk"
import { CookTonight } from "./CookTonight"
import { usePlanHost } from "./context"
import { KeepThese } from "./KeepThese"
import { READING } from "./layout"
import { byDay, listedDays } from "./listed-days"
import { MealRow } from "./MealRow"
import { PlanAheadNote } from "./PlanAheadNote"

type Glow = (row: PlanMeal) => number | null

export function DayHeading({
	id,
	title,
	sub,
	day,
	level = "h3",
}: {
	id: string
	title: string
	sub: string
	/** The day a meal is added on from the heading's +. */
	day?: Day
	level?: "h2" | "h3"
}) {
	const host = usePlanHost()
	const Heading = level
	return (
		<div
			{...listItem(`#${id}`)}
			className="bg-background px-xl pt-xl desktop:sticky desktop:top-(--header-height) desktop:z-[1] desktop:px-lg desktop:pt-sm"
		>
			<div className={cn("flex min-h-(--touch-target) items-center desktop:min-h-8", READING)}>
				<Heading id={id} className="flex min-w-0 flex-1 items-baseline gap-sm truncate">
					<span className="text-section text-label-primary">{title}</span>
					<span className="text-subtitle text-label-secondary">{sub}</span>
				</Heading>
				{day ? (
					<IconButton
						icon="add"
						size="adaptive"
						aria-label={`Add a meal on ${title}`}
						onClick={() => host.openAddMeal({ date: day })}
						className="-mr-2.5 text-label-secondary hover:text-label-primary desktop:-mr-0.75"
					/>
				) : null}
			</div>
		</div>
	)
}

export function DayRows({
	rows,
	label,
	withDay,
	glow,
}: {
	rows: PlanMeal[]
	label: string
	/** The rows are of several days, and each says its own. */
	withDay?: boolean
	glow?: Glow
}) {
	return (
		<ul aria-label={label} className="flex flex-col desktop:pb-sm">
			{rows.map((row) => (
				<li key={row.key} {...listItem(movingKey(row))}>
					<MealRow row={row} withDay={withDay} changedAt={glow?.(row) ?? null} />
				</li>
			))}
		</ul>
	)
}

/** An open evening: a clean plate, and a press puts a dinner on it. */
function OpenDay({ day, title }: { day: Day; title: string }) {
	const host = usePlanHost()
	return (
		<button
			type="button"
			{...listItem(`#empty ${day}`)}
			aria-label={`${title}: nothing planned. Add a meal`}
			onClick={() => host.openAddMeal({ date: day })}
			className={cn(
				"press-row flex cursor-pointer items-center gap-lg rounded-row py-2.5 pl-xl text-left text-subtitle text-label-secondary outline-offset-[-2px]",
				"desktop:mx-sm desktop:mb-sm desktop:w-[calc(100%-2*var(--spacing-sm))] desktop:gap-row-gap desktop:py-sm desktop:pl-sm",
				READING,
			)}
		>
			<img
				src="/art/table/plate.webp"
				alt=""
				loading="lazy"
				className="size-17 object-contain p-1.5 opacity-80 desktop:size-10 desktop:p-0.5"
			/>
			Nothing planned
		</button>
	)
}

/** The next evening without a dinner, asked for in its place. */
function AskedDay({ day }: { day: Day }) {
	const { filled, lit } = useAsking()
	const box = useRef<HTMLDivElement>(null)
	const next = useEffectEvent(() => filled !== null)
	// The evening before has just got its dinner: this one comes into sight whole, once the list has made room.
	// biome-ignore lint/correctness/useExhaustiveDependencies: once more as that dinner's row lights
	useEffect(() => {
		if (!next()) return
		const behavior = prefersReducedMotion() ? "instant" : "smooth"
		const show = () => box.current?.scrollIntoView({ block: "nearest", behavior })
		const timer = setTimeout(show, settleMs("snappy-expand"))
		return () => clearTimeout(timer)
	}, [lit])
	return (
		<div {...listItem("#ask")} ref={box} className="scroll-mb-28 py-sm">
			<DinnerAsk day={day} size="list" />
		</div>
	)
}

/** What is where, for ListMotion: each day's name, then its meals or its open plate, and the ask. */
const orderOf = (id: string, day: Day, rows: PlanMeal[], { asked = false, keeps = false } = {}) => [
	`#${id}`,
	...(rows.length ? rows.map(movingKey) : asked ? [] : [`#empty ${day}`]),
	...(asked ? ["#ask"] : []),
	...(keeps ? ["#keep"] : []),
]

/** The evening the list asks for: with the evenings beside it, their card does. It ends the list, but for
 *  days further on that have something. */
function useListed(rows: PlanMeal[], filtered: boolean) {
	const { today, eveningBeside } = usePlanHost()
	const { day } = useAsking()
	const meals = useMemo(() => byDay(rows, today), [rows, today])
	const listed = listedDays(today, meals, filtered)
	const asked = eveningBeside || filtered ? undefined : day
	const days = asked ? listed.filter((one) => one <= asked || meals.has(one)) : listed
	return { meals, days, asked }
}

const LIST = "flex flex-col pb-xxl"

export function UpcomingDays({
	rows,
	filtered,
	glow,
	after,
	ended,
	through,
}: {
	/** Today's and later meals, after filters. */
	rows: PlanMeal[]
	filtered: boolean
	glow?: Glow
	after: ReactNode // under the last day: widening the window, or its Retry
	/** The Plan has looked all the way out: the list has an end to show. */
	ended: boolean
	/** The last day loaded: another week is drawn as it comes, without moving in. */
	through: Day
}) {
	const { today } = usePlanHost()
	const { meals, days, asked } = useListed(rows, filtered)
	// Filtered rows leave out what is decided already of the same meal.
	const keeps = filtered ? undefined : keepAfter(rows)
	const last = ended && !filtered && !asked ? days.at(-1) : undefined
	const order = [
		...days.flatMap((day) =>
			orderOf(`plan-day-${day}`, day, meals.get(day) ?? [], {
				asked: day === asked,
				keeps: day === keeps,
			}),
		),
		...(last ? ["#plan-ahead"] : []),
	]
	return (
		<ListMotion order={order} scope={through} className={LIST}>
			{days.map((day) => {
				// "Wednesday 7 October" within the week, "Tue 20 October" beyond it.
				const title = dayLabel(day, today)
				const own = meals.get(day) ?? []
				const sub =
					day === today ? dayDate(day) : title === relativeDay(day, today) ? monthDay(day) : ""
				return (
					<section key={day} aria-labelledby={`plan-day-${day}`}>
						<DayHeading id={`plan-day-${day}`} level="h2" title={title} sub={sub} day={day} />
						{own.length ? (
							<DayRows rows={own} label={title} glow={glow} />
						) : day === asked ? null : (
							<OpenDay day={day} title={title} />
						)}
						{day === today ? <CookTonight rows={own} /> : null}
						{day === keeps ? <KeepThese rows={rows} /> : null}
						{day === asked ? <AskedDay day={day} /> : null}
					</section>
				)
			})}
			{after}
			{last ? <PlanAheadNote after={dayLabel(last, today)} /> : null}
		</ListMotion>
	)
}

export function PastDays({ days }: { days: HistoryDay[] }) {
	const order = days.flatMap((day) => orderOf(`plan-day-${day.date}`, day.date, day.meals))
	return (
		<ListMotion order={order} className={LIST}>
			{days.map((day) => (
				<section key={day.date} aria-labelledby={`plan-day-${day.date}`}>
					<DayHeading id={`plan-day-${day.date}`} level="h2" title={day.title} sub={day.subtitle} />
					<DayRows rows={day.meals} label={day.title} />
				</section>
			))}
		</ListMotion>
	)
}
