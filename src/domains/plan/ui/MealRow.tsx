// One dish of the plan (native MealRow, contract meal-row.md): photo, title, subtitle, status
// mark. Two targets: the body opens the recipe while the meal is ahead and undecided, the meal's
// sheet otherwise; the status circle always opens the meal's sheet. Settled and unmarked past meals
// recede (desaturated photo, muted title); nothing asks to be filed. Desktop adds the "Suggested"
// tag, the duration column and a "⋯" menu; a right-click or a long press opens the same menu there.
// Under a day band (`dense`, web prototype mealRowD) the row is one 44 px line: slot column, small
// photo, title, tag, time. Hover, the open menu's row, the pane's current row and the change wash
// share one inset, rounded shape; a change that lands off screen scrolls into view first (instantly
// under reduced motion).
import { useEffect, useRef } from "react"
import { cn } from "@/design-system/cn"
import { ChangeHighlight } from "@/design-system/components/ChangeHighlight"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { prefersReducedMotion, useFadeOnChange } from "@/design-system/motion"
import { dayLabel } from "../days"
import { recipeHref } from "../links"
import { durationLabel, mealTypeLabel, type PlanMeal, STATUS_WORD, subtitleOf } from "../rows"
import { rowState } from "../rules"
import { MealBody, useMealChange, usePlanHost } from "./context"
import { READING } from "./layout"
import { MealMenu, MealMenuArea } from "./MealMenu"
import { MEAL_ICON } from "./meal-icon"
import { StatusMark, SuggestedTag } from "./StatusMark"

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

/** Skipping a meal, and taking it back, both fade its photo. */
const RECEDES = "transition-[opacity,filter] duration-(--dur-color) ease-out"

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
				className={cn("size-14 desktop:size-10", RECEDES, recedes && "opacity-55 grayscale-60")}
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
			<SuggestedTag status={row.status} className="hidden desktop:inline" />
			<span className="tabular hidden w-24 shrink-0 text-right text-subtitle text-label-secondary desktop:block">
				{duration ?? ""}
			</span>
		</>
	)
}

/** How long after a change its row still pulls itself into view. */
const FRESH_MS = 2000
/** The change that last pulled its row into view: each change scrolls once, whatever remounts. */
let scrolledFor: number | null = null

/** The slot column narrows to its glyph when the list does (the Read pane open beside it). */
function BandFace({ row }: { row: PlanMeal }) {
	const { today } = usePlanHost()
	const recedes = rowState(row, today).recedes
	const sameMeal = row.dishGroup === "middle" || row.dishGroup === "last"
	return (
		<>
			<span className="flex w-5 shrink-0 items-center gap-sm text-subtitle text-label-secondary @2xl/plan:w-28">
				<Icon
					name={MEAL_ICON[row.mealType]}
					size="sm"
					className={sameMeal ? "invisible" : undefined}
				/>
				<span className="hidden truncate @2xl/plan:inline">
					{sameMeal ? `Same ${row.mealType}` : mealTypeLabel(row.mealType)}
				</span>
			</span>
			<Thumb
				src={row.imageUrl}
				alt=""
				dish={row.title}
				size={28}
				className={cn("size-7", RECEDES, recedes && "opacity-55 grayscale-60")}
			/>
			<span
				className={cn(
					"min-w-0 truncate text-row-title",
					recedes ? "text-label-secondary" : "text-label-primary",
				)}
			>
				{row.title}
			</span>
			<SuggestedTag status={row.status} />
			<span className="grow" />
			<span className="tabular w-[90px] shrink-0 text-right text-subtitle text-label-secondary">
				{durationLabel(row.totalMinutes) ?? ""}
			</span>
		</>
	)
}

export function MealRow({ row, withDay = false, changedAt, dense = false }: MealRowProps) {
	const host = usePlanHost()
	const state = rowState(row, host.today)
	const href = state.opensRecipe ? recipeHref(row) : undefined
	const bodyClass = cn(
		"flex min-w-0 flex-1 cursor-pointer items-center text-left outline-offset-[-2px]",
		dense ? "h-11 gap-md pl-sm" : "gap-row-gap py-md pl-xl desktop:py-sm desktop:pl-sm",
	)
	const label = spokenRow(row, host.today, withDay)
	const ref = useRef<HTMLDivElement>(null)
	// Swapped in place: the row is the same meal of the day with another dish in it.
	useFadeOnChange(ref, row.recipeId ?? row.title)
	const litAt = useMealChange(row, changedAt)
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
		<ChangeHighlight changedAt={litAt} className={READING}>
			<MealMenuArea
				row={row}
				ref={ref}
				className={cn(
					"press-row group/row flex items-center rounded-row data-popup-open:bg-muted",
					"desktop:mx-sm has-[[aria-current=true]]:bg-muted",
					!dense && row.dishGroup === "first" && "mt-xs",
					!dense && row.dishGroup === "last" && "mb-xs",
				)}
			>
				<MealBody row={row} href={href} label={label} className={bodyClass}>
					{dense ? <BandFace row={row} /> : <RowFace row={row} withDay={withDay} />}
				</MealBody>
				<MealMenu
					row={row}
					label={`More for ${row.title}`}
					className={cn(
						"ml-xs hidden desktop:grid",
						"desktop:pointer-fine:opacity-0 desktop:pointer-fine:group-hover/row:opacity-100",
						"desktop:pointer-fine:focus-visible:opacity-100 desktop:pointer-fine:data-popup-open:opacity-100",
					)}
				/>
				<button
					type="button"
					aria-label={`Meal options, ${row.title}`}
					data-tip=""
					data-testid="meal-status"
					onClick={() => host.openMeal(row)}
					className={cn(
						"relative grid shrink-0 cursor-pointer place-items-center",
						"before:absolute before:inset-1.5 before:-z-10 before:rounded-full before:transition-[background-color] before:duration-(--dur-hover)",
						"hover:before:bg-fill-hover",
						dense
							? "h-11 pr-xs pl-md"
							: "min-h-(--touch-target) py-md pr-xl pl-row-gap desktop:py-sm desktop:pr-sm",
					)}
				>
					<StatusMark status={row.status} />
				</button>
			</MealMenuArea>
		</ChangeHighlight>
	)
}
