// One dish in a grid column (web prototype planCard): a wide photo or plate, the meal line with
// its glyph ("Dinner", "Same dinner", Suggested), the title, the time and the status circle. The
// card body and the circle are separate controls, each named after the meal and its day.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { ChangeHighlight } from "@/design-system/components/ChangeHighlight"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { relativeDay } from "../days"
import { recipeHref } from "../links"
import { durationLabel, type MealType, mealTypeLabel, type PlanMeal } from "../rows"
import { rowState } from "../rules"
import { MealBody, usePlanHost } from "./context"
import { MealMenu } from "./MealMenu"
import { spokenRow } from "./MealRow"
import { StatusMark } from "./StatusMark"

const MEAL_ICON: Record<MealType, IconName> = {
	breakfast: "breakfast",
	lunch: "lunch",
	dinner: "dinner",
	snack: "coffee",
}

function CardFace({ row }: { row: PlanMeal }) {
	const { today } = usePlanHost()
	const recedes = rowState(row, today).recedes
	const sameMeal = row.dishGroup === "middle" || row.dishGroup === "last"
	return (
		<>
			<Thumb
				src={row.imageUrl}
				alt=""
				dish={row.title}
				radius="card"
				className={cn("aspect-2/1 h-auto w-full", recedes && "opacity-55 grayscale-60")}
			/>
			<span className="flex items-center gap-xs pt-sm text-footnote text-label-secondary">
				<Icon name={MEAL_ICON[row.mealType]} />
				{sameMeal ? `Same ${row.mealType}` : mealTypeLabel(row.mealType)}
				{row.status === "suggested" ? (
					<span className="ml-auto rounded-capsule bg-attention-surface px-sm py-0.5 text-micro text-attention-ink">
						Suggested
					</span>
				) : null}
			</span>
			<span
				className={cn(
					"line-clamp-2 text-subtitle-strong",
					recedes ? "text-label-secondary" : "text-label-primary",
				)}
			>
				{row.title}
			</span>
		</>
	)
}

export function GridCard({ row, changedAt }: { row: PlanMeal; changedAt?: number | null }) {
	const host = usePlanHost()
	const [menuOpen, setMenuOpen] = useState(false)
	const state = rowState(row, host.today)
	const href = state.opensRecipe ? recipeHref(row) : undefined
	const day = relativeDay(row.date, host.today)
	const label = spokenRow(row, host.today, true)
	const faceClass = "flex w-full cursor-pointer flex-col gap-0.5 rounded-card text-left"
	return (
		<ChangeHighlight changedAt={changedAt}>
			{/* biome-ignore lint/a11y/noStaticElementInteractions: right-click is an accelerator; the ⋯ button is the keyboard door to the same menu */}
			<div
				data-meal={row.key}
				className="group/card flex flex-col rounded-card p-xs hover:bg-fill-hover has-[[aria-current=true]]:bg-muted"
				onContextMenu={(event) => {
					event.preventDefault()
					setMenuOpen(true)
				}}
			>
				<MealBody row={row} href={href} label={label} className={faceClass}>
					<CardFace row={row} />
				</MealBody>
				<div className="flex items-center gap-xs">
					<span className="tabular flex-1 text-footnote text-label-secondary">
						{durationLabel(row.totalMinutes) ?? ""}
					</span>
					<MealMenu
						row={row}
						open={menuOpen}
						onOpenChange={setMenuOpen}
						label={`More for ${row.title}, ${day}`}
						className="pointer-fine:opacity-0 pointer-fine:group-hover/card:opacity-100 pointer-fine:focus-visible:opacity-100 pointer-fine:data-popup-open:opacity-100"
					/>
					<button
						type="button"
						aria-label={`Meal options, ${row.title}, ${day}`}
						onClick={() => host.openMeal(row)}
						className="grid size-(--icon-button) cursor-pointer place-items-center rounded-full hover:bg-fill-hover"
					>
						<StatusMark status={row.status} />
					</button>
				</div>
			</div>
		</ChangeHighlight>
	)
}
