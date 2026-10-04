// Fake reads and writes onboarding leans on outside its own module: the household context documents
// (context/docs.ts read_context and update_context, with the version check, the 1 to 10 operations,
// the caps and the safety line format), the household's default servings (households.ts
// upsertHousehold), and what a first plan can draw from (recipes:count, catalog:stats, the agent
// preflight's web search). Tables use the backend's names, so other packages' fakes read the same rows.
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"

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

export const onboardingContextHandlers: FakeHandlers = {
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
	"catalog:stats": (ctx: FakeContext) => ({
		total: ctx.db
			.all("catalogEntries")
			.filter((row) => row.status === "approved" && row.mealType === "dinner").length,
	}),
	"agent/preflight:getAgentPreflight": (ctx: FakeContext) => ({
		contractVersion: "v1",
		webSearch: { configured: ctx.db.all("fakeConfig").some((row) => row.webSearch === true) },
	}),
}
