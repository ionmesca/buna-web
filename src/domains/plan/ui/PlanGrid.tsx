// Upcoming as day columns, desktop only (web prototype planGrid; Mobbin + HIG check in
// docs/research/plan-grid-ux-2026-10-04.md): a rolling run of days from today, never a fixed week,
// three, four or five columns by the panel's width, paged with Earlier and Later, and a "Plan more"
// column after the last day. A list of days, each a heading over its own list of meals; Left and
// Right move focus to the same place in the day before or after.

import { type KeyboardEvent, useEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import type { PlanWindow } from "../data"
import { type Day, monthDay } from "../days"
import { type GridColumn, gridColumns } from "../grid"
import { movingKey, type PlanMeal } from "../rows"
import { usePlanHost, useShownMeals } from "./context"
import { GridCard } from "./GridCard"
import { GridToolbar } from "./GridToolbar"

/** 3, 4 or 5 columns: each stays between about 200 and 270 px wide. */
function useColumnCount() {
	const ref = useRef<HTMLDivElement>(null)
	const [count, setCount] = useState(4)
	useEffect(() => {
		const node = ref.current
		if (!node) return
		const observer = new ResizeObserver(([entry]) => {
			const width = entry?.contentRect.width ?? 0
			setCount(width >= 1100 ? 5 : width >= 840 ? 4 : 3)
		})
		observer.observe(node)
		return () => observer.disconnect()
	}, [])
	return { ref, count }
}

const shownIn = (column: GridColumn, open: boolean) =>
	open ? [...column.meals, ...column.hidden] : column.meals

function DayColumn({
	column,
	open,
	onOpen,
	glow,
}: {
	column: GridColumn
	/** Every meal of a full day shows, not only the first three. */
	open: boolean
	onOpen(open: boolean): void
	glow?: (row: PlanMeal) => number | null
}) {
	const host = usePlanHost()
	const shown = shownIn(column, open)
	const suggested = column.hidden.filter((r) => r.status === "suggested").length
	const headingId = `plan-col-${column.date}`
	const named = column.label === "Today" || column.label === "Tomorrow"
	return (
		<section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-xs">
			<header className="flex items-center gap-xs pl-xs">
				<h3 id={headingId} className="flex min-w-0 items-baseline gap-xs truncate">
					<span className="text-subtitle-strong text-label-primary">
						{named ? column.label : column.short}
					</span>
					{named ? (
						<span className="text-subtitle text-label-secondary">{column.short}</span>
					) : null}
					<span className="sr-only">, {monthDay(column.date)}</span>
				</h3>
				<IconButton
					icon="add"
					size="desktop"
					aria-label={`Add a meal on ${column.label}`}
					onClick={() => host.openAddMeal({ date: column.date })}
					className="-mr-[3px] ml-auto text-label-secondary"
				/>
			</header>
			{shown.length ? (
				<ul className="flex flex-col gap-xs" aria-label={`Meals on ${column.label}`}>
					{shown.map((row) => (
						<li key={row.key} {...listItem(movingKey(row))}>
							<GridCard row={row} changedAt={glow?.(row) ?? null} />
						</li>
					))}
				</ul>
			) : (
				<button
					type="button"
					{...listItem(`#empty ${column.date}`)}
					onClick={() => host.openAddMeal({ date: column.date })}
					className="press-scale hover-wash flex min-h-32 flex-col items-center justify-center gap-xs rounded-card border border-divider border-dashed text-subtitle text-label-secondary"
				>
					<Icon name="add" />
					Add a meal
				</button>
			)}
			{column.more ? (
				<button
					type="button"
					{...listItem(`#more ${column.date}`)}
					onClick={() => onOpen(!open)}
					aria-expanded={open}
					className="press-scale hover-wash rounded-capsule px-sm py-xs text-left text-subtitle text-label-secondary"
				>
					{open
						? "Show less"
						: `+${column.more} more${suggested ? ` · ${suggested} suggested` : ""}`}
					<span className="sr-only">{`, ${column.label}`}</span>
				</button>
			) : null}
		</section>
	)
}

function PlanMore() {
	const host = usePlanHost()
	return (
		<section
			aria-label="Plan more"
			className="flex min-h-48 flex-col items-center justify-center gap-sm rounded-card bg-muted p-lg text-center"
		>
			<p className="text-subtitle-strong text-label-primary">Plan more</p>
			<Button size="sm" onClick={() => host.openAddMeal()}>
				<Icon name="add" />
				Add a meal
			</Button>
			{host.askAgent ? (
				<Button size="sm" variant="quiet" onClick={host.askAgent}>
					<Icon name="sparkles" />
					Plan ahead
				</Button>
			) : null}
		</section>
	)
}

const focusable = (column: Element) =>
	Array.from(column.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"))

/** Left and Right move between days, to the same place in the neighbouring column. */
function moveAcrossDays(event: KeyboardEvent<HTMLDivElement>) {
	const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0
	const target = event.target as HTMLElement
	const columns = Array.from(event.currentTarget.children)
	const from = columns.findIndex((column) => column.contains(target))
	const next = columns[from + step]
	if (!step || from < 0 || !next || event.altKey || event.metaKey || event.ctrlKey) return
	const options = focusable(next)
	const index = Math.max(0, focusable(columns[from] as Element).indexOf(target))
	const goal = options[Math.min(index, options.length - 1)]
	if (!goal) return
	event.preventDefault()
	goal.focus()
}

export function PlanGrid({
	window,
	rows,
	glow,
}: {
	window: PlanWindow
	rows: PlanMeal[]
	glow?: (row: PlanMeal) => number | null
}) {
	const host = usePlanHost()
	const { ref, count } = useColumnCount()
	const [page, setPage] = useState(0)
	const [openDays, setOpenDays] = useState<Day[]>([])
	const columns = gridColumns(rows, host.today)
	// A filter can shorten the run of days under a later page: never page past the last day.
	const start = Math.min(page, Math.max(0, columns.length - count + 1))
	const atEnd = start + count >= columns.length
	const visible = columns.slice(start, start + count)
	const order = visible.flatMap((column) => [
		`#${column.date}`,
		...shownIn(column, openDays.includes(column.date)).map(movingKey),
		...(column.meals.length ? [] : [`#empty ${column.date}`]),
	])
	useShownMeals(visible.flatMap((column) => column.meals))
	const planned = new Set(rows.filter((r) => r.date >= host.today).map((r) => r.date)).size
	const later = () => {
		if (atEnd && window.canReach) window.reach()
		setPage(Math.min(start + count, Math.max(0, columns.length - count + 1)))
	}
	return (
		<div ref={ref} className="flex flex-col gap-md px-lg pb-xxl">
			<GridToolbar
				planned={planned}
				through={window.through}
				atStart={start === 0}
				canLater={!atEnd || window.canReach}
				onToday={() => setPage(0)}
				onEarlier={() => setPage(Math.max(0, start - count))}
				onLater={later}
			/>
			{/* Earlier and Later show other days, which are simply there. */}
			<ListMotion layout="grid" order={order} scope={`${start} ${count}`}>
				{/* biome-ignore lint/a11y/noStaticElementInteractions: the arrows only move focus between the real controls inside; the grid itself is not a control */}
				<div
					// The cards' own padding hangs outside the margin, so their photos line up with the tabs.
					className={cn("-mx-xs grid gap-md", window.extending && "opacity-80")}
					style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
					aria-busy={window.extending || undefined}
					data-days
					// With a recipe open beside the days the arrows go from meal to meal (shell/stepping.ts).
					onKeyDown={host.reading ? undefined : moveAcrossDays}
				>
					{visible.map((column) => (
						<DayColumn
							key={column.date}
							column={column}
							open={openDays.includes(column.date)}
							onOpen={(open) =>
								setOpenDays((days) =>
									open ? [...days, column.date] : days.filter((day) => day !== column.date),
								)
							}
							glow={glow}
						/>
					))}
					{visible.length < count ? <PlanMore /> : null}
				</div>
			</ListMotion>
			{window.reachFailed ? (
				<div className="flex items-center gap-md" role="status">
					<span className="text-subtitle text-label-secondary">Couldn't load more days</span>
					<Button size="sm" onClick={window.reach}>
						Retry
					</Button>
				</div>
			) : null}
		</div>
	)
}
