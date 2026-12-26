// Fake import jobs (importJobs.ts): the visible list (active and recently failed), one job's review
// payload, start / stop / try again, and save. The fake extracts at once and deterministically:
// a job lands in review with a small recipe read from the pasted text or the link's last path
// segment. A link whose path contains `/fail` fails as "no recipe"; one containing `/slow` stays
// pending; one containing `/limit` is refused as over the daily limit, and
// one into Buna's own catalog is saved at once, so stories and tests can
// reach every state without a model. A job and its saved recipe belong to the household the call
// named (the caller must be a member), else the caller's default, as on the backend.
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { callerId, defaultMembership, membershipIn } from "./household"

const ACTIVE = new Set(["pending", "extracting", "review"])
const WEEK_MS = 7 * 24 * 60 * 60 * 1000
/** Settled rows stay on the list for a week, as on the backend and the iPhone. */
const SETTLED = new Set(["failed", "saved", "cancelled"])

/** A link across attempts: host without www, path without a trailing slash, no query. */
function linkOf(url: unknown): string | undefined {
	if (typeof url !== "string") return undefined
	try {
		const parsed = new URL(url)
		return parsed.hostname.toLowerCase().replace(/^www\./, "") + parsed.pathname.replace(/\/+$/, "")
	} catch {
		return url
	}
}

const settledAt = (job: FakeDoc) => Number(job.settledAt ?? job.createdAt)

/** A failure the person has saved the same link since is done, and leaves the list (backend rule). */
function savedSince(ctx: FakeContext, job: FakeDoc): boolean {
	const link = linkOf(job.url)
	if (job.status !== "failed" || link === undefined) return false
	return ctx.db
		.all("importJobs")
		.some(
			(other) =>
				other.status === "saved" &&
				linkOf(other.url) === link &&
				other.householdId === job.householdId &&
				other.requestedBy === job.requestedBy &&
				settledAt(other) >= settledAt(job),
		)
}

function words(slug: string) {
	const text = slug
		.replace(/[-_]+/g, " ")
		.replace(/\.\w+$/, "")
		.trim()
	return text ? text[0]?.toUpperCase() + text.slice(1) : "Imported recipe"
}

/** What the fake "reads" from a link or a paste. */
export function fakeExtraction(source: { url?: string; text?: string }) {
	if (source.text) {
		const lines = source.text
			.split("\n")
			.map((line) => line.trim())
			.filter(Boolean)
		const [title = "Told recipe", ...rest] = lines
		const ingredients = rest.filter((line) => /^\d|^a |^an /i.test(line))
		const steps = rest.filter((line) => !ingredients.includes(line))
		return {
			title,
			ingredients: ingredients.length ? ingredients : ["1 thing you love"],
			steps: (steps.length ? steps : ["Cook it the way you always do."]).map((text) => ({ text })),
		}
	}
	const path = source.url ? new URL(source.url).pathname.split("/").filter(Boolean) : []
	return {
		title: words(path.at(-1) ?? ""),
		servings: 4,
		ingredients: ["2 tbsp olive oil", "1 onion, chopped", "400 g tinned tomatoes"],
		steps: [
			{ text: "Soften the onion in the oil." },
			{ text: "Add the tomatoes and simmer 15 minutes.", timerMinutes: 15 },
		],
		sourceUrl: source.url,
		sourceLabel: source.url ? new URL(source.url).hostname.replace(/^www\./, "") : undefined,
	}
}

/** The household a call writes to: the one it named (a member's only), else the default. */
function householdFor(ctx: FakeContext, named: unknown): string {
	if (typeof named === "string") {
		if (!membershipIn(ctx.db, named, callerId(ctx.db)))
			throw fakeDomainError("forbidden", "You are not a member of this household.")
		return named
	}
	const membership = defaultMembership(ctx.db)
	if (!membership) throw fakeDomainError("forbidden", "No household for this account.")
	return String(membership.householdId)
}

const DAILY_LIMIT = {
	outcome: "rate_limited",
	code: "rate_limited",
	message: "You've reached today's import limit. Try again tomorrow.",
}

/** Each named upload must be finished and unused; a job takes it once (importAttachments.ts). */
function consumeUploads(ctx: FakeContext, ids: unknown, householdId: string): string[] {
	const sessions = Array.isArray(ids) ? ids.map(String) : []
	for (const id of sessions) {
		const slot = ctx.db.get(id)
		if (slot?.status !== "finalized" || slot.householdId !== householdId)
			throw fakeDomainError("invalid_request", "That upload is not ready to import.")
	}
	for (const id of sessions) ctx.db.patch(id, { status: "consumed" })
	return sessions
}

type StartArgs = Record<string, string | undefined> & { attachmentSessionIds?: string[] }

function startJob(ctx: FakeContext, args: StartArgs) {
	const url = args.url?.trim()
	const text = args.preExtractedText?.trim()
	const files = args.attachmentSessionIds ?? []
	if (!url && !text && files.length === 0)
		throw fakeDomainError("invalid_request", "url, preExtractedText, or attachments are required")
	const householdId = householdFor(ctx, args.householdId)
	if (url?.includes("/limit")) return DAILY_LIMIT
	if (url) {
		// Duplicates are the household's own: another household's recipe or job never answers.
		const ours = (doc: FakeDoc) => doc.householdId === householdId
		const saved = ctx.db
			.all("recipes")
			.find((recipe) => ours(recipe) && recipe.sourceUrl === url && recipe.deletedAt === undefined)
		if (saved) return { outcome: "exists", recipeId: saved._id, slug: saved.slug }
		const twin = ctx.db
			.all("importJobs")
			.find((job) => ours(job) && job.url === url && ACTIVE.has(String(job.status)))
		// Files make a job of their own, as on the backend: the pages are new evidence.
		if (twin && !text && files.length === 0) return { outcome: "duplicate", jobId: twin._id }
	}
	const uploads = consumeUploads(ctx, files, householdId)
	const now = ctx.now()
	const slow = url?.includes("/slow")
	const fails = url?.includes("/fail")
	const jobId = ctx.db.insert("importJobs", {
		householdId,
		url,
		status: slow ? "pending" : fails ? "failed" : "review",
		platform: url ? "blog" : "unknown",
		intakeContext:
			args.intakeContext ?? (uploads.length ? "attachment" : url ? "url" : "manual_text"),
		preExtractedText: text,
		createdAt: now,
		updatedAt: now,
		...(fails
			? { failureKind: "no_recipe", error: "No recipe found", settledAt: now }
			: slow
				? { workId: "work_fake" }
				: { extractedData: fakeExtraction({ url, text }), readiness: "needs_review" }),
	})
	// A recipe from Buna's own catalog is saved as it is, with no review.
	if (url?.startsWith("https://heybuna.com/catalog/") && !slow && !fails)
		save(ctx, { jobId, householdId, editedData: fakeExtraction({ url }) })
	return { outcome: "created", jobId }
}

function reviewPayload(job: FakeDoc) {
	const extracted = job.extractedData as { title?: string; imageUrl?: string } | undefined
	return {
		jobId: job._id,
		url: job.url ?? null,
		title: extracted?.title ?? null,
		imageUrl: extracted?.imageUrl,
		platform: job.platform ?? "unknown",
		status: job.status,
		failureKind: job.failureKind,
		readiness: job.readiness,
		recipeId: job.recipeId,
		createdAt: job.createdAt,
		settledAt: job.settledAt,
		intakeContext: job.intakeContext,
		extractedData: job.extractedData,
		confidence: (job.extractedData as { confidence?: unknown } | undefined)?.confidence,
		gaps: job.gaps,
		error: job.error,
	}
}

/** The job, if it belongs to the household the call named (else the default), as the backend checks. */
function jobOf(ctx: FakeContext, jobId: unknown, householdId?: unknown) {
	const job = ctx.db.get(String(jobId))
	const household = householdFor(ctx, householdId)
	if (!job || job.householdId !== household)
		throw fakeDomainError("not_found", "Import job not found")
	return job
}

type JobArgs = { jobId: string; householdId?: string }

function save(
	ctx: FakeContext,
	args: { jobId: string; householdId?: string; editedData: Record<string, unknown> },
) {
	const job = jobOf(ctx, args.jobId, args.householdId)
	const householdId = householdFor(ctx, args.householdId)
	if (job.status === "saved" && job.recipeId) return { outcome: "saved", recipeId: job.recipeId }
	if (job.status !== "review")
		throw fakeDomainError("invalid_request", "Import job is not ready to save")
	const data = args.editedData
	const title = String(data.title ?? "").trim()
	if (!title) throw fakeDomainError("invalid_request", "A recipe needs a title")
	// The real editedData validator wants at least one ingredient and one step.
	const lines = (value: unknown) => (Array.isArray(value) ? value.length : 0)
	if (lines(data.ingredients) === 0 || lines(data.steps) === 0)
		throw fakeDomainError("invalid_request", "A recipe needs an ingredient and a step")
	const slug = title
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")
	const recipeId = ctx.db.insert("recipes", {
		householdId,
		title,
		slug,
		imageUrl: data.imageUrl,
		times: data.times,
		cuisine: data.cuisine,
		tags: Array.isArray(data.tags) ? data.tags : [],
		servings: data.servings,
		ingredients: data.ingredients,
		steps: data.steps,
		sourceUrl: data.sourceUrl ?? job.url,
		timesMade: 0,
	})
	ctx.db.patch(job._id, { status: "saved", recipeId, settledAt: ctx.now(), updatedAt: ctx.now() })
	return { outcome: "saved", recipeId, slug }
}

export const libraryImportHandlers: FakeHandlers = {
	"importJobs:getVisibleJobs": (ctx: FakeContext, args: { householdId?: string }) => {
		const since = ctx.now() - WEEK_MS
		const household = householdFor(ctx, args.householdId)
		return ctx.db
			.all("importJobs")
			.filter((job) => job.householdId === household && job.dismissedAt === undefined)
			.filter(
				(job) =>
					ACTIVE.has(String(job.status)) ||
					(SETTLED.has(String(job.status)) &&
						Number(job.settledAt ?? job.createdAt) >= since &&
						!savedSince(ctx, job)),
			)
			.sort((a, b) => Number(b.createdAt) - Number(a.createdAt))
	},
	"importJobs:getJob": (ctx: FakeContext, args: JobArgs) =>
		reviewPayload(jobOf(ctx, args.jobId, args.householdId)),
	"importJobs:createJob": startJob,
	"importJobs:cancelJob": (ctx: FakeContext, args: JobArgs) => {
		const job = jobOf(ctx, args.jobId, args.householdId)
		if (!ACTIVE.has(String(job.status)))
			return { outcome: "already_terminal", jobId: job._id, status: job.status }
		ctx.db.patch(job._id, { status: "cancelled", settledAt: ctx.now(), updatedAt: ctx.now() })
		return { outcome: "cancelled", jobId: job._id }
	},
	"importJobs:removeJob": (ctx: FakeContext, args: JobArgs) => {
		const job = jobOf(ctx, args.jobId, args.householdId)
		if (ACTIVE.has(String(job.status)) || job.status === "review")
			throw fakeDomainError("invalid_request", "Stop this import before removing it")
		ctx.db.patch(job._id, { dismissedAt: ctx.now(), updatedAt: ctx.now() })
		return { outcome: "removed", jobId: job._id }
	},
	"importJobs:retryJob": (ctx: FakeContext, args: JobArgs) => {
		const job = jobOf(ctx, args.jobId, args.householdId)
		if (job.status !== "failed")
			throw fakeDomainError("invalid_request", "Only failed import jobs can be retried")
		ctx.db.patch(job._id, {
			status: "pending",
			error: undefined,
			failureKind: undefined,
			settledAt: undefined,
			updatedAt: ctx.now(),
		})
		return { outcome: "retried", jobId: job._id }
	},
	"importJobs:saveImportedRecipe": save,
}
