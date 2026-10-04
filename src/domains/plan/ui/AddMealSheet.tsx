// "Add a meal" (native AddMealSheet, contract add-meal-sheet.md): recipe first, the when preset,
// one tap adds. Recent and From your library while the field is empty; typing searches, and the
// typed words are always one tap from a quick meal (`Add "Leftovers"`). From the tap until the
// answer the sheet holds a neutral "Adding…" (no green, nothing landed yet); the toast with Undo
// and the glow where the row lands come from the Plan once the backend answers. Opened with a recipe
// (a Read page's Add to plan), the list drops away: when-bar, the recipe, and Add to plan.
import { type ReactNode, useDeferredValue, useId, useState } from "react"
import type { PickableRecipe } from "@/backend/schemas/plan"
import { cn } from "@/design-system/cn"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { Input } from "@/design-system/primitives/input"
import { useMealPicker } from "../data"
import { type Day, relativeDay } from "../days"
import { type MealType, mealTypeLabel, pickerMeta } from "../rows"
import { usePlanHost } from "./context"
import { ScheduleRecipe } from "./ScheduleRecipe"
import { WhenBar } from "./WhenBar"

export interface MealTargetChoice {
	date: Day
	mealType: MealType
}

const ROW =
	"flex w-full cursor-pointer items-center gap-row-gap rounded-row px-lg py-sm text-left hover:bg-fill-hover active:bg-muted"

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

function Picker({ onPick }: { onPick(choice: { recipeId?: string; title: string }): void }) {
	const [query, setQuery] = useState("")
	const needle = useDeferredValue(query.trim())
	const picker = useMealPicker(needle)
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
				{needle ? (
					<>
						{recipes.library.length ? (
							<Section title="Recipes">
								{recipes.library.map((r) => (
									<RecipeChoice key={r._id} recipe={r} onPick={() => pick(r)} />
								))}
							</Section>
						) : picker.status === "ready" ? (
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
						{recipes.recent.length ? (
							<Section title="Recent">
								{recipes.recent.map((r) => (
									<RecipeChoice key={r._id} recipe={r} onPick={() => pick(r)} />
								))}
							</Section>
						) : null}
						{recipes.library.length ? (
							<Section title="From your library">
								{recipes.library.map((r) => (
									<RecipeChoice key={r._id} recipe={r} onPick={() => pick(r)} />
								))}
							</Section>
						) : null}
					</>
				)}
			</div>
		</>
	)
}

const PICKER_SHEET = cn(
	"h-[calc(100dvh-var(--spacing-xxl)*2)] pb-0",
	"[&>[data-slot=drawer-body]]:pb-[max(var(--spacing-xl),env(safe-area-inset-bottom))]",
)

export function AddMealSheet({
	initial,
	recipeId,
	onClose,
	onAdded,
}: {
	initial: MealTargetChoice
	/** Already chosen (from its Read page): the sheet asks only when. */
	recipeId?: string | undefined
	onClose(): void
	/** The add landed: the Plan lights the row where it went. */
	onAdded(target: MealTargetChoice): void
}) {
	const host = usePlanHost()
	const [when, setWhen] = useState(initial)
	const [adding, setAdding] = useState<string | null>(null)
	const commit = async ({ recipeId, title }: { recipeId?: string; title: string }) => {
		setAdding(title)
		const slot = recipeId ? { ...when, recipeId } : { ...when, title }
		const result = await host.run("replace_slot", { slot })
		if (result.ok) {
			onAdded(when)
			onClose()
		} else setAdding(null)
	}
	const day = relativeDay(when.date, host.today)
	return (
		<Drawer open onOpenChange={(open) => !open && onClose()}>
			<DrawerContent
				data-testid="add-meal-sheet"
				// The sheet holds its full height while it is open, so the field never moves as results
				// change, and the list scrolls to the sheet's edge (the safe area inside the scroller).
				// A chosen recipe needs only its rows.
				className={recipeId ? undefined : PICKER_SHEET}
			>
				<DrawerHeader>
					<DrawerTitle>Add a meal</DrawerTitle>
				</DrawerHeader>
				{adding ? (
					<div
						role="status"
						className="flex items-center gap-row-gap py-md"
						aria-label={`Adding ${adding}. ${day}, ${mealTypeLabel(when.mealType)}.`}
					>
						<span className="grid size-12 place-items-center rounded-full bg-muted text-label-secondary">
							<Icon name="add" size="md" />
						</span>
						<span className="flex min-w-0 flex-col gap-0.5">
							<span className="text-row-title text-label-primary">Adding…</span>
							<span className="truncate text-subtitle text-label-secondary">
								{adding} · {day} · {mealTypeLabel(when.mealType)}
							</span>
						</span>
					</div>
				) : (
					<>
						<WhenBar today={host.today} {...when} onChange={setWhen} />
						{recipeId ? (
							<ScheduleRecipe
								recipeId={recipeId}
								when={`${day}, ${mealTypeLabel(when.mealType)}`}
								onAdd={(choice) => void commit(choice)}
							/>
						) : (
							<Picker onPick={(choice) => void commit(choice)} />
						)}
					</>
				)}
			</DrawerContent>
		</Drawer>
	)
}
