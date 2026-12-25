// Fake Plan writes (mealSlots:*), shaped like the backend: version checks, one dish or the whole
// meal, feedback refused on an uncooked dish, cooked meals protected, every change recorded under
// the run id so undo_run reverses it. The reads live in ./plan.ts, the guarded clear in
// ./plan-clear.ts.
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext } from "../live-queries"
import { sequenced } from "../sequence"
import { recordChange } from "./change-log"
import { recordCookEvents } from "./plan-cook-log"

type Action = "accept" | "skip" | "cook" | "uncook"
interface Dish {
	dishId: string
	recipeId?: string
	title?: string
	status?: string
	feedback?: { sentiment: string; note?: string }
}

export const versionOf = (doc: FakeDoc) =>
	typeof doc.updatedAt === "number" ? doc.updatedAt : doc._creationTime
export const dishesOf = (slot: FakeDoc) => (slot.dishes as Dish[] | undefined) ?? []
let dishCounter = 0
function newDishId() {
	dishCounter += 1
	return `dish${sequenced(dishCounter.toString(36).padStart(6, "0"))}`
}
let runCounter = 0
export function runIdFor(changeRunId: unknown): string {
	if (typeof changeRunId === "string" && changeRunId) return changeRunId
	runCounter += 1
	return `change_plan_${sequenced(runCounter)}`
}

export const receipt = (runId: string) => ({
	outcome: "applied",
	operationId: runId,
	affected: [],
	recovery: { class: "reversible", undoHandle: runId },
})
const conflict = (slot: FakeDoc) => ({
	ok: false,
	currentVersion: versionOf(slot),
	error: {
		code: "version_conflict",
		message: "This meal changed since you read it.",
		details: { currentVersion: versionOf(slot) },
	},
	receipt: {
		outcome: "refused",
		operationId: "refused",
		affected: [],
		recovery: { class: "irreversible", statement: "nothing changed" },
	},
})

export const live = (ctx: FakeContext) =>
	ctx.db
		.all("mealSlots")
		.filter((s) => s.deletedAt === undefined)
		.sort(
			(a, b) =>
				String(a.date).localeCompare(String(b.date)) ||
				String(a.mealType).localeCompare(String(b.mealType)),
		)

/** Writes `fields` to a slot, recording what they overwrote so undo_run can put it back. */
export function change(
	ctx: FakeContext,
	runId: string,
	slot: FakeDoc,
	fields: Record<string, unknown>,
) {
	recordChange(
		ctx,
		runId,
		slot._id,
		Object.fromEntries([...Object.keys(fields), "updatedAt"].map((k) => [k, slot[k]])),
	)
	ctx.db.patch(slot._id, { ...fields, updatedAt: Math.max(ctx.now(), versionOf(slot) + 1) })
}

/** A one-dish slot mirrors its dish onto its own fields, as the backend projects it. */
function projected(dishes: Dish[], status: string) {
	const only = dishes.length === 1 ? dishes[0] : undefined
	return {
		dishes,
		status,
		recipeId: only?.recipeId,
		title: only?.recipeId ? undefined : only?.title,
	}
}

function requireSlot(ctx: FakeContext, slotId: string) {
	const slot = ctx.db.get(slotId)
	if (!slot || slot.deletedAt !== undefined)
		throw fakeDomainError("not_found", "That meal is no longer on the plan.")
	return slot
}

const STATUS: Record<Action, (slot: FakeDoc) => string> = {
	accept: () => "accepted",
	skip: () => "skipped",
	cook: () => "cooked",
	uncook: (slot) => (slot.selectedAlternativeIndex !== undefined ? "swapped" : "accepted"),
}

function decide(
	ctx: FakeContext,
	slot: FakeDoc,
	action: Action,
	runId: string,
	dishId?: string,
	requestId?: string,
) {
	const status = STATUS[action](slot)
	const dishes = dishesOf(slot)
	if (dishId !== undefined && !dishes.some((d) => d.dishId === dishId))
		throw fakeDomainError("not_found", "That dish is no longer part of this meal.")
	if (action === "cook" || action === "uncook") {
		const decided = dishes.filter((d) => dishId === undefined || d.dishId === dishId)
		const counted =
			decided.length > 0 ? decided : [{ dishId: "slot", recipeId: slot.recipeId as string }]
		recordCookEvents(ctx, slot._id, counted, action, requestId)
	}
	const next = dishes.map((d) =>
		dishId === undefined || d.dishId === dishId ? { ...d, status } : d,
	)
	const all = next.map((d) => d.status ?? slot.status)
	const slotStatus = dishId === undefined || all.every((s) => s === status) ? status : slot.status
	change(ctx, runId, slot, { dishes: next, status: slotStatus })
	return status
}

export function setSlotStatus(
	ctx: FakeContext,
	args: {
		slotId: string
		action: Action
		dishId?: string
		expectedVersion?: number
		changeRunId?: string
		requestId?: string
	},
) {
	const slot = requireSlot(ctx, args.slotId)
	if (args.expectedVersion !== undefined && args.expectedVersion !== versionOf(slot))
		return conflict(slot)
	const runId = runIdFor(args.changeRunId)
	const status = decide(ctx, slot, args.action, runId, args.dishId, args.requestId)
	return { success: true, status, receipt: receipt(runId) }
}

export function batchSetSlotStatus(
	ctx: FakeContext,
	args: { slotIds: string[]; action: Action; changeRunId?: string; requestId?: string },
) {
	const runId = runIdFor(args.changeRunId)
	for (const id of args.slotIds)
		decide(ctx, requireSlot(ctx, id), args.action, runId, undefined, args.requestId)
	return {
		success: true,
		updated: args.slotIds.length,
		results: [],
		runId,
		receipt: receipt(runId),
	}
}

export function saveCookFeedback(
	ctx: FakeContext,
	args: { slotId: string; sentiment: string; note?: string; dishId?: string; changeRunId?: string },
) {
	const slot = requireSlot(ctx, args.slotId)
	const dishes = dishesOf(slot)
	if (dishes.length > 1 && args.dishId === undefined)
		throw fakeDomainError("dish_required", "Say which dish this feedback is for.")
	const target = dishes.find((d) => args.dishId === undefined || d.dishId === args.dishId)
	if ((target?.status ?? slot.status) !== "cooked")
		throw fakeDomainError("meal_not_cooked", "Mark this meal cooked before saving how it went.")
	const runId = runIdFor(args.changeRunId)
	const feedback = { sentiment: args.sentiment, ...(args.note ? { note: args.note } : {}) }
	change(ctx, runId, slot, { dishes: dishes.map((d) => (d === target ? { ...d, feedback } : d)) })
	return { success: true, receipt: receipt(runId) }
}

export function swapSlotAlternative(
	ctx: FakeContext,
	args: {
		slotId: string
		alternativeIndex?: number
		expectedVersion?: number
		changeRunId?: string
	},
) {
	const slot = requireSlot(ctx, args.slotId)
	if (args.expectedVersion !== undefined && args.expectedVersion !== versionOf(slot))
		return conflict(slot)
	const alternatives = (slot.alternatives as Array<{ recipeId: string }>) ?? []
	const index = args.alternativeIndex ?? 0
	const alt = alternatives[index]
	if (!alt) throw fakeDomainError("invalid_alternative", "That option is no longer offered.")
	const runId = runIdFor(args.changeRunId)
	const [dish] = dishesOf(slot)
	change(ctx, runId, slot, {
		...projected(
			[{ dishId: dish?.dishId ?? newDishId(), recipeId: alt.recipeId, status: "swapped" }],
			"swapped",
		),
		selectedAlternativeIndex: index,
	})
	return {
		success: true,
		status: "swapped",
		selectedAlternativeIndex: index,
		receipt: receipt(runId),
	}
}

export function deleteSlot(ctx: FakeContext, args: { slotId: string; changeRunId?: string }) {
	const slot = requireSlot(ctx, args.slotId)
	const base = { slotId: slot._id, stableKey: `${slot.date}:${slot.mealType}` }
	if (slot.status === "cooked" || dishesOf(slot).some((d) => d.status === "cooked"))
		return { ...base, success: false, outcome: "cooked_protected" }
	change(ctx, runIdFor(args.changeRunId), slot, { deletedAt: ctx.now() })
	return { ...base, success: true, outcome: "deleted", previousStatus: slot.status }
}

interface SlotPayload {
	date?: string
	mealType?: string
	status?: string
	recipeId?: string
	title?: string
	dishes?: Array<{ dishId?: string; recipeId?: string; title?: string }>
}

export function replaceSlot(
	ctx: FakeContext,
	args: {
		slotId?: string
		slot: SlotPayload
		expectAbsent?: boolean
		expectedVersion?: number
		changeRunId?: string
	},
) {
	const runId = runIdFor(args.changeRunId)
	const wanted = args.slot.dishes ?? [{ recipeId: args.slot.recipeId, title: args.slot.title }]
	const existing = args.slotId
		? requireSlot(ctx, args.slotId)
		: live(ctx).find((s) => s.date === args.slot.date && s.mealType === args.slot.mealType)
	const done = (slotId: string) => ({
		success: true as const,
		outcome: "replaced",
		slotId,
		stableKey: `${args.slot.date}:${args.slot.mealType}`,
		receipt: receipt(runId),
	})
	if (!existing) {
		const dishes = wanted.map((d) => ({
			dishId: newDishId(),
			recipeId: d.recipeId,
			title: d.recipeId ? undefined : d.title,
		}))
		const status = args.slot.status ?? "proposed"
		const id = ctx.db.insert("mealSlots", {
			date: args.slot.date,
			mealType: args.slot.mealType,
			alternatives: [],
			...projected(dishes, status),
		})
		recordChange(ctx, runId, id, { deletedAt: ctx.now() })
		return done(id)
	}
	if (
		args.expectAbsent ||
		(args.expectedVersion !== undefined && args.expectedVersion !== versionOf(existing))
	)
		return conflict(existing)
	const before = dishesOf(existing)
	const dishes = wanted.map(
		(d) =>
			before.find((b) => b.dishId === d.dishId) ?? {
				dishId: newDishId(),
				recipeId: d.recipeId,
				title: d.recipeId ? undefined : d.title,
			},
	)
	if (before.some((b) => b.status === "cooked" && !dishes.includes(b)))
		return {
			success: false as const,
			outcome: "cooked_protected",
			stableKey: `${existing.date}:${existing.mealType}`,
		}
	change(ctx, runId, existing, projected(dishes, args.slot.status ?? String(existing.status)))
	return done(existing._id)
}
