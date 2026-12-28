// The few rules a self-hosted Buna needs that the web app's demo mode does not have, written the same
// way (a FakeContext in, a plain answer out): adding a recipe (what a person's own agent calls),
// searching the library, and the public details behind an invite link.
import type { FakeDoc } from "../../../src/backend/fake/db"
import { fakeDomainError } from "../../../src/backend/fake/domain-error"
import { recordChange } from "../../../src/backend/fake/handlers/change-log"
import { defaultMembership } from "../../../src/backend/fake/handlers/household"
import { householdInviteHandlers } from "../../../src/backend/fake/handlers/household-invites"
import { reversible, runIdFor } from "../../../src/backend/fake/handlers/shopping-shared"
import type { FakeContext, FakeHandlers } from "../../../src/backend/fake/live-queries"
import { agentActivityHandlers } from "./agentActivity"
import { ingredientRow } from "./ingredientLine"
import { mealGroceryHandlers } from "./mealGroceries"
import { type RecipeInput, recipeRow } from "./recipeInput"
import { addLine, openLines } from "./shoppingLines"

const slugOf = (title: string) =>
	title
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")

/** Every slug in use, read once however many recipes a call adds. */
const slugsIn = (ctx: FakeContext) => new Set(ctx.db.all("recipes").map((row) => String(row.slug)))

/** A slug no other recipe uses: `shakshuka`, then `shakshuka-2`… */
function freeSlug(taken: Set<string>, title: string): string {
	const base = slugOf(title) || "recipe"
	let slug = base
	for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`
	taken.add(slug)
	return slug
}

type NewRecipe = RecipeInput & { householdId?: string; changeRunId?: string }

function insertRecipe(ctx: FakeContext, args: NewRecipe, taken: Set<string>) {
	const householdId = args.householdId ?? defaultMembership(ctx.db)?.householdId
	if (!householdId) throw fakeDomainError("forbidden", "No household for this account.")
	const row = recipeRow(args)
	const slug = freeSlug(taken, row.title)
	const id = ctx.db.insert("recipes", {
		...row,
		householdId,
		slug,
		timesMade: 0,
		createdAt: ctx.now(),
		updatedAt: ctx.now(),
	})
	return { id, slug }
}

/** Adds one recipe under a run, so Undo archives it again. */
function createRecipe(ctx: FakeContext, args: NewRecipe) {
	const { id, slug } = insertRecipe(ctx, args, slugsIn(ctx))
	const runId = runIdFor(args.changeRunId)
	recordChange(ctx, runId, id, { deletedAt: ctx.now() })
	return { success: true, id, slug, receipt: reversible(runId) }
}

/** What tells one of Buna's recipes: its photo's name is its own, and its name at heybuna.com. */
const starterSlug = (imageUrl: unknown) =>
	/^https:\/\/heybuna\.com\/catalog\/images\/\d+\/([a-z0-9-]+)\.webp$/.exec(String(imageUrl))?.[1]
/** For a copy whose photo changed: the same title from the same place. */
const titleKey = (row: Record<string, unknown>) =>
	`${String(row.title).trim().toLowerCase()}\n${(row.source as { url?: string } | undefined)?.url ?? ""}`

/** Adds those of Buna's recipes the household doesn't have yet, an archived one included. */
export function addStarters(ctx: FakeContext, recipes: RecipeInput[]) {
	const rows = ctx.db.all("recipes")
	const have = new Set(rows.flatMap((row) => [titleKey(row), starterSlug(row.imageUrl)]))
	const taken = slugsIn(ctx)
	let added = 0
	for (const recipe of recipes) {
		const slug = starterSlug(recipe.imageUrl)
		if (have.has(titleKey({ ...recipe })) || (slug && have.has(slug))) continue
		insertRecipe(ctx, recipe, taken)
		added += 1
	}
	return { added, skipped: recipes.length - added }
}

/** Adds one of Buna's recipes by its name at heybuna.com, or answers the copy already here. */
export function addStarter(
	ctx: FakeContext,
	recipes: RecipeInput[],
	args: { slug: string; changeRunId?: string },
) {
	const recipe = recipes.find((entry) => starterSlug(entry.imageUrl) === args.slug)
	if (!recipe) throw fakeDomainError("not_found", "That recipe doesn't come with this Buna.")
	const here = ctx.db
		.all("recipes")
		.find(
			(row) => starterSlug(row.imageUrl) === args.slug || titleKey(row) === titleKey({ ...recipe }),
		)
	if (!here) return createRecipe(ctx, { ...recipe, changeRunId: args.changeRunId })
	if (here.deletedAt === undefined) return { success: true, id: here._id, slug: here.slug }
	const runId = runIdFor(args.changeRunId)
	recordChange(ctx, runId, here._id, { deletedAt: here.deletedAt })
	ctx.db.patch(here._id, { deletedAt: undefined, updatedAt: ctx.now() })
	return { success: true, id: here._id, slug: here.slug, receipt: reversible(runId) }
}

const searchText = (row: FakeDoc) =>
	[
		row.title,
		row.cuisine,
		...((row.tags as string[] | undefined) ?? []),
		...((row.ingredients as Array<{ raw?: string; displayName?: string }> | undefined) ?? []).map(
			(item) => item.displayName ?? item.raw,
		),
	]
		.filter(Boolean)
		.join(" ")
		.toLowerCase()

function searchRecipes(ctx: FakeContext, args: { query: string; limit?: number }) {
	const words = args.query.toLowerCase().split(/\s+/).filter(Boolean)
	const live = ctx.db.all("recipes").filter((row) => row.deletedAt === undefined)
	const hits = live.filter((row) => {
		const text = searchText(row)
		return words.every((word) => text.includes(word))
	})
	const inTitle = (row: FakeDoc) => words.some((w) => String(row.title).toLowerCase().includes(w))
	hits.sort((a, b) => Number(inTitle(b)) - Number(inTitle(a)))
	return hits.slice(0, Math.min(Math.max(args.limit ?? 20, 1), 50))
}

/** Public: what an invite link shows before sign-in. Names the household, never the invitee's account. */
function inviteDetails(ctx: FakeContext, args: { token: string }) {
	const invite = ctx.db.all("householdInvites").find((row) => row.token === args.token)
	if (!invite) return null
	const expired = invite.status === "pending" && Number(invite.expiresAt) <= ctx.now()
	return {
		token: invite.token,
		householdId: invite.householdId,
		householdName: String(ctx.db.get(String(invite.householdId))?.name ?? "A household"),
		inviterName: String(ctx.db.get(String(invite.invitedBy))?.name ?? "Someone"),
		inviteeEmail: invite.inviteeEmail ?? null,
		role: invite.role,
		status: expired ? "expired" : invite.status,
		expiresAt: invite.expiresAt,
		acceptedAt: null,
	}
}

/** 32 random hex characters: an invite link nobody can guess. */
function secret(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(16))
	return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
}

/** The demo's rule makes a readable token; a real household needs one nobody can guess. */
const secretInvite = (rule: string) => (ctx: FakeContext, args: unknown) => {
	const made = householdInviteHandlers[rule](ctx, args as never) as {
		token: string
		expiresAt: number
		reused: boolean
	}
	const row = ctx.db.all("householdInvites").find((invite) => invite.token === made.token)
	if (!row) return made
	const token = `invite_${secret()}`
	ctx.db.patch(row._id, { token })
	return { ...made, token }
}

interface AddItemArgs {
	listId: string
	name: string
	displayName?: string
	category?: string
	imageUrl?: string
	amount?: number
	unit?: string
	recipeSources?: Array<{ recipeId?: string; recipeTitle?: string }>
	changeRunId?: string
}

/** The demo keeps a line's name only; here it keeps its amount, its recipe and its aisle too. */
function addShoppingItem(ctx: FakeContext, args: AddItemArgs) {
	if (!ctx.db.get(args.listId)) throw fakeDomainError("not_found", "Shopping list not found.")
	const runId = runIdFor(args.changeRunId)
	const name = args.name.trim()
	const [recipe] = args.recipeSources ?? []
	const { itemId, merged } = addLine(
		ctx,
		openLines(ctx, args.listId),
		{
			name,
			displayName: args.displayName,
			category: args.category ?? ingredientRow(name).category,
			imageUrl: args.imageUrl,
			source: {
				amount: args.amount,
				unit: args.unit,
				origin:
					recipe?.recipeId && recipe.recipeTitle
						? { kind: "recipe", recipeId: recipe.recipeId, recipeTitle: recipe.recipeTitle }
						: { kind: "you" },
			},
		},
		runId,
	)
	return { itemId, merged, didInsert: !merged, runId, receipt: reversible(runId) }
}

export const extraHandlers: FakeHandlers = {
	"householdInvites:createInvite": secretInvite("householdInvites:createInvite"),
	"householdInvites:confirmPreparedInvite": secretInvite("householdInvites:confirmPreparedInvite"),
	"recipes:create": createRecipe,
	"shoppingItems:addItem": addShoppingItem,
	"recipes:search": searchRecipes,
	"householdInvites:getInviteDetails": inviteDetails,
	...mealGroceryHandlers,
	...agentActivityHandlers,
}
