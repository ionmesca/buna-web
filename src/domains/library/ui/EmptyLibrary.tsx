// A Library with nothing in it yet (native CookbookBringRecipesDoors): pancakes landing on a
// plate, what the Library is for, and the doors in. The web has no share sheet or camera intake yet, so it offers
// the three it has: one link, many links, and the recipe told as text.
import { useAssistant } from "@/backend"
import { EmptyState } from "@/design-system/components/EmptyState"
import { Button } from "@/design-system/primitives/button"
import type { ImportMode } from "./ImportSheet"

export function EmptyLibrary({ onImport }: { onImport(mode: ImportMode): void }) {
	// Without the assistant there is no import: the doors and the line about them leave.
	const assistant = useAssistant()
	if (!assistant) return <EmptyState art="pancakes" title="Bring a recipe you love" />
	return (
		<EmptyState
			art="pancakes"
			title="Bring a recipe you love"
			message="Paste a link or tell it the recipe. Your book lives here, and the agent plans from it."
			action={
				<div className="flex w-[min(calc(100vw-4*var(--spacing-lg)),22rem)] flex-col gap-sm">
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
