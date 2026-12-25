// One dish in a grid column (web prototype planCard): a wide photo or plate, the meal line with
// its glyph ("Dinner", "Same dinner", Suggested), the title, the time and the status circle. The
// card body and the circle are separate controls, each named after the meal and its day.
import { useRef } from "react"
import { cn } from "@/design-system/cn"
import { ChangeHighlight } from "@/design-system/components/ChangeHighlight"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { useFadeOnChange } from "@/design-system/motion"
import { relativeDay } from "../days"
import { recipeHref } from "../links"
import { durationLabel, mealTypeLabel, type PlanMeal } from "../rows"
import { rowState } from "../rules"
import { MealBody, useMealChange, usePlanHost } from "./context"
import { MealMenu, MealMenuArea } from "./MealMenu"
import { spokenRow } from "./MealRow"
import { MEAL_ICON } from "./meal-icon"
import { StatusMark, SuggestedTag } from "./StatusMark"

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
				className={cn(
					"aspect-2/1 h-auto w-full transition-[opacity,filter] duration-(--dur-color) ease-out",
					recedes && "opacity-55 grayscale-60",
				)}
			/>
			<span className="flex items-center gap-xs pt-sm text-subtitle text-label-secondary">
				<Icon name={MEAL_ICON[row.mealType]} />
				{sameMeal ? `Same ${row.mealType}` : mealTypeLabel(row.mealType)}
				<SuggestedTag status={row.status} className="-my-0.5 ml-auto" />
			</span>
			<span
				className={cn(
					"line-clamp-2 text-row-title",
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
	const state = rowState(row, host.today)
	const href = state.opensRecipe ? recipeHref(row) : undefined
	const day = relativeDay(row.date, host.today)
	const ref = useRef<HTMLDivElement>(null)
	useFadeOnChange(ref, row.recipeId ?? row.title)
	const litAt = useMealChange(row, changedAt)
	const label = spokenRow(row, host.today, true)
	const faceClass = "flex w-full cursor-pointer flex-col gap-0.5 rounded-card text-left"
	return (
		<ChangeHighlight changedAt={litAt}>
			<MealMenuArea
				row={row}
				ref={ref}
				className="press-scale hover-wash group/card flex flex-col rounded-card p-xs has-[[aria-current=true]]:bg-muted data-popup-open:bg-muted"
			>
				<MealBody row={row} href={href} label={label} className={faceClass}>
					<CardFace row={row} />
				</MealBody>
				<div className="flex items-center gap-xs">
					<span className="tabular flex-1 text-subtitle text-label-secondary">
						{durationLabel(row.totalMinutes) ?? ""}
					</span>
					<MealMenu
						row={row}
						label={`More for ${row.title}, ${day}`}
						className="pointer-fine:opacity-0 pointer-fine:group-hover/card:opacity-100 pointer-fine:focus-visible:opacity-100 pointer-fine:data-popup-open:opacity-100"
					/>
					<button
						type="button"
						aria-label={`Meal options, ${row.title}, ${day}`}
						data-tip=""
						onClick={() => host.openMeal(row)}
						className="press-scale hover-wash -mr-xs grid size-(--icon-button) place-items-center rounded-full"
					>
						<StatusMark status={row.status} />
					</button>
				</div>
			</MealMenuArea>
		</ChangeHighlight>
	)
}
