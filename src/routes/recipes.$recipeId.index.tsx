import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { useRunAction } from "@/actions"
import { ReadPage } from "@/domains/recipe"

// /recipes/$recipeId?from=&slot=&dish=&servings=&sheet= (S6). The id may be a slug from a
// heybuna.com link. `from` names the room back goes to (default: the Plan for a meal, else the
// Library); `slot`/`dish` carry the plan meal it was opened from; `servings` is the stepper.
const search = z.object({
	from: z.enum(["plan", "library", "shopping", "chat"]).optional().catch(undefined),
	slot: z.string().min(1).optional().catch(undefined),
	dish: z.string().min(1).optional().catch(undefined),
	servings: z.coerce.number().int().min(1).max(20).optional().catch(undefined),
	sheet: z.enum(["add-to-plan"]).optional().catch(undefined),
})

const ROOMS = {
	plan: { label: "Plan", href: "/plan", action: "go_plan" },
	library: { label: "Library", href: "/library", action: "go_library" },
	shopping: { label: "Shopping", href: "/shopping", action: "go_shopping" },
	chat: { label: "Chat", href: "/chat", action: "open_ask" },
} as const

export const Route = createFileRoute("/recipes/$recipeId/")({
	validateSearch: search,
	component: RecipeRoute,
})

function RecipeRoute() {
	const { recipeId } = Route.useParams()
	const { from, slot, servings } = Route.useSearch()
	const navigate = Route.useNavigate()
	const room = ROOMS[from ?? (slot ? "plan" : "library")]
	const go = useRunAction(room.action)
	return (
		<ReadPage
			key={recipeId}
			recipe={recipeId}
			servings={servings}
			onServingsChange={(next) =>
				void navigate({ search: (prev) => ({ ...prev, servings: next }), replace: true })
			}
			back={{ label: room.label, href: room.href, go: () => void go.run({}) }}
		/>
	)
}
