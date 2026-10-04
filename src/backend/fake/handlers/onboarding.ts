// Fake first plan, shaped like the backend's: agent/onboarding.ts (getState, submitStructuredTurn),
// agent/proposals.ts acceptRecommendation (idempotent per card; the dinner's groceries reach the
// active list), and agent/chat.ts listMessages (where the cards are read back). One household per
// fake, as everywhere in the fake. Tables use the backend's names so other packages' fakes read the
// same rows. The context documents and counts it leans on are in onboarding-context.ts.
import { ConvexError } from "convex/values"
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"

const BIG_9 = new Set([
	"milk",
	"egg",
	"peanut",
	"treenut",
	"shellfish",
	"fish",
	"wheat",
	"soy",
	"sesame",
])

let runCounter = 0
const nextRun = (prefix: string) => {
	runCounter += 1
	return `${prefix}_${runCounter}`
}

const live = (ctx: FakeContext, table: string) =>
	ctx.db.all(table).filter((row) => row.deletedAt === undefined && row.archivedAt === undefined)

function addDays(date: string, days: number): string {
	const next = new Date(`${date}T00:00:00Z`)
	next.setUTCDate(next.getUTCDate() + days)
	return next.toISOString().slice(0, 10)
}

// ---------------------------------------------------------------- the first plan

interface QuickSet {
	excludeAllergens?: string[]
	excludeIngredients?: string[]
	headcount?: number
	skipped?: boolean
	horizonDays?: number
	fromDate?: string
}

const ingredientText = (row: FakeDoc) =>
	((row.ingredients as Array<{ raw: string }> | undefined) ?? [])
		.map((item) => item.raw)
		.join(" ")
		.toLowerCase()

/** The backend tags allergens from ingredient text; the fake reads an `allergens` field instead. */
function eligible(row: FakeDoc, quick: QuickSet): boolean {
	const allergens = (row.allergens as string[] | undefined) ?? []
	if (allergens.some((item) => quick.excludeAllergens?.includes(item))) return false
	const text = `${((row.tags as string[] | undefined) ?? []).join(" ")} ${ingredientText(row)}`
	return !quick.excludeIngredients?.some((word) => text.includes(word))
}

function pickRecipes(ctx: FakeContext, quick: QuickSet, days: number): FakeDoc[] {
	const picked = live(ctx, "recipes")
		.filter((row) => eligible(row, quick))
		.sort((a, b) => String(a.title).localeCompare(String(b.title)))
		.slice(0, days)
	if (picked.length >= days) return picked
	const catalog = ctx.db
		.all("catalogEntries")
		.filter((row) => row.status === "approved" && row.mealType === "dinner")
		.filter((row) => eligible(row, quick))
	for (const entry of catalog.slice(0, days - picked.length)) {
		const existing = live(ctx, "recipes").find((row) => row.sourceUrl === entry.sourceUrl)
		const recipeId =
			existing?._id ??
			ctx.db.insert("recipes", {
				title: entry.title,
				slug: String(entry.title)
					.toLowerCase()
					.replace(/[^a-z0-9]+/g, "-"),
				ingredients: entry.ingredients,
				allergens: entry.allergens,
				sourceUrl: entry.sourceUrl,
				imageUrl: entry.thumbnailUrl,
			})
		const recipe = ctx.db.get(recipeId)
		if (recipe && !picked.some((row) => row._id === recipe._id)) picked.push(recipe)
	}
	return picked
}

function submitStructuredTurn(ctx: FakeContext, args: QuickSet) {
	const days = args.horizonDays ?? 7
	if (!Number.isInteger(days) || days < 1 || days > 21)
		throw fakeDomainError("invalid_request", "horizonDays must be a whole number from 1 to 21.")
	const fromDate = args.fromDate ?? new Date(ctx.now()).toISOString().slice(0, 10)
	if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate))
		throw fakeDomainError("invalid_request", "fromDate must be a real date written as YYYY-MM-DD.")
	const quick: QuickSet = {
		excludeAllergens: [...new Set(args.excludeAllergens ?? [])].filter((a) => BIG_9.has(a)).sort(),
		excludeIngredients: [...new Set(args.excludeIngredients ?? [])].map((w) => w.toLowerCase()),
		headcount: args.headcount,
		skipped: args.skipped,
	}
	const runId = nextRun("onboarding")
	const now = ctx.now()
	for (const row of ctx.db.all("agentOnboardingProfiles")) ctx.db.delete(row._id)
	ctx.db.insert("agentOnboardingProfiles", { ...quick, updatedAt: now })
	ctx.db.insert("agentChatMessages", {
		role: "user",
		content: `cooking for ${quick.headcount ?? 1}`,
		runId,
		createdAt: now,
	})
	const results = pickRecipes(ctx, quick, days).map((recipe, index) => {
		const date = addDays(fromDate, index)
		const id = ctx.db.insert("agentRecommendations", {
			runId,
			recipeId: recipe._id,
			title: recipe.title,
			intendedDate: date,
			intendedMealType: "dinner",
			status: "recommended",
		})
		return {
			id,
			runId,
			kind: "recipe_recommendation",
			state: "recommended",
			title: recipe.title,
			subtitle: `Dinner · ${date}`,
			recipeId: recipe._id,
			recipeSlug: recipe.slug,
			imageUrl: recipe.imageUrl,
			date,
			mealType: "dinner",
			allowedActions: ["inspect", "accept"],
		}
	})
	const reply =
		results.length < days
			? "These limits thin out my usual picks, so I'm looking further afield for the rest of the week."
			: "I picked a first dinner and built outward from there."
	ctx.db.insert("agentChatMessages", {
		role: "assistant",
		content: reply,
		results,
		model: "deterministic/catalog-v1",
		runId,
		createdAt: now + 1,
	})
	return { enabled: true, runId, reply, results, quickSet: quick }
}

/** The accepted dinner's groceries land on the active list, as the backend's shopping sync does. */
function addGroceries(ctx: FakeContext, recipe: FakeDoc) {
	let list = ctx.db.all("shoppingLists").find((row) => row.status !== "done")
	if (!list) list = ctx.db.get(ctx.db.insert("shoppingLists", { status: "active" })) as FakeDoc
	for (const item of (recipe.ingredients as Array<{ raw: string }> | undefined) ?? [])
		ctx.db.insert("shoppingItems", {
			listId: list._id,
			name: item.raw,
			checked: false,
			recipeSources: [{ recipeId: recipe._id, recipeTitle: recipe.title }],
		})
}

function markCardAccepted(ctx: FakeContext, recommendation: FakeDoc) {
	const message = ctx.db
		.all("agentChatMessages")
		.find((row) => row.runId === recommendation.runId && row.role === "assistant")
	if (!message) return
	const results = (message.results as Array<Record<string, unknown>>).map((card) =>
		card.id === recommendation._id ? { ...card, state: "accepted" } : card,
	)
	ctx.db.patch(message._id, { results })
}

function acceptRecommendation(
	ctx: FakeContext,
	args: { recommendationId: string; date?: string; mealType?: string },
) {
	const row = ctx.db.get(args.recommendationId)
	if (!row) throw new ConvexError({ error: "recommendation_not_found" })
	if (row.status === "accepted") return { runId: row.acceptedRunId, applied: [] }
	if (row.status !== "recommended")
		throw new ConvexError({ error: "recommendation_not_acceptable" })
	const recipe = ctx.db.get(String(row.recipeId))
	if (!recipe || recipe.deletedAt !== undefined)
		throw new ConvexError({ error: "recipe_not_found" })
	const date = args.date ?? String(row.intendedDate)
	const mealType = args.mealType ?? String(row.intendedMealType ?? "dinner")
	const runId = nextRun("accept")
	const slotId = ctx.db.insert("mealSlots", {
		date,
		mealType,
		status: "accepted",
		recipeId: recipe._id,
		title: recipe.title,
	})
	ctx.db.patch(row._id, { status: "accepted", acceptedRunId: runId, acceptedSlotId: slotId })
	markCardAccepted(ctx, row)
	addGroceries(ctx, recipe)
	const summary = `${mealType} ${date}: ${String(recipe.title)}`
	return { runId, applied: [{ summary, kind: "plan_slot", date, mealType, slotId }] }
}

export const onboardingHandlers: FakeHandlers = {
	"agent/onboarding:getState": (ctx: FakeContext) => {
		const profile = ctx.db.all("agentOnboardingProfiles")[0]
		return {
			isFirstSession:
				live(ctx, "mealSlots").length === 0 && ctx.db.all("agentChatMessages").length === 0,
			quickSet: profile
				? {
						excludeAllergens: profile.excludeAllergens ?? [],
						excludeIngredients: profile.excludeIngredients ?? [],
						headcount: profile.headcount,
						skipped: profile.skipped ?? false,
					}
				: null,
		}
	},
	"agent/onboarding:submitStructuredTurn": submitStructuredTurn,
	"agent/proposals:acceptRecommendation": acceptRecommendation,
	"agent/chat:listMessages": (ctx: FakeContext, args: { limit?: number }) => {
		const rows = [...ctx.db.all("agentChatMessages")].sort(
			(a, b) => Number(a.createdAt) - Number(b.createdAt),
		)
		return {
			messages: rows.slice(-(args.limit ?? 100)).map((row) => ({
				id: row._id,
				role: row.role,
				content: row.content,
				results: row.results ?? [],
				appliedActions: row.appliedActions ?? [],
				runId: row.runId,
				model: row.model,
				createdAt: row.createdAt,
			})),
		}
	},
}
