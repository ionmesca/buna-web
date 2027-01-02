// The ingredients beside a cook: at the right of the steps, in a side sheet where there is no room, and
// in the phone's Steps | Ingredients. "For 4", the household's last note, then every ingredient; the
// current step's stand out.
// Also the Steps tab: every step, the current one marked, a tap goes there.
import type { CookRecipe } from "@/backend/schemas/cook"
import { cn } from "@/design-system/cn"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import type { UnitsLens } from "@/domains/measure"
import { amountText, ingredientName, inParts, servingsLine, stepsRead } from "./ingredients"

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
			{recipe.ingredients.length ? (
				<div className="mt-md">
					{inParts(recipe.ingredients).map(({ title, indices }) => (
						<div key={title ?? ""}>
							{title ? (
								<h3 className="pt-sm pb-xs text-subtitle-strong text-label-primary">{title}</h3>
							) : null}
							<ul aria-label={title ?? "Ingredients"} className="-mx-sm flex flex-col">
								{indices.map(({ ing, i }) => (
									<li
										key={i}
										aria-current={linked?.has(i) ? "true" : undefined}
										className={cn(
											"flex min-h-12 items-center gap-md rounded-row px-sm py-1.5 transition-[background-color] duration-(--dur-color) ease-out",
											linked?.has(i) && "bg-muted",
										)}
									>
										<IngredientThumb
											size={36}
											category={ing.category}
											imageUrl={ing.imageUrl}
											className={linked?.has(i) ? "bg-card" : undefined}
										/>
										<span className="flex min-w-0 flex-1 flex-col">
											<span className="text-body text-label-primary">{ingredientName(ing)}</span>
											{ing.notes ? (
												<span className="text-footnote text-label-secondary">{ing.notes}</span>
											) : null}
										</span>
										<span className="tabular shrink-0 text-body font-semibold text-label-primary">
											{amountText(ing, lens, scale)}
										</span>
									</li>
								))}
							</ul>
						</div>
					))}
				</div>
			) : (
				<p className="mt-md text-subtitle text-label-secondary">No ingredients listed</p>
			)}
		</div>
	)
}

export function StepsList({
	recipe,
	lens,
	scale,
	step,
	onSelect,
}: {
	recipe: CookRecipe
	lens: UnitsLens
	scale: number
	step: number
	onSelect: (i: number) => void
}) {
	return (
		<ol aria-label="Steps" className="flex flex-col">
			{stepsRead(recipe, lens, scale).map((s, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: steps are addressed by position
				<li key={i}>
					<button
						type="button"
						aria-current={i === step ? "step" : undefined}
						onClick={() => onSelect(i)}
						className="press-row grid w-full grid-cols-[38px_minmax(0,1fr)] gap-x-md rounded-row py-[10px] text-left"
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
