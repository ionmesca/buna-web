// Fake `agent/proposals:acceptRecommendation` (S8 owns agent/proposals:* in the fake; onboarding's
// plan_my_meals calls it too). Mirrors convex/agent/proposals.ts: the card is an
// `agentRecommendations` row; a second accept of a card whose slot still stands answers with the
// first run (idempotent, date and meal ignored); refusals are `ConvexError({ error: code })`; the
// plan slot is written under a fresh run, the dinner's groceries reach the active list under the
// same run (the backend's meal shopping sync), so one Undo takes both back; and the reply that
// carried the card is marked accepted and gains the receipt once.
import { ConvexError } from "convex/values"
import type { FakeDoc } from "../db"
import type { FakeContext } from "../live-queries"
import { sequenced } from "../sequence"
import { recordChange } from "./change-log"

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

/** The active shopping list's id; one is started when there is none (S4's shapes). */
export function activeListId(ctx: FakeContext): string {
	const list = ctx.db.all("shoppingLists").find((l) => l.status !== "done")
	if (list) return list._id
	const household = ctx.db.all("households")[0]
	return ctx.db.insert("shoppingLists", {
		householdId: household?._id ?? "",
		status: "active",
		name: "Groceries",
	})
}

/** The dinner's groceries on the active list (a list is started when there is none). */
export function addGroceries(ctx: FakeContext, recipe: FakeDoc, runId: string) {
	const listId = activeListId(ctx)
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
		const { amount, unit, imageUrl } = ingredient
		const itemId = ctx.db.insert("shoppingItems", {
			listId,
			name,
			amount,
			unit,
			imageUrl,
			category: str(ingredient.category) ?? "other",
			checked: false,
			source: "meal",
			sources: [],
		})
		ctx.db.patch(itemId, {
			sources: [
				{
					itemId,
					amount,
					unit,
					origin: { kind: "recipe", recipeId: recipe._id, recipeTitle: recipe.title },
				},
			],
		})
		recordChange(ctx, runId, itemId, { archivedAt: ctx.now() })
	}
}

let acceptCounter = 0

export function acceptRecommendation(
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
	const runId = `accept_${sequenced(acceptCounter)}`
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
