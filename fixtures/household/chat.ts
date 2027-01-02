// Ana's Kitchen's chat: an earlier sitting with a recommendation, and today's sitting with a list
// change and a two-dinner plan (one run, so one Undo). Plus `scriptedTurn`, which plays a reply
// through the real stream parser and then persists it the way the backend's chat worker does, so a
// test sees the live overlay hand over to the durable rows. The Chat package owns this file.
import type { ChatAbout } from "../../src/backend/chat-about"
import type { ChatScript, FakeDb } from "../../src/backend/fake"
import { type FakeTurn, recordChatTurn } from "../../src/backend/fake/handlers/chat"
import type { SeededHousehold } from "./index"

const HOUR = 3_600_000
type Raw = Record<string, unknown>

export const CHAT_RUNS = { basil: "run_basil", twoDinners: "run_two_dinners" } as const
/** The lentil card as the backend stores it on the reply, for a recommendation row's id. */
export function lentilCard(recommendationId: string, recipeId: string): Raw {
	return {
		id: recommendationId,
		kind: "recipe_recommendation",
		state: "recommended",
		title: "Lentil curry",
		subtitle: "Dinner · Thursday",
		reason: "Quick, pantry friendly, and different from the rest of the week.",
		recipeId,
		recipeSlug: "lentil-curry",
		appUrl: "https://heybuna.com/recipes/lentil-curry",
		date: "2026-10-08",
		mealType: "dinner",
		allowedActions: ["inspect", "accept"],
		actions: [
			{
				id: "accept",
				kind: "accept",
				label: "Use",
				mutation: "agent/proposals:acceptRecommendation",
				args: { recommendationId },
			},
		],
	}
}

/** The lentil recipe and Buna's card for it (an `agentRecommendations` row, as the backend keeps). */
export function seedLentil(db: FakeDb, householdId: string, now: number) {
	const recipeId = db.insert("recipes", {
		householdId,
		title: "Lentil curry",
		slug: "lentil-curry",
		ingredients: [
			{ raw: "1 cup red lentils", name: "red lentils", category: "pantry" },
			{ raw: "1 can coconut milk", name: "coconut milk", category: "pantry" },
			{ raw: "1 bunch coriander", name: "coriander", category: "produce" },
		],
	})
	const recommendationId = db.insert("agentRecommendations", {
		householdId,
		runId: "run_lentil",
		recipeId,
		recipeSlug: "lentil-curry",
		title: "Lentil curry",
		reason: "Quick, pantry friendly, and different from the rest of the week.",
		intendedDate: "2026-10-08",
		intendedMealType: "dinner",
		status: "recommended",
		ts: now,
	})
	return { recipeId, recommendationId }
}

/** Puts yesterday's suggestion in today's talk: Chat shows one sitting at a time. */
export function suggestToday(db: FakeDb) {
	const open = db.all("agentSessions").find((session) => session.filedAt === undefined)
	for (const row of db.all("agentChatMessages"))
		if (row.runId === "run_lentil") db.patch(row._id, { sessionId: open?._id })
}

/** Today's talk as a long one, further than a phone shows: everything ever said belongs to it, and more. */
export function talkAtLength(db: FakeDb) {
	const sessionId = db.all("agentSessions").find((session) => session.filedAt === undefined)?._id
	for (const row of db.all("agentChatMessages")) db.patch(row._id, { sessionId })
	const first = Math.min(...db.all("agentChatMessages").map((row) => Number(row.createdAt)))
	for (let n = 0; n < 8; n += 1)
		db.insert("agentChatMessages", {
			role: n % 2 ? "assistant" : "user",
			content: "And what goes with that, if nobody wants rice again this week?",
			appliedActions: [],
			results: [],
			runId: `run_long_${n >> 1}`,
			...(n % 2 ? {} : { clientTurnId: `ct_long_${n}`, executionState: "settled" }),
			createdAt: first - 100 + n,
			sessionId,
		})
}

/** The two dinners Buna planned today, then the list sync that followed them (one run). */
export function twoDinnerReceipts(slots: { tue: string; wed: string }): Raw[] {
	return [
		{
			kind: "plan_slot",
			operation: "add",
			date: "2026-10-06",
			mealType: "dinner",
			recipeTitle: "Chickpea tray bake",
			status: "accepted",
			slotId: slots.tue,
		},
		{
			kind: "plan_slot",
			operation: "add",
			date: "2026-10-07",
			mealType: "dinner",
			recipeTitle: "Miso salmon with greens",
			status: "accepted",
			slotId: slots.wed,
		},
		{ kind: "shopping_sync", operation: "add", summary: "Added 6 items to your list" },
	]
}

export interface SeededChat {
	recommendationId: string
	recipeId: string
}

/** Seeds two sittings: yesterday's (filed by time) and today's open one. `now` anchors the clock. */
export function seedChat(db: FakeDb, household: SeededHousehold, now: number): SeededChat {
	const lentil = seedLentil(db, household.householdId, now - 20 * HOUR)
	// Filed when today's sitting opened, as the backend does: one open sitting per household.
	const earlier = db.insert("agentSessions", {
		startedAt: now - 20 * HOUR,
		lastMessageAt: now - 20 * HOUR,
		filedAt: now - 2 * HOUR,
		filedReason: "new-day",
	})
	const today = db.insert("agentSessions", {
		startedAt: now - 2 * HOUR,
		lastMessageAt: now - HOUR,
		expiresAt: now + 3 * HOUR,
	})
	const slot = (date: string, title: string) => {
		const id = db.insert("mealSlots", { date, mealType: "dinner", title, status: "accepted" })
		// What undo puts back: no meal on that day before Buna planned one.
		db.insert("changeRows", {
			runId: CHAT_RUNS.twoDinners,
			entityId: id,
			before: { deletedAt: now },
			undone: false,
		})
		return id
	}
	// Basil on the open list, which its receipt's Undo takes off again.
	const list = db.all("shoppingLists").find((l) => l.status !== "done")
	const basil = db.insert("shoppingItems", {
		...(list ? { listId: list._id } : {}),
		name: "basil",
		category: "Produce",
		checked: false,
		source: "agent",
	})
	db.insert("changeRows", {
		runId: CHAT_RUNS.basil,
		entityId: basil,
		before: { archivedAt: now },
		undone: false,
	})
	const slots = {
		tue: slot("2026-10-06", "Chickpea tray bake"),
		wed: slot("2026-10-07", "Miso salmon with greens"),
	}
	const row = (sessionId: string, at: number, fields: Raw) =>
		db.insert("agentChatMessages", {
			appliedActions: [],
			results: [],
			createdAt: at,
			sessionId,
			...fields,
		})
	row(earlier, now - 20 * HOUR, {
		role: "user",
		content: "What should we have for dinner Thursday?",
		clientTurnId: "ct_seed_1",
		runId: "run_lentil",
		executionState: "settled",
	})
	row(earlier, now - 20 * HOUR + 1, {
		role: "assistant",
		content: "How about **lentil curry**? It's quick and uses what's already in the pantry.",
		runId: "run_lentil",
		results: [lentilCard(lentil.recommendationId, lentil.recipeId)],
	})
	row(today, now - 2 * HOUR, {
		role: "user",
		content: "Add basil to Saturday's salad",
		clientTurnId: "ct_seed_2",
		runId: CHAT_RUNS.basil,
		executionState: "settled",
	})
	row(today, now - 2 * HOUR + 1, {
		role: "assistant",
		content: "Basil is on the list for Saturday.",
		runId: CHAT_RUNS.basil,
		appliedActions: [
			{
				kind: "add_shopping_items",
				operation: "add",
				summary: "Added basil",
				shoppingItems: [{ name: "basil", amount: 1, unit: "bunch" }],
			},
		],
	})
	row(today, now - HOUR, {
		role: "user",
		content: "Plan dinner for the next two days",
		clientTurnId: "ct_seed_3",
		runId: CHAT_RUNS.twoDinners,
		executionState: "settled",
	})
	row(today, now - HOUR + 1, {
		role: "assistant",
		content: "I put two dinners on the plan and added what they need to the list.",
		reasoning: "Tuesday and Wednesday are open. Something quick on Tuesday, fish on Wednesday.",
		runId: CHAT_RUNS.twoDinners,
		appliedActions: twoDinnerReceipts(slots),
	})
	return lentil
}

const sse = (parts: Raw[]) =>
	`${parts.map((p) => `data: ${JSON.stringify(p)}\n\n`).join("")}data: [DONE]\n\n`

/** One reply Buna gives in a test: its words, and the changes it makes under its run. */
export interface ScriptedReply {
	reply: string
	changes?: Raw[]
	results?: Raw[]
	/** When true the reply is played but never persisted (a lost worker). */
	unpersisted?: boolean
}

/**
 * A chat script that answers each message with the next reply, streamed as the backend would
 * (data-turn, changes, text in two pieces, finish), then persists the turn through the fake client.
 */
export function scriptedTurns(
	client: Parameters<typeof recordChatTurn>[0],
	replies:
		| ScriptedReply[]
		| ((message: string, withPhoto: boolean, about?: ChatAbout) => ScriptedReply),
	/** Drafts the reply a few words at a time and saves it at the end, as the hosted backend does. */
	drafted = false,
): ChatScript & { persisted: Array<Promise<unknown>> } {
	const queue = Array.isArray(replies) ? [...replies] : []
	const persisted: Array<Promise<unknown>> = []
	const script = (request: {
		message: string
		clientTurnId: string
		attachmentSessionIds?: string[]
		about?: ChatAbout
	}) => {
		const next =
			typeof replies === "function"
				? replies(request.message, (request.attachmentSessionIds?.length ?? 0) > 0, request.about)
				: (queue.shift() ?? { reply: "Done." })
		const runId = `run_${request.clientTurnId}`
		const half = Math.ceil(next.reply.length / 2)
		const turn: FakeTurn = {
			message: request.message,
			clientTurnId: request.clientTurnId,
			runId,
			reply: next.reply,
			appliedActions: next.changes ?? [],
			results: next.results ?? [],
			...(request.about ? { about: request.about } : {}),
			...(request.attachmentSessionIds?.length
				? { attachmentSessionIds: request.attachmentSessionIds }
				: {}),
		}
		const landed = () => {
			if (!next.unpersisted) persisted.push(recordChatTurn(client, turn))
		}
		const drafts = drafted ? (next.reply.match(/(?:\s*\S+){1,3}/g) ?? []) : []
		if (!drafted) landed()
		// The question is saved as it is taken, before there is an answer.
		else void recordChatTurn(client, { ...turn, reply: undefined })
		const wire = sse([
			{ type: "start" },
			{ type: "data-turn", data: { runId, clientTurnId: request.clientTurnId }, transient: true },
			...(next.changes ?? []).map((data) => ({
				type: "data-change",
				data: { runId, ...data },
				transient: true,
			})),
			...(next.results ?? []).map((data) => ({ type: "data-result", data, transient: true })),
			...drafts.map((delta) => ({ type: "data-draft", data: { runId, step: 0, delta } })),
			{ type: "text-delta", id: "t0", delta: next.reply.slice(0, half) },
			{ type: "text-delta", id: "t0", delta: next.reply.slice(half) },
			{ type: "finish" },
		])
		const stopped = () => void recordChatTurn(client, { ...turn, reply: undefined, stopped: true })
		return drafted ? { wire, landed, stopped } : wire
	}
	return Object.assign(script, { persisted })
}

/** The Friday after the coming one: past the seeded dinners, so a demo plan never lands on one. */
function nextWeeksFriday(from = new Date()): string {
	const day = new Date(from)
	day.setDate(day.getDate() + ((5 - day.getDay() + 7) % 7) + 7)
	return day.toLocaleDateString("en-CA")
}

/** The demo's answers at the stove: short, and only what fits whatever recipe is open. */
function cookReply(message: string, withPhoto: boolean, { ingredient }: ChatAbout): ScriptedReply {
	const asked = message.toLowerCase()
	if (withPhoto)
		return {
			reply: "Nearly. The edges are set and the middle still moves, so give it a little longer.",
		}
	if (/don't have/.test(asked))
		return {
			reply:
				"Leave it out if it is only a little. Otherwise use the closest thing you have, by weight.",
		}
	if (/wrong/.test(asked))
		return {
			reply:
				ingredient === undefined
					? "I read the step again and it holds together. What looks off to you?"
					: "The amount fits the rest of the recipe. What looks off to you?",
		}
	if (/how do i/.test(asked))
		return { reply: "Take it slowly and look more than you time. Stop as soon as it looks even." }
	return { reply: "This is the demo, so I can't look into that here." }
}

/**
 * The demo build's model (VITE_FAKE_BACKEND=1), keyed on the message like the local lane's fake
 * OpenAI: the list gets lemons, a plan gets next Friday's lentil curry (with a heybuna.com link that
 * opens the in-app Read page), anything else is told nothing changed. A photo is evidence, never
 * permission: a turn with one only reads it and changes nothing.
 */
export function demoReply(message: string, withPhoto = false, about?: ChatAbout): ScriptedReply {
	if (about) return cookReply(message, withPhoto, about)
	if (withPhoto)
		return {
			reply:
				"I can see milk, eggs and lemons on the receipt. Lemons are already on your list. Tell me which items to change and I'll do it.",
		}
	const asked = message.toLowerCase()
	if (/can you do/.test(asked))
		return {
			reply:
				"I plan dinners around what everyone eats, keep the shopping list, and help while you cook. Ask me anything about food, too.",
		}
	if (/salty/.test(asked))
		return { reply: "Add a splash of water or cream, then a squeeze of lemon. Taste, and repeat." }
	if (/shopping|list|buy/.test(asked))
		return {
			reply: "Lemons are on the list.",
			changes: [
				{
					kind: "add_shopping_items",
					operation: "add",
					summary: "Added lemons",
					shoppingItems: [{ name: "lemons", amount: 2 }],
				},
			],
		}
	if (/plan|dinner|cook|recipe/.test(asked))
		return {
			reply:
				"Next Friday is [lentil curry](https://heybuna.com/recipes/lentil-curry). It's quick and uses what's in the pantry.",
			changes: [
				{
					kind: "plan_slot",
					operation: "add",
					date: nextWeeksFriday(),
					mealType: "dinner",
					recipeTitle: "Lentil curry",
					status: "accepted",
				},
			],
		}
	return { reply: "This is the demo. Nothing was changed." }
}
