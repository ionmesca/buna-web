// The demo's chat: four past sittings for History and today's open one, dated around the real day.
// Between them they hold every row the thread can draw from saved messages: a long formatted answer,
// thoughts, a recommendation to use, one already used and one turned down, receipts for the plan, the
// list, the pantry and memory, a change that failed, an undone change, a reply cut short, and a turn
// that never got its answer.
import type { FakeDb } from "../../../src/backend/fake"
import { lentilCard, seedLentil } from "../chat"
import { shift } from "../plan"
import { recipeCalled } from "./cookbook"

/** `now` stamps the messages; `today` is the local day (YYYY-MM-DD) their meals are planned around. */
export interface DemoTime {
	now: number
	today: string
}

type Raw = Record<string, unknown>
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const weekday = (today: string, offset: number) =>
	new Date(`${shift(today, offset)}T12:00:00Z`).toLocaleDateString("en", {
		weekday: "long",
		timeZone: "UTC",
	})

const CABBAGE = `Half a cabbage goes a long way. Three ideas, quickest first:

1. **Charred wedges** with miso butter, about 20 minutes.
2. **Slaw** for the fish tacos: lime, salt, a spoon of yoghurt.
3. **Soup**, with the white beans you already have.

### If it has been open a while

- Trim the cut side, it is fine underneath.
- Keep the rest wrapped and *cold*, up to a week.

Want one of these on the plan? The [Fish tacos](https://heybuna.com/recipes/fish-tacos) are already there, so the slaw is the least work.`

export interface Turn {
	ask: string
	reply?: string
	/** Fields on the saved reply: reasoning, appliedActions, results, replyComplete. */
	with?: Raw
	/** The turn stopped before Buna answered. */
	failed?: boolean
	runId?: string
}

export function sitting(
	db: FakeDb,
	at: { start: number; filed?: number; expires?: number },
	turns: Turn[],
) {
	const last = at.start + (turns.length - 1) * 6 * MINUTE
	const sessionId = db.insert("agentSessions", {
		startedAt: at.start,
		lastMessageAt: last,
		...(at.filed ? { filedAt: at.filed, filedReason: "new-day" } : {}),
		...(at.expires ? { expiresAt: at.expires } : {}),
	})
	for (const [index, turn] of turns.entries()) {
		const createdAt = at.start + index * 6 * MINUTE
		const runId = turn.runId ?? `run_${sessionId}_${index}`
		const row = { sessionId, runId, appliedActions: [], results: [] }
		db.insert("agentChatMessages", {
			...row,
			role: "user",
			content: turn.ask,
			clientTurnId: `ct_${sessionId}_${index}`,
			executionState: turn.failed ? "failed" : "settled",
			createdAt,
		})
		if (turn.reply !== undefined)
			db.insert("agentChatMessages", {
				...row,
				role: "assistant",
				content: turn.reply,
				createdAt: createdAt + 1,
				...turn.with,
			})
	}
}

/** A dinner Buna put on the plan: the slot, what Undo restores, and its receipt. */
function planned(db: FakeDb, runId: string, date: string, title: string, now: number): Raw {
	const recipe = recipeCalled(db, title)
	const slotId = db.insert("mealSlots", {
		householdId: recipe.householdId,
		date,
		mealType: "dinner",
		title,
		recipeId: recipe._id,
		status: "accepted",
	})
	const changed = { runId, entityId: slotId, before: { deletedAt: now }, undone: false }
	db.insert("changeRows", changed)
	return {
		kind: "plan_slot",
		operation: "add",
		date,
		mealType: "dinner",
		recipeTitle: title,
		imageUrl: recipe.imageUrl,
		status: "accepted",
		slotId,
	}
}

/** A recommendation that was already answered, so it carries no button. */
function answered(db: FakeDb, title: string, state: "accepted" | "rejected", reason: string): Raw {
	const recipe = recipeCalled(db, title)
	return {
		id: `card_${recipe.slug}`,
		kind: "recipe_recommendation",
		state,
		title,
		subtitle: "Dinner",
		reason,
		recipeId: recipe._id,
		recipeSlug: recipe.slug,
		imageUrl: recipe.imageUrl,
	}
}

function pastSittings(db: FakeDb, { now, today }: DemoTime, lentil: Raw) {
	const filed = (daysAgo: number) => ({
		start: now - daysAgo * DAY,
		filed: now - (daysAgo - 1) * DAY,
	})
	sitting(db, filed(9), [
		{ ask: "What can I do with half a cabbage?", reply: CABBAGE },
		{ ask: "The slaw, thanks", reply: "Good choice. Make it an hour ahead so it softens." },
	])
	sitting(db, filed(6), [
		{
			ask: "Mia has gone off coriander",
			reply: "Noted. I'll leave it on the side from now on.",
			with: {
				appliedActions: [
					{ kind: "memory_update", operation: "update", summary: "Memory updated: people" },
				],
			},
		},
		{
			ask: "We're out of rice and we have three tins of tomatoes",
			reply: "I updated the pantry, but the rice didn't make it onto the list.",
			with: {
				appliedActions: [
					{ kind: "add_pantry_items", operation: "add", summary: "Added chopped tomatoes" },
					{
						kind: "add_shopping_items",
						operation: "failed",
						summary: "The list was busy",
						shoppingItems: [{ name: "basmati rice", amount: 1, unit: "kg" }],
					},
				],
			},
		},
	])
	sitting(db, filed(3), [
		{
			ask: "Something for a dinner party, eight people",
			reply: "Two that hold well while you talk.",
			with: {
				reasoning:
					"Eight people, so one big pot or tray. Chris is happy with lamb. Nothing that needs last-minute frying.",
				results: [
					answered(
						db,
						"Slow roast lamb shoulder",
						"accepted",
						"It wants four hours and no attention.",
					),
					answered(
						db,
						"Old-school lasagne",
						"rejected",
						"Made the day before, baked on the night.",
					),
				],
			},
		},
		{
			ask: "And a full menu around the lamb, with timings",
			reply: "Start the lamb at **two**. At five, put the potatoes in under it. While they",
			with: { replyComplete: false },
		},
	])
	sitting(db, { start: now - 20 * HOUR, filed: now - 3 * HOUR }, [
		{
			ask: `What should we have for dinner next ${weekday(today, 8)}?`,
			reply: "How about **lentil curry**? It's quick and uses what's already in the pantry.",
			runId: "run_lentil",
			with: { results: [lentil] },
		},
	])
}

function todaysSitting(db: FakeDb, { now, today }: DemoTime, listId: string) {
	const basil = db.insert("shoppingItems", {
		listId,
		name: "Basil",
		category: "herbs",
		checked: false,
		source: "agent",
	})
	const undoBasil = { entityId: basil, before: { archivedAt: now }, undone: false }
	db.insert("changeRows", { runId: "run_basil", ...undoBasil })
	const dinners = [
		planned(db, "run_two_dinners", shift(today, 5), "Mushroom risotto", now),
		planned(db, "run_two_dinners", shift(today, 6), "Miso salmon", now),
	]
	sitting(db, { start: now - HOUR, expires: now + 3 * HOUR }, [
		{
			ask: "Add basil to the list",
			reply: "Basil is on the list.",
			runId: "run_basil",
			with: {
				appliedActions: [
					{
						kind: "add_shopping_items",
						operation: "add",
						summary: "Added basil",
						shoppingItems: [{ name: "basil", amount: 1, unit: "bunch" }],
					},
				],
			},
		},
		{ ask: "Move Thursday's tacos to Friday", failed: true },
		{
			ask: "Swap tonight's soup for pancakes",
			reply: "Done, pancakes tonight.",
			with: {
				appliedActions: [
					{
						kind: "swap_slot",
						operation: "swap",
						date: shift(today, 0),
						mealType: "dinner",
						recipeTitle: "Buttermilk pancakes",
						imageUrl: recipeCalled(db, "Buttermilk pancakes").imageUrl,
						status: "accepted",
						undone: true,
					},
				],
			},
		},
		{
			ask: `Plan dinner for ${weekday(today, 5)} and ${weekday(today, 6)}`,
			reply: "I put two dinners on the plan and added what they need to the list.",
			runId: "run_two_dinners",
			with: {
				reasoning: `${weekday(today, 5)} and ${weekday(today, 6)} are open. Something slow and warm first, then fish.`,
				appliedActions: [
					...dinners,
					{ kind: "shopping_sync", operation: "add", summary: "Added 6 items to your list" },
				],
			},
		},
	])
}

/** Adds the lentil curry recipe (seedLentil) and the thread. Call before the cookbook is dressed. */
export function seedDemoLentil(db: FakeDb, householdId: string, { now, today }: DemoTime) {
	const lentil = seedLentil(db, householdId, now - 20 * HOUR)
	db.patch(lentil.recommendationId, { intendedDate: shift(today, 8) })
	return lentil
}

export function seedDemoChat(
	db: FakeDb,
	time: DemoTime,
	{ listId, lentil }: { listId: string; lentil: { recommendationId: string; recipeId: string } },
) {
	const { today } = time
	const card = {
		...lentilCard(lentil.recommendationId, lentil.recipeId),
		subtitle: `Dinner · ${weekday(today, 8)}`,
		date: shift(today, 8),
		imageUrl: recipeCalled(db, "Lentil curry").imageUrl,
	}
	pastSittings(db, time, card)
	todaysSitting(db, time, listId)
}
