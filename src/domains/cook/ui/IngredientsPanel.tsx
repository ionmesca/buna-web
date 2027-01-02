// The ingredients beside a cook: at the right of the steps, and in Steps | Ingredients.
// "For 4", the household's last note, then the ingredients; the current step's stand out, and what no step
// needs any more steps back.
// Also the Steps tab: every step by part, the current one marked, a tap goes there.
import type { CookRecipe } from "@/backend/schemas/cook"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import type { UnitsLens } from "@/domains/measure"
import { placeOf, stepRuns } from "../parts"
import { IngredientRow } from "./IngredientRow"
import {
	alsoText,
	amountText,
	ingredientName,
	inParts,
	servingsLine,
	stepsRead,
} from "./ingredients"

export interface IngredientsPanelProps {
	recipe: CookRecipe
	lens: UnitsLens
	scale: number
	servings: number | undefined
	lastNote: string | undefined
	linked?: ReadonlySet<number>
	/** Only these (the part on the stove), by their place in the list. */
	only?: readonly number[]
	/** Done with: what no step needs any more. */
	used?: ReadonlySet<number>
	onOpen?: (index: number) => void
}

export function IngredientsPanel({
	recipe,
	lens,
	scale,
	servings,
	lastNote,
	linked,
	only,
	used,
	onOpen,
}: IngredientsPanelProps) {
	const parts = inParts(recipe.ingredients, only)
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
					{parts.map(({ title, indices }) => (
						<div key={title ?? ""}>
							{title && parts.length > 1 ? (
								<h3 className="pt-md pb-xs text-subtitle-strong text-label-primary">{title}</h3>
							) : null}
							<ul aria-label={title ?? "Ingredients"} className="-mx-md flex flex-col">
								{indices.map(({ ing, i }) => (
									<li
										key={i}
										aria-current={linked?.has(i) ? "true" : undefined}
										className={cn(
											"rounded-row transition-colors duration-(--dur-color) ease-out",
											linked?.has(i) ? "bg-muted" : used?.has(i) && "text-label-secondary",
										)}
									>
										<IngredientRow
											size="list"
											chip={{
												key: `${i}`,
												name: ingredientName(ing),
												amount: amountText(ing, lens, scale),
												also: alsoText(ing, lens, scale),
												index: i,
												ingredient: ing,
											}}
											picture={used?.has(i) && !linked?.has(i) ? "opacity-45" : undefined}
											onOpen={onOpen && (() => onOpen(i))}
											className="rounded-row px-md"
										/>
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
	const steps = stepsRead(recipe, lens, scale)
	const runs = stepRuns(recipe.steps)
	return (
		<div className="flex flex-col">
			{runs.map(({ part, first, count }) => (
				<div key={first}>
					{part ? (
						<h3 className="pt-md pb-xs text-subtitle-strong text-label-primary">{part}</h3>
					) : null}
					<ol aria-label={part ?? "Steps"} className="flex flex-col">
						{steps.slice(first, first + count).map((s, n) => (
							<StepLine
								// biome-ignore lint/suspicious/noArrayIndexKey: steps are addressed by position
								key={n}
								n={placeOf(recipe.steps, first + n).n}
								text={s.text}
								at={first + n === step ? "here" : first + n < step ? "done" : "ahead"}
								onPress={() => onSelect(first + n)}
							/>
						))}
					</ol>
				</div>
			))}
		</div>
	)
}

function StepLine({
	n,
	text,
	at,
	onPress,
}: {
	n: number
	text: string
	at: "done" | "here" | "ahead"
	onPress: () => void
}) {
	return (
		<li>
			<button
				type="button"
				aria-current={at === "here" ? "step" : undefined}
				onClick={onPress}
				className="press-row grid w-full grid-cols-[25px_minmax(0,1fr)] gap-x-md rounded-row py-[10px] text-left"
			>
				<span
					className={cn(
						"mt-0.5 grid size-[25px] place-items-center rounded-full text-subtitle-strong",
						at === "here" ? "bg-label-primary text-background" : "bg-muted text-label-primary",
					)}
				>
					{at === "done" ? <Icon name="check" size="sm" label={`Step ${n}, done`} /> : n}
				</span>
				<span
					className={cn(
						"text-body",
						at === "done" ? "text-label-secondary" : "text-label-primary",
						at === "here" && "font-semibold",
					)}
				>
					{text}
				</span>
			</button>
		</li>
	)
}
