// One dish of the plan (native MealRow, contract meal-row.md): photo, title, subtitle, status
// mark. Two targets: the body opens the recipe while the meal is ahead and undecided, the meal's
// sheet otherwise; the status circle always opens the meal's sheet. Settled and unmarked past meals
// recede (desaturated photo, muted title); nothing asks to be filed. Desktop adds the "Suggested"
// tag, the duration column and a "⋯" menu (also on right-click).
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { ChangeHighlight } from "@/design-system/components/ChangeHighlight"
import { Thumb } from "@/design-system/components/Thumb"
import { dayLabel } from "../days"
import { recipeHref } from "../links"
import { durationLabel, type PlanMeal, STATUS_WORD, subtitleOf } from "../rows"
import { rowState } from "../rules"
import { MealBody, usePlanHost } from "./context"
import { MealMenu } from "./MealMenu"
import { StatusMark } from "./StatusMark"

export interface MealRowProps {
	row: PlanMeal
	/** Show the day in the subtitle even for a past meal (the loose ends). */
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
			{row.status === "suggested" ? (
				<span className="hidden shrink-0 rounded-capsule bg-attention-surface px-sm py-0.5 text-micro text-attention-ink min-[700px]:inline">
					Suggested
				</span>
			) : null}
			<span className="tabular hidden w-24 shrink-0 text-right text-subtitle text-label-secondary min-[700px]:block">
				{duration ?? ""}
			</span>
		</>
	)
}

export function MealRow({ row, withDay = false, changedAt }: MealRowProps) {
	const host = usePlanHost()
	const [menuOpen, setMenuOpen] = useState(false)
	const state = rowState(row, host.today)
	const href = state.opensRecipe ? recipeHref(row) : undefined
	const bodyClass = cn(
		"flex min-w-0 flex-1 cursor-pointer items-center gap-row-gap py-md pl-xl text-left outline-offset-[-2px]",
		"min-[700px]:py-sm min-[700px]:pl-lg",
	)
	const label = spokenRow(row, host.today, withDay)
	return (
		<ChangeHighlight changedAt={changedAt}>
			{/* biome-ignore lint/a11y/noStaticElementInteractions: right-click is an accelerator; the ⋯ button is the keyboard door to the same menu */}
			<div
				data-meal={row.key}
				className={cn(
					"group/row flex items-center rounded-row transition-[background-color] duration-(--dur-hover)",
					"min-[700px]:hover:bg-fill-hover has-[[aria-current=true]]:bg-muted",
					row.dishGroup === "first" && "mt-xs",
					row.dishGroup === "last" && "mb-xs",
				)}
				onContextMenu={(event) => {
					event.preventDefault()
					setMenuOpen(true)
				}}
			>
				<MealBody row={row} href={href} label={label} className={bodyClass}>
					<RowFace row={row} withDay={withDay} />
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
						"relative grid min-h-(--touch-target) shrink-0 cursor-pointer place-items-center py-md pr-xl pl-row-gap",
						"before:absolute before:inset-1.5 before:-z-10 before:rounded-full before:transition-[background-color]",
						"hover:before:bg-fill-hover min-[700px]:py-sm min-[700px]:pr-lg",
					)}
				>
					<StatusMark status={row.status} />
				</button>
			</div>
		</ChangeHighlight>
	)
}
