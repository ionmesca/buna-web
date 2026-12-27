// A Library with nothing in it yet (native CookbookBringRecipesDoors): pancakes landing on a
// plate, what the Library is for, and the doors in. The web has no share sheet or camera intake yet, so it offers
// the three it has: one link, many links, and the recipe told as text; or, without the assistant,
// a blank recipe and the ones Buna brings.
import { useRunAction } from "@/actions"
import { useAssistant } from "@/backend"
import { EmptyState } from "@/design-system/components/EmptyState"
import { Button } from "@/design-system/primitives/button"
import type { ImportMode } from "./ImportSheet"

const DOORS = "flex w-[min(calc(100vw-4*var(--spacing-lg)),22rem)] flex-col gap-sm"

export function EmptyLibrary({ onImport }: { onImport(mode: ImportMode): void }) {
	const assistant = useAssistant()
	if (!assistant) return <EmptyByHand />
	return (
		<EmptyState
			art="pancakes"
			title="Bring a recipe you love"
			message="Paste a link or tell it the recipe. Your book lives here, and the agent plans from it."
			action={
				<div className={DOORS}>
					<Button variant="affirmative" className="w-full" onClick={() => onImport("link")}>
						Paste a link
					</Button>
					<Button variant="ordinary" className="w-full" onClick={() => onImport("many")}>
						Paste many at once
					</Button>
					<Button variant="ordinary" className="w-full" onClick={() => onImport("text")}>
						No link? Tell it to me
					</Button>
				</div>
			}
		/>
	)
}

/** Without the assistant there is no import: write one, or start with the recipes Buna brings. */
export function EmptyByHand() {
	const write = useRunAction("write_recipe")
	const starters = useRunAction("add_starter_recipes")
	return (
		<EmptyState
			art="pancakes"
			title="Bring a recipe you love"
			action={
				<div className={DOORS}>
					<Button variant="affirmative" className="w-full" onClick={() => void write.run({})}>
						Write a recipe
					</Button>
					<Button
						variant="ordinary"
						className="w-full"
						disabled={starters.pending}
						onClick={() => void starters.run({})}
					>
						Add Buna's recipes
					</Button>
				</div>
			}
		/>
	)
}
