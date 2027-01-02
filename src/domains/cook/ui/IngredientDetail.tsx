// One ingredient, close up: the food, how much this step takes in every measure there is, and where else
// the same food goes, so 25 g for the crust is never taken for the filling's 250.
import type { CookRecipe } from "@/backend/schemas/cook"
import { cn } from "@/design-system/cn"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import type { UnitsLens } from "@/domains/measure"
import { alsoText, amountText, foodUses, ingredientName, stepChips } from "./ingredients"
import type { AskAt } from "./useCookAsk"

export function IngredientDetail({
	recipe,
	at,
	lens,
	scale,
}: {
	recipe: CookRecipe
	at: AskAt & { ingredient: number }
	lens: UnitsLens
	scale: number
}) {
	const { step, ingredient: index, use } = at
	const ing = recipe.ingredients[index]
	if (!ing) return null
	const mine = stepChips(recipe, step, lens, scale).filter((each) => each.index === index)
	const chip = mine.find((each) => each.key === use) ?? mine[0]
	const amount = chip ? chip.amount : amountText(ing, lens, scale)
	const also = [chip ? chip.also : alsoText(ing, lens, scale), chip?.inAll ? "in all" : undefined]
	const uses = foodUses(recipe, { index, step, use: chip?.key }, lens, scale)
	return (
		<div className="flex flex-col items-center text-center">
			<IngredientThumb bare size={128} category={ing.category} imageUrl={ing.imageUrl} />
			<h3 className="mt-sm text-section font-semibold text-label-secondary">
				{chip?.name ?? ingredientName(ing)}
			</h3>
			{amount ? (
				<p className="tabular font-bold text-[calc(var(--type-unit)*3)] text-label-primary leading-[1.15] tracking-[-0.03em]">
					{amount}
				</p>
			) : null}
			{also.some(Boolean) ? (
				<p className="tabular mt-sm rounded-capsule bg-muted px-md py-1.5 text-subtitle text-label-primary">
					{also.filter(Boolean).join(" ")}
				</p>
			) : null}
			{ing.notes ? <p className="mt-sm text-subtitle text-label-secondary">{ing.notes}</p> : null}
			{uses.length ? (
				<ul aria-label="Where it goes" className="mt-lg flex w-full flex-col text-left">
					{uses.map((use, i) => (
						<li
							// biome-ignore lint/suspicious/noArrayIndexKey: a part may list a food twice
							key={i}
							aria-current={use.here ? "true" : undefined}
							className={cn(
								"flex min-h-(--touch-target) items-center gap-md rounded-row px-md text-body",
								use.here ? "bg-muted text-label-primary" : "text-label-secondary",
							)}
						>
							<span className="flex-1">{use.where}</span>{" "}
							{use.amount ? <span className="tabular font-semibold">{use.amount}</span> : null}
						</li>
					))}
				</ul>
			) : null}
		</div>
	)
}
