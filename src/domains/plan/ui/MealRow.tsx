// One dish of the plan (native MealRow, contract meal-row.md): photo, title, subtitle, status
// mark. Two targets: the body opens the recipe while the meal is ahead and undecided, the meal's
// sheet otherwise; the status circle always opens the meal's sheet. Settled and unmarked past meals
// recede (desaturated photo, muted title); nothing asks to be filed. Desktop adds the "Suggested"
// tag, the duration column and a "⋯" menu (also on right-click). Under a day band (`dense`, web
// prototype mealRowD) the row is one 44 px line: slot column, small photo, title, tag, time.
// Hover, the pane's current row and the change wash share one inset, rounded shape; a change that
// lands off screen scrolls into view first (instantly under reduced motion).
import { useEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { ChangeHighlight } from "@/design-system/components/ChangeHighlight"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { prefersReducedMotion } from "@/design-system/motion"
import { dayLabel } from "../days"
import { recipeHref } from "../links"
import { durationLabel, mealTypeLabel, type PlanMeal, STATUS_WORD, subtitleOf } from "../rows"
import { rowState } from "../rules"
import { MealBody, usePlanHost } from "./context"
import { MealMenu } from "./MealMenu"
import { MEAL_ICON } from "./meal-icon"
import { StatusMark } from "./StatusMark"

export interface MealRowProps {
	row: PlanMeal
	/** Show the day in the subtitle even for a past meal (the loose ends). */
	withDay?: boolean
	/** A new value lights the "just changed" wash (an add landed here). */
	changedAt?: number | null
	/** One line under a day band (desktop): the day is the band's, the slot has its own column. */
	dense?: boolean
}

/** "Fish tacos, Wednesday, Dinner, dish 1 of 2, Planned": the folded row, spoken. */
export function spokenRow(row: PlanMeal, today: string, withDay: boolean): string {
	const parts = [row.title]
	if (withDay || row.date > today) parts.push(dayLabel(row.date, today))
	parts.push(row.mealType[0]?.toUpperCase() + row.mealType.slice(1))
	if (row.dishCount > 1) parts.push(`dish ${row.dishOrder + 1} of ${row.dishCount}`)
	parts.push(STATUS_WORD[row.status])
	return parts.join(", ")
}

function RowFace({ row, withDay }: { row: PlanMeal; withDay: boolean }) {
	const { today } = usePlanHost()
	const recedes = rowState(row, today).recedes
	const duration = durationLabel(row.totalMinutes)
	return (
		<>
			<Thumb
				src={row.imageUrl}
				alt=""
				dish={row.title}
				className={cn(
					"size-14 min-[700px]:size-10",
					recedes && "opacity-55 grayscale-60 transition-[opacity,filter]",
				)}
			/>
			<span className="flex min-w-0 flex-1 flex-col gap-0.5">
				<span
					className={cn(
						"truncate text-row-title",
						recedes ? "text-label-secondary" : "text-label-primary",
					)}
				>
					{row.title}
				</span>
				<span className="truncate text-subtitle text-label-secondary">
					{subtitleOf(row, today, withDay || undefined)}
				</span>
			</span>
			{row.status === "suggested" ? <Suggested className="hidden min-[700px]:inline" /> : null}
			<span className="tabular hidden w-24 shrink-0 text-right text-subtitle text-label-secondary min-[700px]:block">
				{duration ?? ""}
			</span>
		</>
	)
}

/** How long after a change its row still pulls itself into view. */
const FRESH_MS = 2000
/** The change that last pulled its row into view: each change scrolls once, whatever remounts. */
let scrolledFor: number | null = null

const Suggested = ({ className }: { className?: string }) => (
	<span
		className={cn(
			"shrink-0 rounded-capsule bg-attention-surface px-sm py-0.5 text-micro text-attention-ink",
			className,
		)}
	>
		Suggested
	</span>
)

/** The slot column narrows to its glyph when the list does (the Read pane open beside it). */
function BandFace({ row }: { row: PlanMeal }) {
	const { today } = usePlanHost()
	const recedes = rowState(row, today).recedes
	const sameMeal = row.dishGroup === "middle" || row.dishGroup === "last"
	return (
		<>
			<span className="flex w-5 shrink-0 items-center gap-sm text-subtitle text-label-secondary @2xl/plan:w-28">
				{sameMeal ? (
					<span className="size-4 shrink-0" />
				) : (
					<Icon name={MEAL_ICON[row.mealType]} size="sm" />
				)}
				<span className="hidden truncate @2xl/plan:inline">
					{sameMeal ? `Same ${row.mealType}` : mealTypeLabel(row.mealType)}
				</span>
			</span>
			<Thumb
				src={row.imageUrl}
				alt=""
				dish={row.title}
				size={28}
				className={cn("size-7", recedes && "opacity-55 grayscale-60")}
			/>
			<span
				className={cn(
					"min-w-0 truncate text-body font-medium",
					recedes ? "text-label-secondary" : "text-label-primary",
				)}
			>
				{row.title}
			</span>
			{row.status === "suggested" ? <Suggested /> : null}
			<span className="grow" />
			<span className="tabular w-[90px] shrink-0 text-right text-subtitle text-label-secondary">
				{durationLabel(row.totalMinutes) ?? ""}
			</span>
		</>
	)
}

export function MealRow({ row, withDay = false, changedAt, dense = false }: MealRowProps) {
	const host = usePlanHost()
	const [menuOpen, setMenuOpen] = useState(false)
	const state = rowState(row, host.today)
	const href = state.opensRecipe ? recipeHref(row) : undefined
	const bodyClass = cn(
		"flex min-w-0 flex-1 cursor-pointer items-center text-left outline-offset-[-2px]",
		dense ? "h-11 gap-md pl-sm" : "gap-row-gap py-md pl-xl min-[700px]:py-sm min-[700px]:pl-sm",
	)
	const label = spokenRow(row, host.today, withDay)
	const ref = useRef<HTMLDivElement>(null)
	// A change that lands off screen (an add under the fold) comes into view before it glows, once
	// and only while fresh: a row remounted later (a filter, History and back) never scrolls again.
	useEffect(() => {
		if (changedAt == null || changedAt === scrolledFor || Date.now() - changedAt > FRESH_MS) return
		scrolledFor = changedAt
		ref.current?.scrollIntoView({
			block: "center",
			behavior: prefersReducedMotion() ? "instant" : "smooth",
		})
	}, [changedAt])
	return (
		<ChangeHighlight changedAt={changedAt}>
			{/* biome-ignore lint/a11y/noStaticElementInteractions: right-click is an accelerator; the ⋯ button is the keyboard door to the same menu */}
			<div
				ref={ref}
				data-meal={row.key}
				className={cn(
					"group/row flex items-center rounded-row transition-[background-color] duration-(--dur-hover)",
					"min-[700px]:mx-sm min-[700px]:hover:bg-fill-hover has-[[aria-current=true]]:bg-muted",
					!dense && row.dishGroup === "first" && "mt-xs",
					!dense && row.dishGroup === "last" && "mb-xs",
				)}
				onContextMenu={(event) => {
					event.preventDefault()
					setMenuOpen(true)
				}}
			>
				<MealBody row={row} href={href} label={label} className={bodyClass}>
					{dense ? <BandFace row={row} /> : <RowFace row={row} withDay={withDay} />}
				</MealBody>
				<MealMenu
					row={row}
					open={menuOpen}
					onOpenChange={setMenuOpen}
					label={`More for ${row.title}`}
					className={cn(
						"ml-xs hidden min-[700px]:grid",
						"min-[700px]:pointer-fine:opacity-0 min-[700px]:pointer-fine:group-hover/row:opacity-100",
						"min-[700px]:pointer-fine:focus-visible:opacity-100 min-[700px]:pointer-fine:data-popup-open:opacity-100",
					)}
				/>
				<button
					type="button"
					aria-label={`Meal options, ${row.title}`}
					data-testid="meal-status"
					onClick={() => host.openMeal(row)}
					className={cn(
						"relative grid shrink-0 cursor-pointer place-items-center",
						"before:absolute before:inset-1.5 before:-z-10 before:rounded-full before:transition-[background-color]",
						"hover:before:bg-fill-hover",
						dense
							? "h-11 pr-xs pl-md"
							: "min-h-(--touch-target) py-md pr-xl pl-row-gap min-[700px]:py-sm min-[700px]:pr-sm",
					)}
				>
					<StatusMark status={row.status} />
				</button>
			</div>
		</ChangeHighlight>
	)
}
