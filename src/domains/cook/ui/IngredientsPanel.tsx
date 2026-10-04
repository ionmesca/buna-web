// The ingredients beside a cook: the rail on a wide desktop, a side sheet under 1100 px, the
// Ingredients tab of the phone's ☰ sheet (recipe-proto v1 cookIngredients). "Serves 4 · In
// metric", the household's last note, then every ingredient; the current step's are lifted.
// Also the Steps tab: every step, the current one marked, a tap goes there.
import type { CookRecipe } from "@/backend/schemas/cook"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import type { UnitsLens } from "@/domains/measure"
import { amountText, categoryIcon, ingredientName, servingsLine } from "./ingredients"

export interface IngredientsPanelProps {
	recipe: CookRecipe
	lens: UnitsLens
	scale: number
	servings: number | undefined
	lastNote: string | undefined
	linked?: ReadonlySet<number>
}

export function IngredientsPanel({
	recipe,
	lens,
	scale,
	servings,
	lastNote,
	linked,
}: IngredientsPanelProps) {
	return (
		<div className="flex flex-col">
			<p className="text-subtitle text-label-secondary">{servingsLine(servings, lens)}</p>
			{lastNote ? (
				<div className="mt-lg">
					<p className="text-footnote font-semibold text-label-secondary">From last time</p>
					<p className="mt-0.5 text-subtitle text-label-primary">“{lastNote}”</p>
				</div>
			) : null}
			<div className="mt-lg mb-xs h-(--hairline) bg-divider" />
			{recipe.ingredients.length ? (
				<ul aria-label="Ingredients" className="-mx-sm flex flex-col">
					{recipe.ingredients.map((ing, i) => (
						<li
							// biome-ignore lint/suspicious/noArrayIndexKey: ingredients are addressed by position
							key={i}
							aria-current={linked?.has(i) ? "true" : undefined}
							className={cn(
								"flex min-h-12 items-center gap-md rounded-row px-sm py-1.5 transition-[background-color] duration-(--dur-color) ease-out",
								linked?.has(i) && "bg-card shadow-hairline",
							)}
						>
							<span className="grid size-9 shrink-0 place-items-center rounded-row bg-muted text-label-secondary">
								<Icon name={categoryIcon(ing.category)} size="sm" />
							</span>
							<span className="flex min-w-0 flex-1 flex-col">
								<span className="text-body text-label-primary">{ingredientName(ing)}</span>
								{ing.notes ? (
									<span className="text-footnote text-label-secondary">{ing.notes}</span>
								) : null}
							</span>
							<span className="tabular shrink-0 text-subtitle text-label-secondary">
								{amountText(ing, lens, scale)}
							</span>
						</li>
					))}
				</ul>
			) : (
				<p className="mt-md text-subtitle text-label-secondary">No ingredients listed</p>
			)}
		</div>
	)
}

export function StepsList({
	recipe,
	step,
	onSelect,
}: {
	recipe: CookRecipe
	step: number
	onSelect: (i: number) => void
}) {
	return (
		<ol aria-label="Steps" className="flex flex-col">
			{recipe.steps.map((s, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: steps are addressed by position
				<li key={i}>
					<button
						type="button"
						aria-current={i === step ? "step" : undefined}
						onClick={() => onSelect(i)}
						className="grid w-full grid-cols-[38px_minmax(0,1fr)] gap-x-md rounded-row py-[10px] text-left transition-[background-color] duration-(--dur-hover) ease-out hover:bg-fill-hover active:bg-fill-press"
					>
						<span
							className={cn(
								"mt-0.5 grid size-[25px] place-items-center justify-self-center rounded-full text-subtitle-strong",
								i === step ? "bg-label-primary text-background" : "bg-muted text-label-primary",
							)}
						>
							{i + 1}
						</span>
						<span className={cn("text-body text-label-primary", i === step && "font-semibold")}>
							{s.text}
						</span>
					</button>
				</li>
			))}
		</ol>
	)
}
