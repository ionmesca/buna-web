// Test-local fakes for the functions onboarding calls but does not own (docs/owners.md › Fake
// backend: one owner per Convex function): the context documents (context/docs, S10), the
// household's default servings (households:upsertHousehold, S10), the recipe count (S5), the agent
// preflight's web search (S10), Chat's messages and accepting a recommendation card
// (agent/chat:listMessages and agent/proposals:acceptRecommendation, S8; idempotent per card, the
// dinner's groceries reach the active list). Shaped like the
// backend; tests and onboarding's browser tests pass them over the registered fakes, so the owners'
// own fakes stay the only registered ones.
import { ConvexError } from "convex/values"
import {
	type FakeContext,
	type FakeDoc,
	type FakeHandlers,
	fakeDomainError,
	fakeHandlers,
} from "../../src/backend/fake"

const DOC_KINDS = ["safety", "people", "household", "now"] as const
type DocKind = (typeof DOC_KINDS)[number]
const DOC_CAPS: Record<DocKind, number> = { safety: 1000, people: 2500, household: 1500, now: 1000 }
const SAFETY_LINE = /^- (Household|[^:\s][^:]*): .+$/u

let runCounter = 0
const nextRun = (prefix: string) => {
	runCounter += 1
	return `${prefix}_${runCounter}`
}

const live = (ctx: FakeContext, table: string) =>
	ctx.db.all(table).filter((row) => row.deletedAt === undefined && row.archivedAt === undefined)

function docRow(ctx: FakeContext, kind: DocKind): FakeDoc {
	const found = ctx.db.all("contextDocs").find((row) => row.kind === kind)
	if (found) return found
	const id = ctx.db.insert("contextDocs", { kind, content: "", version: 1 })
	return ctx.db.get(id) as FakeDoc
}

type Operation =
	| { op: "append"; text: string }
	| { op: "replace"; old_snippet: string; new_text: string }
	| { op: "remove"; old_snippet: string }

function applyOperation(content: string, operation: Operation): string {
	if (operation.op === "append") return content ? `${content}\n${operation.text}` : operation.text
	if (!content.includes(operation.old_snippet))
		throw fakeDomainError("conflict", "old_snippet not found.")
	if (operation.op === "replace") return content.replace(operation.old_snippet, operation.new_text)
	return content.replace(operation.old_snippet, "")
}

function updateContext(
	ctx: FakeContext,
	args: { doc: DocKind; expectedVersion: number; operations: Operation[] },
) {
	const row = docRow(ctx, args.doc)
	const version = Number(row.version)
	if (args.expectedVersion !== version)
		return {
			ok: false,
			error: {
				code: "version_conflict",
				message: `${args.doc} is at version ${version}, you expected ${args.expectedVersion}.`,
			},
		}
	if (args.operations.length < 1 || args.operations.length > 10)
		throw fakeDomainError("invalid_request", "operations must contain 1–10 entries.")
	const content = args.operations.reduce(applyOperation, String(row.content))
	if (content.length > DOC_CAPS[args.doc])
		throw fakeDomainError("quota_exceeded", `This edit would put ${args.doc} over its cap.`)
	if (args.doc === "safety")
		for (const line of content.split("\n"))
			if (line && !SAFETY_LINE.test(line))
				throw fakeDomainError("invalid_request", `safety lines must each be "- <Name>: <rule>".`)
	const runId = nextRun("context")
	ctx.db.patch(row._id, { content, version: version + 1 })
	return {
		doc: args.doc,
		version: version + 1,
		receipt: {
			outcome: "applied",
			operationId: runId,
			recovery: { class: "reversible", undoHandle: runId },
		},
	}
}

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

const notOwned: FakeHandlers = {
	"agent/proposals:acceptRecommendation": acceptRecommendation,
	"agent/chat:listMessages": listMessages,
	"context/docs:read_context": (ctx: FakeContext) => ({
		docs: DOC_KINDS.map((kind) => {
			const row = ctx.db.all("contextDocs").find((doc) => doc.kind === kind)
			return { kind, content: row?.content ?? "", version: row?.version ?? 1 }
		}),
	}),
	"context/docs:update_context": updateContext,
	"households:upsertHousehold": (ctx: FakeContext, args: { defaultServings?: number }) => {
		const household = ctx.db.all("households")[0]
		if (!household) throw fakeDomainError("not_found", "No household.")
		const runId = nextRun("change")
		if (args.defaultServings !== undefined)
			ctx.db.patch(household._id, { defaultServings: args.defaultServings })
		return {
			success: true,
			created: false,
			household: ctx.db.get(household._id),
			receipt: { outcome: "applied", operationId: runId, recovery: { class: "compensatable" } },
		}
	},
	"recipes:count": (ctx: FakeContext) => live(ctx, "recipes").length,
	"agent/preflight:getAgentPreflight": (ctx: FakeContext) => ({
		contractVersion: "v1",
		webSearch: { configured: ctx.db.all("fakeConfig").some((row) => row.webSearch === true) },
	}),
}

/** Every registered fake plus the ones onboarding borrows, for onboarding's tests. */
export const onboardingTestHandlers: FakeHandlers = { ...fakeHandlers, ...notOwned }
