// The fake household's Activity (activityEvents.ts `list`): what the fake's writes and seeds tell on
// `auditLog` rows, and the cook logs, as events a person would tell, newest first, a page at a time.
// `tellActivity` is how a write leaves its line. Undo is offered on what an agent did and on what was
// deleted, until its run is undone.
import type { FakeDoc } from "../db"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { callerId, memberRows } from "./household"

const PAGE = 40

/** What a change was about, as `activityEvents:list` says it. */
export interface Told {
	what: string
	/** Recipes by their id, and dishes that have none ("Leftovers"). */
	dishes?: Array<{ recipeId?: string; title?: string }>
	names?: string[]
	/** How many, when the dishes and names here are not all of them, or a meal has two. */
	count?: number
	collection?: string
	mealType?: string
	date?: string
	was?: string
}

export interface Teller {
	kind: "member" | "app" | "buna"
	name?: string
	userId?: string | null
}

/** One line for a change; without `by`, whoever is signed in did it. */
export function tellActivity(
	ctx: FakeContext,
	told: Told,
	details: { runId: string; reason?: string },
	by: Teller = { kind: "member", userId: callerId(ctx.db) },
	at = ctx.now(),
) {
	return ctx.db.insert("auditLog", {
		householdId: ctx.db.all("households")[0]?._id,
		told,
		by,
		details,
		createdAt: at,
	})
}

/** What is known of an app: what its connection proves. */
function appOf(ctx: FakeContext, name: string | undefined) {
	const token = ctx.db.all("bearerTokens").find((row) => row.label === name)
	return { provenHost: token?.provenHost, onThisComputer: token?.onThisComputer }
}

/** A member by their first name, whoever else as they are called; a stranger is "someone". */
function whoOf(ctx: FakeContext, by: Teller) {
	if (by.kind === "app") return { kind: by.kind, name: by.name, ...appOf(ctx, by.name) }
	if (by.kind !== "member") return { kind: by.kind, name: by.name }
	const home = ctx.db.all("households")[0]
	const member = memberRows(ctx.db, String(home?._id)).find(
		(row) => row.userId === by.userId || (!by.userId && row.displayName === by.name),
	)
	if (!member) return { kind: "someone" }
	const [first] = String(member.displayName).split(" ")
	return { kind: "member", name: first, userId: member.userId }
}

function dishOf(ctx: FakeContext, dish: { recipeId?: string; title?: string }) {
	const { recipeId } = dish
	if (!recipeId) return dish.title ? [{ title: dish.title }] : []
	const recipe = ctx.db.get(recipeId)
	if (!recipe) return []
	const { title, imageUrl, thumbUrl, deletedAt } = recipe
	return [deletedAt === undefined ? { recipeId, title, imageUrl, thumbUrl } : { title }]
}

const runOf = (row: FakeDoc) => (row.details as { runId?: string } | undefined)?.runId

/** What a run changed is there, or was taken back; an undo can be undone in turn. */
function stands(ctx: FakeContext, runId: string): boolean {
	const undone = ctx.db.all("changeRows").find((row) => row.runId === runId)?.undoneBy
	return undone === undefined || !stands(ctx, String(undone))
}

interface ToldUndo {
	runId: string
	state: "can" | "done"
}

/** On what an agent did and what was deleted: the run Undo takes back, or that it was taken back. */
export function undoOf(ctx: FakeContext, row: FakeDoc): ToldUndo | undefined {
	const runId = runOf(row)
	const offered =
		(row.by as Teller).kind !== "member" || (row.told as Told).what.startsWith("deleted")
	const changes = ctx.db.all("changeRows").filter((change) => change.runId === runId)
	if (!runId || !offered || changes.length === 0) return undefined
	if (!stands(ctx, runId)) return { runId, state: "done" }
	return changes.some((change) => change.undone) ? undefined : { runId, state: "can" }
}

function toldEvents(ctx: FakeContext, undo: typeof undoOf) {
	return ctx.db
		.all("auditLog")
		.filter((row) => row.told)
		.reverse()
		.map((row) => {
			const { dishes = [], names = [], count, ...told } = row.told as Told
			const tell = () => ({
				...told,
				who: whoOf(ctx, row.by as Teller),
				count: count ?? Math.max(dishes.length, names.length),
				dishes: dishes.flatMap((dish) => dishOf(ctx, dish)),
				names,
				reason: (row.details as { reason?: string }).reason,
				undo: undo(ctx, row),
			})
			return { id: row._id, at: Number(row.createdAt), tell }
		})
}

/** A cook with a thumb up is "loved"; one that was taken back is not told. */
function cookEvents(ctx: FakeContext) {
	const at = (row: FakeDoc) => Number(row.occurredAt ?? row._creationTime)
	const takenBack = new Set<string>()
	return ctx.db
		.all("cookLogs")
		.reverse()
		.sort((a, b) => at(b) - at(a))
		.flatMap((row) => {
			const meal = `${row.slotId}:${row.recipeId}`
			if (row.eventType === "uncooked") takenBack.add(meal)
			const cooked = row.eventType === "cooked" || row.eventType === "manual"
			if (!cooked || (row.slotId && takenBack.delete(meal))) return []
			const by = { kind: "member", name: row.actor, userId: row.userId } as Teller
			const tell = () => ({
				who: whoOf(ctx, by),
				what: row.sentiment === "up" ? "loved" : "cooked",
				count: 1,
				dishes: dishOf(ctx, { recipeId: String(row.recipeId) }),
				names: [],
			})
			return [{ id: row._id, at: at(row), tell }]
		})
}

/**
 * One page; only what is on it is told, so a self-hosted Buna reads no more than that. Each list comes
 * latest first, so two of its lines from the same millisecond stay that way round.
 */
export function activityPage(ctx: FakeContext, args: { cursor?: string }, undo = undoOf) {
	const events = [...toldEvents(ctx, undo), ...cookEvents(ctx)].sort((a, b) => b.at - a.at)
	const start = args.cursor ? Number(args.cursor) : 0
	const hasMore = events.length > start + PAGE
	return {
		items: events.slice(start, start + PAGE).map(({ id, at, tell }) => ({ id, at, ...tell() })),
		hasMore,
		cursor: hasMore ? String(start + PAGE) : undefined,
	}
}

export const libraryActivityHandlers: FakeHandlers = {
	"activityEvents:list": (ctx: FakeContext, args: { cursor?: string }) => activityPage(ctx, args),
}
