import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod/mini"
import { useRunAction } from "@/actions"
import { useRecipeFiling, useRecipeSeed } from "@/domains/library"
import { MealRead } from "@/domains/plan"
import { ReadPage } from "@/domains/recipe"
import { backTo } from "@/shell/router-port"

// /recipes/$recipeId?from=&slot=&dish=&servings= (S6). The id may be a slug from a
// heybuna.com link. `from` names the room back goes to (default: the Plan for a meal, else the
// Library); `slot`/`dish` carry the plan meal it was opened from (Plan reads it; until it is read
// the page offers no verbs that would count the meal twice); `servings` is the stepper.
// A phone's page: on the desktop the address leads beside its list (shell/beside-its-list.ts).
const search = z.object({
	from: z.catch(z.optional(z.enum(["plan", "library", "shopping", "chat"])), undefined),
	slot: z.catch(z.optional(z.string().check(z.minLength(1))), undefined),
	dish: z.catch(z.optional(z.string().check(z.minLength(1))), undefined),
	servings: z.catch(z.optional(z.coerce.number().check(z.int(), z.gte(1), z.lte(20))), undefined),
})

const ROOMS = {
	plan: { label: "Plan", href: "/plan", action: "go_plan" },
	library: { label: "Library", href: "/library", action: "go_library" },
	shopping: { label: "Shopping", href: "/shopping", action: "go_shopping" },
	// No go-to-Chat action exists (Ask is a panel); the link's own address is the way back.
	chat: { label: "Chat", href: "/chat", action: undefined },
} as const

export const Route = createFileRoute("/recipes/$recipeId/")({
	validateSearch: search,
	component: RecipeRoute,
})

function RecipeRoute() {
	const { recipeId } = Route.useParams()
	const { from, slot, dish, servings } = Route.useSearch()
	const navigate = Route.useNavigate()
	const room = ROOMS[from ?? (slot ? "plan" : "library")]
	const go = useRunAction(room.action ?? "go_library")
	const open = () => (room.action ? go.run({}) : navigate({ to: room.href as "/chat" }))
	const goBack = () => void (backTo(room.href) || open())
	// The menu's Want to Try and Add to collection are the Library's, as on its cards.
	const filing = useRecipeFiling()
	const seed = useRecipeSeed(recipeId)
	const page = {
		recipe: recipeId,
		filing,
		servings,
		onServingsChange: (next: number) =>
			void navigate({ search: (prev) => ({ ...prev, servings: next }), replace: true }),
		back: { label: room.label, href: room.href, go: goBack },
	}
	// A plan link reads its meal (Plan's), keyed by recipe and meal so a swap still landing from the
	// last meal moves nothing; a swap from the page moves it to the meal's new recipe.
	const follow = (id: string) =>
		void navigate({ params: { recipeId: id }, search: true, replace: true })
	const meal = slot && { slotId: slot, dishId: dish, onRecipeChange: follow }
	if (meal) return <MealRead key={`${recipeId}:${slot}:${dish ?? ""}`} {...page} {...meal} />
	return <ReadPage key={recipeId} {...page} seed={seed} />
}
