// Fake household documents (the backend's context/docs.ts), and the safety rules Buna suggests for a
// person to answer.
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { recordChange } from "./change-log"

// The household's four context documents (context/docs.ts): read them all with their versions, or
// change one with up to ten operations at the version the caller last read. Onboarding's Looks
// right writes the people and safety documents through it. A row is made on first touch.
const DOC_KINDS = ["safety", "people", "household", "now"] as const
type DocKind = (typeof DOC_KINDS)[number]
export const DOC_CAPS: Record<DocKind, number> = {
	safety: 1000,
	people: 2500,
	household: 1500,
	now: 1000,
}
const SAFETY_LINE = /^- (Household|[^:\s][^:]*): .+$/u

type DocOperation =
	| { op: "append"; text: string }
	| { op: "replace"; old_snippet: string; new_text: string }
	| { op: "remove"; old_snippet: string }

let contextRuns = 0

function docRow(ctx: FakeContext, kind: DocKind): FakeDoc {
	const found = ctx.db.all("contextDocs").find((row) => row.kind === kind)
	if (found) return found
	const id = ctx.db.insert("contextDocs", { kind, content: "", version: 1 })
	return ctx.db.get(id) as FakeDoc
}

function applyOperation(content: string, operation: DocOperation): string {
	if (operation.op === "append") return content ? `${content}\n${operation.text}` : operation.text
	if (!content.includes(operation.old_snippet))
		throw fakeDomainError("conflict", "old_snippet not found.")
	if (operation.op === "replace") return content.replace(operation.old_snippet, operation.new_text)
	return content.replace(operation.old_snippet, "")
}

function updateContext(
	ctx: FakeContext,
	args: { doc: DocKind; expectedVersion: number; operations: DocOperation[] },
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
	contextRuns += 1
	const runId = `context_${contextRuns}`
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

const lines = (text: string) => text.split("\n").filter((line) => line.trim() !== "")

/** What a suggestion does to the safety rules as they stand, in whole lines. A rule that went meanwhile
 *  needs no taking out, and one that is there already no writing. */
function safetyChange(current: string, row: FakeDoc) {
	const now = lines(current)
	const adds = ((row.adds as string[] | undefined) ?? []).filter((line) => !now.includes(line))
	const removes = ((row.removes as string[] | undefined) ?? []).filter((line) => now.includes(line))
	const content = [...now.filter((line) => !removes.includes(line)), ...adds].join("\n")
	return { content, adds, removes, full: content.length > DOC_CAPS.safety }
}

const safetyNow = (ctx: FakeContext) =>
	String(ctx.db.all("contextDocs").find((row) => row.kind === "safety")?.content ?? "")

function listSafetyProposals(ctx: FakeContext) {
	return ctx.db
		.all("contextDocProposals")
		.filter((row) => row.status === "pending")
		.map((row) => {
			const change = safetyChange(safetyNow(ctx), row)
			return {
				id: row._id,
				createdAt: row.createdAt ?? ctx.now(),
				adds: change.adds,
				removes: change.removes,
				full: change.full,
			}
		})
		.filter((row) => row.adds.length + row.removes.length > 0)
}

function resolveProposal(
	ctx: FakeContext,
	args: { proposalId: string; decision: "approve" | "reject" },
) {
	const row = ctx.db.all("contextDocProposals").find(({ _id }) => _id === args.proposalId)
	if (!row) throw fakeDomainError("not_found", "That suggestion is no longer there.")
	if (row.status !== "pending")
		throw fakeDomainError("conflict", "That suggestion was already answered.")
	if (args.decision === "reject") {
		ctx.db.patch(row._id, { status: "rejected" })
		return { proposalId: row._id, status: "rejected" }
	}
	const { content, full } = safetyChange(safetyNow(ctx), row)
	if (full)
		throw fakeDomainError(
			"quota_exceeded",
			"There is no room for this rule. Shorten another one in chat first. Nothing was changed.",
		)
	const doc = docRow(ctx, "safety")
	contextRuns += 1
	const runId = `context_${contextRuns}`
	recordChange(ctx, runId, doc._id, { content: doc.content })
	recordChange(ctx, runId, row._id, { status: "pending" })
	ctx.db.patch(doc._id, { content, version: Number(doc.version) + 1 })
	ctx.db.patch(row._id, { status: "approved" })
	return {
		proposalId: row._id,
		status: "approved",
		receipt: {
			outcome: "applied",
			operationId: runId,
			recovery: { class: "reversible", undoHandle: runId },
		},
	}
}

export const contextDocsHandlers: FakeHandlers = {
	"context/docs:read_context": (ctx: FakeContext) => ({
		docs: DOC_KINDS.map((kind) => {
			const row = ctx.db.all("contextDocs").find((doc) => doc.kind === kind)
			return { kind, content: row?.content ?? "", version: row?.version ?? 1 }
		}),
	}),
	"context/docs:update_context": updateContext,
	"context/docs:listSafetyProposals": listSafetyProposals,
	"context/docs:resolveProposal": resolveProposal,
}
