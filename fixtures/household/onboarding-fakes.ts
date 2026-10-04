// Test-local fakes for the functions onboarding calls but does not own (docs/owners.md › Fake
// backend: one owner per Convex function): the recipe count (S5), Chat's messages and accepting a
// recommendation card (agent/chat:listMessages and agent/proposals:acceptRecommendation, S8;
// idempotent per card, the dinner's groceries reach the active list). Shaped like the backend;
// tests and onboarding's browser tests pass them over the registered fakes, so the owners' own
// fakes stay the only registered ones. The context documents (context/docs, S10) are registered
// now (src/backend/fake/handlers/settings.ts), so onboarding uses those.
import { ConvexError } from "convex/values"
import {
	type FakeContext,
	type FakeDoc,
	type FakeHandlers,
	fakeHandlers,
} from "../../src/backend/fake"
import { recordChange } from "../../src/backend/fake/handlers/change-log"

const live = (ctx: FakeContext, table: string) =>
	ctx.db.all(table).filter((row) => row.deletedAt === undefined && row.archivedAt === undefined)

/** `agent/chat:listMessages`, as far as onboarding reads it (the first-plan cards). */
function listMessages(ctx: FakeContext, args: { limit?: number }) {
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
}

// agent/proposals:acceptRecommendation: a copy of S8's registered fake (pkg/s8 505674f,
// src/backend/fake/handlers/chat-proposals.ts), so the swap at merge is drop-in.
type Raw = Record<string, unknown>

const refuse = (error: string) => new ConvexError({ error })
const str = (value: unknown) => (typeof value === "string" && value ? value : undefined)

function receiptOf(row: FakeDoc, fields: { date?: string; mealType?: string; slotId?: string }) {
	const date = fields.date ?? str(row.intendedDate)
	const mealType = fields.mealType ?? str(row.intendedMealType) ?? "dinner"
	return {
		summary: `${mealType} ${date ?? ""}: ${String(row.title)}`,
		kind: "plan_slot",
		operation: "add",
		date,
		mealType,
		recipeTitle: row.title,
		status: "accepted",
		imageUrl: str(row.imageUrl),
		slotId: fields.slotId ?? str(row.acceptedSlotId),
	}
}

/** The reply that offered the card: card accepted, its accept door gone, the receipt added once. */
function persistReceipt(ctx: FakeContext, row: FakeDoc, runId: string, receipt: Raw) {
	const reply = ctx.db
		.all("agentChatMessages")
		.find((m) => m.runId === row.runId && m.role === "assistant")
	if (!reply) return
	const results = ((reply.results as Raw[] | undefined) ?? []).map((card) =>
		card.id === row._id
			? {
					...card,
					state: "accepted",
					allowedActions: ((card.allowedActions as string[] | undefined) ?? []).filter(
						(a) => a !== "accept",
					),
					actions: ((card.actions as Raw[] | undefined) ?? []).filter(
						(a) => a.id !== "accept" && a.kind !== "accept",
					),
				}
			: card,
	)
	const applied = (reply.appliedActions as Raw[] | undefined) ?? []
	const recorded = applied.some((a) => a.runId === runId)
	ctx.db.patch(reply._id, {
		results,
		appliedActions: recorded ? applied : [...applied, { ...receipt, runId }],
	})
}

/** The dinner's groceries on the active list (a list is started when there is none). */
function addGroceries(ctx: FakeContext, recipe: FakeDoc, runId: string) {
	let list = ctx.db.all("shoppingLists").find((l) => l.status !== "done")
	if (!list) {
		const household = ctx.db.all("households")[0]
		const id = ctx.db.insert("shoppingLists", {
			householdId: household?._id ?? "",
			status: "active",
			name: "Groceries",
		})
		list = ctx.db.get(id) as FakeDoc
	}
	const listId = list._id
	const onList = new Set(
		ctx.db
			.all("shoppingItems")
			.filter((i) => i.listId === listId && i.archivedAt === undefined && !i.rejectedAt)
			.map((i) => String(i.name).toLowerCase()),
	)
	for (const ingredient of (recipe.ingredients as Raw[] | undefined) ?? []) {
		const name = str(ingredient.name) ?? str(ingredient.raw)
		if (!name || onList.has(name.toLowerCase())) continue
		onList.add(name.toLowerCase())
		const itemId = ctx.db.insert("shoppingItems", {
			listId,
			name,
			category: str(ingredient.category) ?? "other",
			checked: false,
			source: "meal",
			sources: [],
		})
		ctx.db.patch(itemId, {
			sources: [
				{ itemId, origin: { kind: "recipe", recipeId: recipe._id, recipeTitle: recipe.title } },
			],
		})
		recordChange(ctx, runId, itemId, { archivedAt: ctx.now() })
	}
}

let acceptCounter = 0

function acceptRecommendation(
	ctx: FakeContext,
	args: { recommendationId: string; date?: string; mealType?: string },
) {
	const found = ctx.db.get(args.recommendationId)
	const row = found?._id.startsWith("agentRecommendations_") ? found : null
	if (!row) throw refuse("recommendation_not_found")
	if (row.status === "accepted") {
		const slotId = str(row.acceptedSlotId)
		const slot = slotId ? ctx.db.get(slotId) : null
		const runId = str(row.acceptedRunId)
		if (runId && slot && slot.deletedAt === undefined) {
			const receipt = receiptOf(row, { date: str(slot.date), mealType: str(slot.mealType) })
			persistReceipt(ctx, row, runId, receipt)
			return { runId, applied: [receipt] }
		}
		// Accepted before, but that slot was undone or removed since: apply it afresh.
	} else if (row.status !== "recommended") throw refuse("recommendation_not_acceptable")
	const recipe = ctx.db.get(String(row.recipeId))
	if (!recipe || recipe.deletedAt !== undefined) throw refuse("recipe_not_found")
	const date = args.date ?? str(row.intendedDate)
	if (!date) throw refuse("missing_recommendation_date")
	const mealType = args.mealType ?? str(row.intendedMealType) ?? "dinner"
	acceptCounter += 1
	const runId = `accept_${acceptCounter}`
	const slotId = ctx.db.insert("mealSlots", {
		date,
		mealType,
		status: "accepted",
		recipeId: recipe._id,
		title: row.title,
	})
	recordChange(ctx, runId, slotId, { deletedAt: ctx.now() })
	addGroceries(ctx, recipe, runId)
	ctx.db.patch(row._id, { status: "accepted", acceptedRunId: runId, acceptedSlotId: slotId })
	const receipt = receiptOf(row, { date, mealType, slotId })
	persistReceipt(ctx, row, runId, receipt)
	return { runId, applied: [receipt] }
}

const notOwned: FakeHandlers = {
	"agent/proposals:acceptRecommendation": acceptRecommendation,
	"agent/chat:listMessages": listMessages,
	"recipes:count": (ctx: FakeContext) => live(ctx, "recipes").length,
}

/** Every registered fake plus the ones onboarding borrows, for onboarding's tests. */
export const onboardingTestHandlers: FakeHandlers = { ...fakeHandlers, ...notOwned }
