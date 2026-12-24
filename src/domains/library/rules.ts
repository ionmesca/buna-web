// The Library's pure rules (no React, no backend). Native sources: ImportsStore.swift (rows),
// ImportsPageView.swift (copy), CookbookView.swift (card line, search, filters), CookbookViewModel.swift (shelves).
import type { Collection, ImportJob } from "./types"

// ── Import rows ─────────────────────────────────────────────────────────────────────────────

export type ImportRowKind =
	| "pulling"
	| "ready"
	| "needs_caption"
	| "needs_text"
	| "retrying"
	| "waiting"
	| "failed"
	| "stopped"
	| "saved"

export type ImportGroup = "needs_you" | "working" | "done"
/** The Review pill: yellow when blocked on the person, blue when ready, soft when optional. */
export type ImportPill = "urgent" | "strong" | "soft"

export interface ImportRow {
	id: string
	kind: ImportRowKind
	group: ImportGroup
	pill?: ImportPill
	title: string
	/** The one-line state under the title. */
	line: string
	/** The fuller story the row's menu tells. */
	story: string
	/** The Stop / Try again / Remove verbs this row offers (Remove: settled rows only). */
	canStop: boolean
	canRetry: boolean
	canRemove: boolean
	/** Buna read everything it could and found no recipe: offer to ask it for a similar one. */
	canFindSimilar: boolean
}

/** A pending job unclaimed this long is queued behind others (importJobs.ts WAITING_HINT_DELAY_MS). */
export const WAITING_AFTER_MS = 5_000

const PLATFORM_NAME: Record<string, string> = {
	instagram: "Instagram",
	tiktok: "TikTok",
	youtube: "YouTube",
}

/** What an opaque social link is ("Instagram reel"), so a title never reads like a machine's URL. */
function platformTitle(url: string, platform?: string): string | undefined {
	let host = ""
	let path = ""
	try {
		const parsed = new URL(url)
		host = parsed.hostname.toLowerCase()
		path = parsed.pathname.toLowerCase()
	} catch {
		return undefined
	}
	const known = platform ?? ["instagram", "tiktok", "youtube"].find((name) => host.includes(name))
	if (known === "instagram") return path.includes("/reel") ? "Instagram reel" : "Instagram post"
	if (known === "tiktok") return "TikTok video"
	if (known === "youtube") return path.includes("/shorts/") ? "YouTube short" : "YouTube video"
	return undefined
}

/** "example.com/recipes/ragu", shortened: the host without www, then up to 24 path characters. */
export function shortLabel(url: string): string {
	try {
		const parsed = new URL(url)
		const host = parsed.hostname.replace(/^www\./, "")
		const path = parsed.pathname
		if (path.length <= 1) return host
		return host + (path.length > 24 ? `${path.slice(0, 24)}…` : path)
	} catch {
		return url
	}
}

function rowTitle(job: ImportJob): { title: string; namesPlatform: boolean } {
	if (job.title) return { title: job.title, namesPlatform: false }
	const fromPlatform = job.url ? platformTitle(job.url, job.platform) : undefined
	if (fromPlatform) return { title: fromPlatform, namesPlatform: true }
	if (job.url) return { title: shortLabel(job.url), namesPlatform: false }
	if (job.intake === "attachment") return { title: "Photographed recipe", namesPlatform: false }
	if (job.intake === "text") return { title: "Recipe you told Buna", namesPlatform: false }
	return { title: "Imported recipe", namesPlatform: false }
}

const LINES: Record<ImportRowKind, string> = {
	pulling: "Pulling the recipe",
	ready: "Ready to review",
	needs_caption: "Instagram hid the caption",
	needs_text: "The caption was empty and we can't hear the video yet",
	retrying: "Something broke on our side. Retrying soon",
	waiting: "Waiting for a slot",
	failed: "No recipe found on that page",
	stopped: "You stopped this import",
	saved: "Saved to Library",
}

const STORIES: Record<ImportRowKind, string> = {
	pulling:
		"Buna is pulling the recipe now. You can leave: it keeps working and this row updates on its own.",
	ready: "The recipe is ready. Review it and it lands in your Library.",
	needs_caption:
		"The post hid the caption from us. Open the post, copy the caption, and import it again with the caption pasted in. The recipe is usually all there.",
	needs_text:
		"The caption was empty and we can't hear the video yet. Paste the recipe text from anywhere and Buna takes it from there.",
	retrying:
		"Something broke on our side. Your link is fine. Buna retries on its own; there's nothing you need to do.",
	waiting: "A few imports are ahead of this one. It starts on its own the moment a slot frees up.",
	failed:
		"That page never gave us a recipe. Trying again sometimes works, or open the link and look yourself.",
	stopped: "You stopped this import. It made no changes.",
	saved: "Saved to your Library.",
}

function kindOf(job: ImportJob, now: number): { kind: ImportRowKind; detail?: string } {
	switch (job.status) {
		case "pending":
		case "extracting": {
			if (job.queued && job.createdAt !== undefined && now - job.createdAt > WAITING_AFTER_MS)
				return { kind: "waiting" }
			if ((job.retryAttempt ?? 0) > 1) return { kind: "retrying" }
			const name = job.platform ? PLATFORM_NAME[job.platform] : undefined
			return { kind: "pulling", detail: name ? `Pulling the recipe from ${name}` : undefined }
		}
		case "review":
			return job.rescued
				? { kind: "ready", detail: "Found the same recipe on the creator's site" }
				: { kind: "ready" }
		case "failed":
			return failedKind(job)
		case "cancelled":
			return { kind: "stopped" }
		case "saved":
			return { kind: "saved" }
	}
}

function failedKind(job: ImportJob): { kind: ImportRowKind; detail?: string } {
	switch (job.failureKind) {
		case "login_blocked":
		case "client_extraction_required":
			return job.platform === "instagram"
				? { kind: "needs_caption" }
				: { kind: "needs_caption", detail: "The caption didn't come through. Paste it to finish" }
		case "needs_source_input":
			return { kind: "needs_text" }
		case "unreachable":
			return { kind: "failed", detail: "We couldn't reach that page" }
		case "our_side":
			return {
				kind: "failed",
				detail:
					job.intake === "attachment"
						? "Something broke on our side. Your file is fine"
						: "Something broke on our side. Your link is fine",
			}
		case "unreadable_attachment":
			return { kind: "failed", detail: "Buna couldn't read that photo" }
		default:
			return { kind: "failed" }
	}
}

const GROUP: Record<ImportRowKind, ImportGroup> = {
	needs_caption: "needs_you",
	needs_text: "needs_you",
	ready: "needs_you",
	failed: "needs_you",
	pulling: "working",
	retrying: "working",
	waiting: "working",
	stopped: "done",
	saved: "done",
}

const PILL: Partial<Record<ImportRowKind, ImportPill>> = {
	needs_caption: "urgent",
	needs_text: "urgent",
	ready: "strong",
	failed: "soft",
	stopped: "soft",
}

/** Failures whose `error` the backend writes for the cook: what Buna read, what it could not, and
 *  what to do next. Other kinds (our side, unreachable) may carry a raw error, so they keep our copy. */
const TOLD_BY_BACKEND = new Set<ImportJob["failureKind"]>([
	"needs_source_input",
	"client_extraction_required",
	"login_blocked",
	"no_recipe",
	"unreadable_attachment",
])

/** The backend's reason for a failed import, without its machine code ("CLIENT_EXTRACTION_REQUIRED:"). */
function backendReason(job: ImportJob): string | undefined {
	if (job.status !== "failed" || !job.error || !TOLD_BY_BACKEND.has(job.failureKind))
		return undefined
	const reason = job.error.replace(/^[A-Z][A-Z_]+:\s*/, "").trim()
	return reason.length > 0 ? reason : undefined
}

/** A reason's first sentence, as a row line (no terminal period). */
function firstSentence(reason: string): string {
	const end = reason.search(/[.!?](\s|$)/)
	return end === -1 ? reason : reason.slice(0, end)
}

/** One import as its row shows it (native ImportsStore.item + ImportsItem). */
export function importRow(job: ImportJob, now: number): ImportRow {
	const { kind, detail } = kindOf(job, now)
	const { title, namesPlatform } = rowTitle(job)
	const reason = backendReason(job)
	const ownLine = kind === "pulling" && namesPlatform ? LINES.pulling : (detail ?? LINES[kind])
	const line = reason ? firstSentence(reason) : ownLine
	const story =
		reason ??
		(kind === "failed" && detail ? `${detail}. Trying again sometimes works.` : STORIES[kind])
	return {
		id: job.id,
		kind,
		group: GROUP[kind],
		pill: PILL[kind],
		title,
		line,
		story,
		canStop: GROUP[kind] === "working" || kind === "ready",
		canRetry: kind === "failed" || kind === "stopped",
		canRemove: job.status === "failed" || job.status === "cancelled" || job.status === "saved",
		canFindSimilar:
			job.status === "failed" &&
			job.url !== undefined &&
			(job.failureKind === "needs_source_input" || job.failureKind === "no_recipe"),
	}
}

/** A link's identity across attempts: host without www, path without a trailing slash, no query. */
function linkKey(url: string): string {
	try {
		const parsed = new URL(url)
		const host = parsed.hostname.toLowerCase().replace(/^www\./, "")
		return host + parsed.pathname.replace(/\/+$/, "")
	} catch {
		return url
	}
}

/** Only the latest attempt at each link: a link tried again replaces its older rows, so a failure
 *  that a later import fixed (or repeated) does not keep asking for the person. Newest first. */
export function latestImports(jobs: ImportJob[]): ImportJob[] {
	const newest = [...jobs].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
	const seen = new Set<string>()
	return newest.filter((job) => {
		if (!job.url) return true
		const key = linkKey(job.url)
		if (seen.has(key)) return false
		seen.add(key)
		return true
	})
}

/** The Imports card's line and badge (native importsSubtitle): what the person owes (a caption or
 *  the recipe's text), then work in flight, then reviews. A failed row is not owed; it rests. */
export function importsSummary(rows: ImportRow[]): { line: string; needsYou: number } {
	const count = (kinds: ImportRowKind[]) => rows.filter((row) => kinds.includes(row.kind)).length
	const needsYou = count(["needs_caption", "needs_text"])
	const working = count(["pulling", "retrying", "waiting"])
	const ready = count(["ready"])
	if (needsYou > 0)
		return { line: needsYou === 1 ? "1 needs you" : `${needsYou} need you`, needsYou }
	if (working > 0) return { line: working === 1 ? "1 importing" : `${working} importing`, needsYou }
	if (ready > 0) return { line: ready === 1 ? "1 to review" : `${ready} to review`, needsYou }
	return { line: "All caught up", needsYou }
}

// ── Collections ─────────────────────────────────────────────────────────────────────────────

export const MAX_COLLECTION_NAME = 60

/** Why a collection name won't do, or null (collections/core.ts validateCollectionName). */
export function collectionNameProblem(
	name: string,
	collections: Pick<Collection, "id" | "name">[],
	excludingId?: string,
): string | null {
	const trimmed = name.trim()
	if (!trimmed) return "Give it a name"
	if (trimmed.length > MAX_COLLECTION_NAME)
		return `Keep it under ${MAX_COLLECTION_NAME + 1} characters`
	const folded = trimmed.toLocaleLowerCase()
	const taken = collections.find(
		(c) => c.id !== excludingId && c.name.trim().toLocaleLowerCase() === folded,
	)
	return taken ? `You already have ${taken.name}` : null
}

export const recipeCountLine = (count: number) => (count === 1 ? "1 recipe" : `${count} recipes`)
