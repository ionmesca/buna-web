// What to add, in "Add a meal": Recent and From your library while the field is empty; typing
// searches, and the typed words are always one tap from a quick meal (`Add "Leftovers"`).
import { type ReactNode, useDeferredValue, useId, useState } from "react"
import type { PickableRecipe } from "@/backend/schemas/plan"
import { cn } from "@/design-system/cn"
import { SkeletonBlock, useSkeletonGrace } from "@/design-system/components/Skeleton"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { Input } from "@/design-system/primitives/input"
import { useMealPicker } from "../data"
import { pickerMeta } from "../rows"

const ROW = "press-row flex w-full items-center gap-row-gap rounded-row px-lg py-sm text-left"

function Section({ title, children }: { title: string; children: ReactNode }) {
	const id = useId()
	return (
		<section aria-labelledby={id} className="flex flex-col">
			<h3 id={id} className="px-lg pt-md pb-1 text-group-label text-label-secondary">
				{title}
			</h3>
			<ul className="flex flex-col">{children}</ul>
		</section>
	)
}

function RecipeChoice({ recipe, onPick }: { recipe: PickableRecipe; onPick(): void }) {
	const meta = pickerMeta(recipe)
	return (
		<li>
			<button type="button" className={ROW} aria-label={`Add ${recipe.title}`} onClick={onPick}>
				<Thumb src={recipe.imageUrl} alt="" dish={recipe.title} size={48} />
				<span className="flex min-w-0 flex-1 flex-col gap-0.5">
					<span className="truncate text-row-title text-label-primary">{recipe.title}</span>
					{meta ? (
						<span className="truncate text-subtitle text-label-secondary">{meta}</span>
					) : null}
				</span>
				<Icon name="add" size="lg" className="text-label-secondary" />
			</button>
		</li>
	)
}

function RecipeSection({
	title,
	recipes,
	onPick,
}: {
	title: string
	recipes: PickableRecipe[]
	onPick(recipe: PickableRecipe): void
}) {
	if (!recipes.length) return null
	return (
		<Section title={title}>
			{recipes.map((recipe) => (
				<RecipeChoice key={recipe._id} recipe={recipe} onPick={() => onPick(recipe)} />
			))}
		</Section>
	)
}

function QuickMealChoice({ text, onPick }: { text: string; onPick(): void }) {
	return (
		<li>
			<button
				type="button"
				className={ROW}
				aria-label={`Add ${text} as a quick meal`}
				onClick={onPick}
			>
				<span className="grid size-12 shrink-0 place-items-center rounded-row bg-muted text-label-secondary">
					<Icon name="add" size="md" />
				</span>
				<span className="flex min-w-0 flex-1 flex-col gap-0.5">
					<span className="truncate text-row-title text-label-primary">Add “{text}”</span>
					<span className="truncate text-subtitle text-label-secondary">
						A quick meal, no recipe needed
					</span>
				</span>
			</button>
		</li>
	)
}

/** The library on its way, in the shape of its rows. */
function PickerLoading() {
	return (
		<div aria-hidden="true" className="flex flex-col pt-xl">
			{["w-3/5", "w-2/5", "w-1/2", "w-3/5", "w-2/5"].map((width, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: placeholder rows have no identity
				<span key={i} className="flex items-center gap-row-gap px-lg py-sm">
					<SkeletonBlock className="size-12 shrink-0 rounded-row" />
					<span className="flex flex-1 flex-col gap-sm">
						<SkeletonBlock className={cn("h-3.5", width)} />
						<SkeletonBlock className="h-2.5 w-1/4" />
					</span>
				</span>
			))}
		</div>
	)
}

export function MealPicker({
	onPick,
}: {
	onPick(choice: { recipeId?: string; title: string }): void
}) {
	const [query, setQuery] = useState("")
	const needle = useDeferredValue(query.trim())
	const picker = useMealPicker(needle)
	const slow = useSkeletonGrace(picker.status === "loading")
	const recipes = picker.status === "ready" ? picker.data : { recent: [], library: [] }
	const pick = (recipe: PickableRecipe) => onPick({ recipeId: recipe._id, title: recipe.title })
	const fieldId = useId()
	return (
		<>
			<div className="relative">
				<label htmlFor={fieldId} className="sr-only">
					Search your library or type a meal
				</label>
				<Icon
					name="search"
					size="sm"
					className="pointer-events-none absolute top-1/2 left-md -translate-y-1/2 text-label-secondary"
				/>
				<Input
					id={fieldId}
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					placeholder="Search your library, or just type"
					className="pl-[calc(var(--spacing-md)+var(--icon-sm)+var(--spacing-sm))]"
					maxLength={120}
				/>
			</div>
			<div className="-mx-lg flex flex-col" aria-busy={picker.status === "loading" || undefined}>
				{picker.status === "error" ? (
					<div role="status" className="flex items-center justify-between gap-md px-lg py-md">
						<span className="text-subtitle text-label-secondary">Couldn't load your recipes</span>
						<Button size="sm" onClick={picker.retry}>
							Retry
						</Button>
					</div>
				) : null}
				{slow && !needle ? <PickerLoading /> : null}
				{needle ? (
					<>
						<RecipeSection title="Recipes" recipes={recipes.library} onPick={pick} />
						{picker.status === "ready" && !recipes.library.length ? (
							<p className="px-lg py-xl text-center text-subtitle text-label-secondary">
								No recipe matches “{needle}”.
							</p>
						) : null}
						<Section title="Quick meal">
							<QuickMealChoice text={needle} onPick={() => onPick({ title: needle })} />
						</Section>
					</>
				) : (
					<>
						<RecipeSection title="Recent" recipes={recipes.recent} onPick={pick} />
						<RecipeSection title="From your library" recipes={recipes.library} onPick={pick} />
					</>
				)}
			</div>
		</>
	)
}
