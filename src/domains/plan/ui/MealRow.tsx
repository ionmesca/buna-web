// One dish of the plan, under its day: photo, title, "Dinner · 45 min" (or the allergy it clashes with),
// status mark. Two targets: the
// body opens the recipe while the meal is ahead and undecided, the meal's sheet otherwise; the status
// mark always opens the meal's sheet. Settled and unmarked past meals recede (desaturated photo, muted
// title); nothing asks to be filed. A suggestion says so in blue: on a phone in the second line, on the
// desktop beside the mark, where a "⋯" menu shows too; a right-click or a long press opens the same
// menu there. Hover, the open menu's row, the pane's current row and the change wash share one inset,
// rounded shape; a change that lands off screen scrolls into view first (instantly under reduced motion).
import { useEffect, useRef } from "react"
import { cn } from "@/design-system/cn"
import { ChangeHighlight } from "@/design-system/components/ChangeHighlight"
import { Thumb } from "@/design-system/components/Thumb"
import { prefersReducedMotion, useFadeOnChange } from "@/design-system/motion"
import { Button } from "@/design-system/primitives/button"
import { dayLabel } from "@/lib/days"
import { clashWords } from "../allergies"
import { recipeHref } from "../links"
import { type PlanMeal, rowLine, STATUS_WORD } from "../rows"
import { rowState } from "../rules"
import { ClashLine } from "./Allergy"
import { useAskFollows } from "./ask/asking"
import { MealBody, useMealChange, usePlanHost } from "./context"
import { READING } from "./layout"
import { MealMenu, mealArea } from "./MealMenu"
import { StatusMark, SuggestedTag, Verdict } from "./StatusMark"

export interface MealRowProps {
	row: PlanMeal
	/** Say the day in the second line: the row stands under no day of its own (the loose ends). */
	withDay?: boolean
	/** A new value lights the "just changed" wash (an add landed here). */
	changedAt?: number | null
}

/** "Fish tacos, Wednesday, Dinner, dish 1 of 2, Planned": the folded row, spoken. */
export function spokenRow(row: PlanMeal, today: string, withDay: boolean): string {
	const parts = [row.title]
	if (withDay || row.date > today) parts.push(dayLabel(row.date, today))
	parts.push(row.mealType[0]?.toUpperCase() + row.mealType.slice(1))
	if (row.dishCount > 1) parts.push(`dish ${row.dishOrder + 1} of ${row.dishCount}`)
	parts.push(STATUS_WORD[row.status])
	if (row.clashes) parts.push(`allergy, ${clashWords(row.clashes)}`)
	return parts.join(", ")
}

/** Skipping a meal, and taking it back, both fade its photo. */
const RECEDES = "transition-[opacity,filter] duration-(--dur-color) ease-out"

function RowFace({ row, withDay }: { row: PlanMeal; withDay: boolean }) {
	const { today } = usePlanHost()
	const { recedes, opensPlan } = rowState(row, today)
	const suggested = row.status === "suggested"
	const second = row.clashes ? (
		<ClashLine clashes={row.clashes} className="line-clamp-2 desktop:line-clamp-1" />
	) : (
		<>
			<span
				className={cn(
					"tabular line-clamp-2 text-subtitle text-label-secondary desktop:line-clamp-1",
					suggested && !withDay && "hidden desktop:block",
				)}
			>
				{rowLine(row, today, withDay)}
			</span>
			{withDay ? null : <SuggestedTag status={row.status} className="desktop:hidden" />}
		</>
	)
	return (
		<>
			<Thumb
				src={row.imageUrl}
				alt=""
				pale={row.drawn}
				soon={opensPlan}
				className={cn("size-17 desktop:size-10", RECEDES, recedes && "opacity-55 grayscale-60")}
			/>
			<span className="flex min-w-0 flex-1 flex-col gap-0.5 desktop:gap-0">
				<span
					className={cn(
						"line-clamp-2 text-row-title desktop:line-clamp-1",
						recedes ? "text-label-secondary" : "text-label-primary",
					)}
				>
					{row.title}
				</span>
				{second}
			</span>
		</>
	)
}

/** What the row ends with. The mark opens the meal's sheet; a meal that was skipped before today can be
 *  planned again from here, and its sheet is a press on the row away. */
function RowEnd({ row, past }: { row: PlanMeal; past: boolean }) {
	const host = usePlanHost()
	if (past && row.status === "skipped" && row.recipeId)
		return (
			<Button
				size="sm"
				aria-label={`Plan ${row.title} again`}
				onClick={() => host.openAddMeal({ recipe: row.recipeId })}
				className="mr-xl ml-row-gap shrink-0 desktop:mr-sm"
			>
				Plan again
			</Button>
		)
	return (
		<button
			type="button"
			aria-label={`Meal options, ${row.title}`}
			data-tip=""
			data-testid="meal-status"
			data-end="status"
			onClick={() => host.openMeal(row)}
			className={cn(
				"relative flex shrink-0 cursor-pointer items-center justify-center gap-sm",
				"before:absolute before:inset-1.5 before:-z-10 before:rounded-full before:transition-[background-color] before:duration-(--dur-hover)",
				"hover:before:bg-fill-hover",
				"min-h-(--touch-target) py-md pr-xl pl-row-gap desktop:py-sm desktop:pr-sm",
			)}
		>
			<SuggestedTag status={row.status} className="hidden desktop:block" />
			{past && row.status === "cooked" ? (
				<Verdict sentiment={row.sentiment} />
			) : (
				<StatusMark status={row.status} />
			)}
		</button>
	)
}

/** How long after a change its row still pulls itself into view. */
const FRESH_MS = 2000
/** The change that last pulled its row into view: each change scrolls once, whatever remounts. */
let scrolledFor: number | null = null

export function MealRow({ row, withDay = false, changedAt }: MealRowProps) {
	const host = usePlanHost()
	const state = rowState(row, host.today)
	const href = state.opensRecipe ? recipeHref(row) : undefined
	const bodyClass = cn(
		"flex min-w-0 flex-1 cursor-pointer items-center text-left outline-offset-[-2px]",
		"gap-lg py-2.5 pl-xl desktop:gap-row-gap desktop:py-sm desktop:pl-sm",
	)
	const label = spokenRow(row, host.today, withDay)
	const ref = useRef<HTMLDivElement>(null)
	// Swapped in place: the row is the same meal of the day with another dish in it.
	useFadeOnChange(ref, row.recipeId ?? row.title)
	const litAt = useMealChange(row, changedAt)
	const follows = useAskFollows() && !host.eveningBeside
	// A change that lands off screen (an add under the fold) comes into view before it glows, once
	// and only while fresh: a row remounted later (a filter, History and back) never scrolls again.
	useEffect(() => {
		if (changedAt == null || changedAt === scrolledFor || Date.now() - changedAt > FRESH_MS) return
		scrolledFor = changedAt
		if (follows) return
		ref.current?.scrollIntoView({
			block: "center",
			behavior: prefersReducedMotion() ? "instant" : "smooth",
		})
	}, [changedAt, follows])
	return (
		<ChangeHighlight changedAt={litAt} className={READING}>
			<div
				{...mealArea(row)}
				ref={ref}
				className={cn(
					"press-row flex items-center rounded-row data-menu-open:bg-muted has-data-open:bg-muted",
					"desktop:mx-sm has-[[aria-current=true]]:bg-muted",
				)}
			>
				<MealBody row={row} href={href} label={label} className={bodyClass}>
					<RowFace row={row} withDay={withDay} />
				</MealBody>
				<MealMenu row={row} label={`More for ${row.title}`} className="ml-xs hidden desktop:grid" />
				<RowEnd row={row} past={state.isPast} />
			</div>
		</ChangeHighlight>
	)
}
