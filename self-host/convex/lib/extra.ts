// The few rules a self-hosted Buna needs that the web app's demo mode does not have, written the same
// way (a FakeContext in, a plain answer out): adding a recipe (what a person's own agent calls),
// searching the library, and the public details behind an invite link.
import type { FakeDoc } from "../../../src/backend/fake/db"
import { fakeDomainError } from "../../../src/backend/fake/domain-error"
import { defaultMembership } from "../../../src/backend/fake/handlers/household"
import { householdInviteHandlers } from "../../../src/backend/fake/handlers/household-invites"
import { shoppingHandlers } from "../../../src/backend/fake/handlers/shopping"
import type { FakeContext, FakeHandlers } from "../../../src/backend/fake/live-queries"
import { ingredientRow } from "./ingredientLine"
import { type RecipeInput, recipeRow } from "./recipeInput"

const slugOf = (title: string) =>
	title
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")

/** A slug no other live recipe uses: `shakshuka`, then `shakshuka-2`… */
function freeSlug(ctx: FakeContext, title: string): string {
	const base = slugOf(title) || "recipe"
	const taken = new Set(ctx.db.all("recipes").map((row) => row.slug))
	let slug = base
	for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`
	return slug
}

function createRecipe(ctx: FakeContext, args: RecipeInput & { householdId?: string }) {
	const householdId = args.householdId ?? defaultMembership(ctx.db)?.householdId
	if (!householdId) throw fakeDomainError("forbidden", "No household for this account.")
	const row = recipeRow(args)
	const slug = freeSlug(ctx, row.title)
	const id = ctx.db.insert("recipes", {
		...row,
		householdId,
		slug,
		timesMade: 0,
		createdAt: ctx.now(),
		updatedAt: ctx.now(),
	})
	return { success: true, id, slug }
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
function createInvite(ctx: FakeContext, args: { householdId: string; role: string }) {
	const made = householdInviteHandlers["householdInvites:createInvite"](ctx, args as never) as {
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

/** A line someone types goes to its aisle too; the hosted backend sorts it, the demo leaves it in Other. */
const addShoppingItem = (ctx: FakeContext, args: { name: string; category?: string }) =>
	shoppingHandlers["shoppingItems:addItem"](ctx, {
		...args,
		category: args.category ?? ingredientRow(args.name).category,
	} as never)

export const extraHandlers: FakeHandlers = {
	"householdInvites:createInvite": createInvite,
	"recipes:create": createRecipe,
	"shoppingItems:addItem": addShoppingItem,
	"recipes:search": searchRecipes,
	"householdInvites:getInviteDetails": inviteDetails,
}
