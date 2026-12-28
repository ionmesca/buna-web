// Import rows and collection names, as native words them (ImportsStore.swift, ImportsPageView.swift).
import { describe, expect, test } from "vitest"
import { latestImports } from "./latest-imports"
import { collectionNameProblem, importRow, importsSummary, shortLabel } from "./rules"
import type { ImportJob } from "./types"

const NOW = 1_800_000_000_000
const job = (fields: Partial<ImportJob>): ImportJob => ({ id: "j1", status: "pending", ...fields })

describe("an import row", () => {
	test("a link being pulled is working, named by its page, and can be stopped", () => {
		const row = importRow(job({ url: "https://www.example.com/recipes/ragu", createdAt: NOW }), NOW)
		expect(row).toMatchObject({
			kind: "pulling",
			group: "working",
			title: "example.com/recipes/ragu",
			line: "Importing the recipe",
			canStop: true,
			canRetry: false,
		})
		expect(row.pill).toBeUndefined()
	})

	test("a social link says what it is, not its opaque address", () => {
		const reel = importRow(
			job({ url: "https://www.instagram.com/reel/DRu3U4qkjMf/", platform: "instagram" }),
			NOW,
		)
		expect(reel.title).toBe("Instagram reel")
		expect(reel.line).toBe("Importing the recipe")
		const video = importRow(
			job({ url: "https://www.youtube.com/watch?v=abc", platform: "youtube", title: "Dal" }),
			NOW,
		)
		expect(video.line).toBe("Importing from YouTube")
	})

	test("queued work waits for a slot after five seconds, and a second attempt is retrying", () => {
		expect(importRow(job({ queued: true, createdAt: NOW - 6_000 }), NOW).kind).toBe("waiting")
		expect(importRow(job({ queued: true, createdAt: NOW - 1_000 }), NOW).kind).toBe("pulling")
		expect(importRow(job({ status: "extracting", retryAttempt: 2 }), NOW)).toMatchObject({
			kind: "retrying",
			line: "Something broke on our side. Retrying soon",
		})
	})

	test("an extraction ready for review needs the person, with the blue pill", () => {
		expect(importRow(job({ status: "review", title: "Lentil curry" }), NOW)).toMatchObject({
			kind: "ready",
			group: "needs_you",
			pill: "strong",
			title: "Lentil curry",
			line: "Ready to review",
		})
		expect(importRow(job({ status: "review", rescued: true }), NOW).line).toBe(
			"Found the same recipe on the creator's site",
		)
	})

	test("failures say what happened, and only plain failures offer Retry", () => {
		const hidden = importRow(
			job({ status: "failed", failureKind: "login_blocked", platform: "instagram" }),
			NOW,
		)
		expect(hidden).toMatchObject({
			kind: "needs_caption",
			pill: "urgent",
			canRetry: false,
			canAttach: true,
		})
		expect(hidden.line).toBe("Instagram hid the caption")
		expect(
			importRow(job({ status: "failed", failureKind: "client_extraction_required" }), NOW).line,
		).toBe("The caption didn't come through. Paste it to finish")
		expect(importRow(job({ status: "failed", failureKind: "needs_source_input" }), NOW).kind).toBe(
			"needs_text",
		)
		const unreachable = importRow(job({ status: "failed", failureKind: "unreachable" }), NOW)
		expect(unreachable).toMatchObject({
			kind: "failed",
			pill: "soft",
			line: "Couldn't reach that page",
			canRetry: true,
		})
		expect(importRow(job({ status: "failed", intake: "text" }), NOW)).toMatchObject({
			title: "Recipe you told Buna",
			line: "No recipe found on that page",
		})
		expect(
			importRow(job({ status: "failed", failureKind: "our_side", intake: "attachment" }), NOW).line,
		).toBe("Something broke on our side. Your file is fine")
	})

	test("a failure the backend explained says the backend's reason, not a guess", () => {
		const told = importRow(
			job({
				status: "failed",
				failureKind: "needs_source_input",
				url: "https://www.tiktok.com/@cook/video/1",
				error:
					"CLIENT_EXTRACTION_REQUIRED: Buna read this video's caption, but the recipe is not in it, and Buna could not hear the video. Paste the recipe or the transcript, or ask Buna to find a similar recipe.",
			}),
			NOW,
		)
		expect(told.line).toBe(
			"Buna read this video's caption, but the recipe is not in it, and Buna could not hear the video",
		)
		expect(told.story).toBe(
			"Buna read this video's caption, but the recipe is not in it, and Buna could not hear the video. Paste the recipe or the transcript, or ask Buna to find a similar recipe.",
		)
		expect(told.canFindSimilar).toBe(true)
		// A failure on our side may carry a raw error, so it keeps the calm line.
		const ours = importRow(
			job({ status: "failed", failureKind: "our_side", error: "TypeError: fetch failed" }),
			NOW,
		)
		expect(ours.line).toBe("Something broke on our side. Your link is fine")
		expect(ours.canFindSimilar).toBe(false)
	})

	test("stopped and saved rows are done", () => {
		expect(importRow(job({ status: "cancelled" }), NOW)).toMatchObject({
			group: "done",
			line: "You stopped this import",
			canStop: false,
		})
		expect(importRow(job({ status: "saved" }), NOW).group).toBe("done")
	})
})

test("the imports card names what the person owes first, then work in flight, then reviews", () => {
	const rows = (jobs: Partial<ImportJob>[]) => jobs.map((fields) => importRow(job(fields), NOW))
	const owed = { status: "failed", failureKind: "login_blocked", platform: "instagram" } as const
	expect(importsSummary(rows([owed, { status: "failed" }, { status: "review" }]))).toEqual({
		line: "1 needs you",
		needsYou: 1,
	})
	expect(importsSummary(rows([{ status: "failed" }, { status: "pending" }]))).toEqual({
		line: "1 importing",
		needsYou: 0,
	})
	expect(importsSummary(rows([{ status: "review" }, { status: "review" }])).line).toBe(
		"2 to review",
	)
	expect(importsSummary(rows([{ status: "failed" }])).line).toBe("All caught up")
	expect(importsSummary([]).line).toBe("All caught up")
})

test("a short label keeps the host and at most 24 path characters", () => {
	expect(shortLabel("https://www.example.com/")).toBe("example.com")
	expect(shortLabel("https://example.com/recipes/a-very-long-recipe-name-here")).toBe(
		"example.com/recipes/a-very-long-rec…",
	)
})

describe("a collection name", () => {
	const shelves = [
		{ id: "c1", name: "Want to Try" },
		{ id: "c2", name: "Weeknight favourites" },
	]
	test("must say something, fit in 60 characters and be new to the household", () => {
		expect(collectionNameProblem("  ", shelves)).toBe("Give it a name")
		expect(collectionNameProblem("x".repeat(61), shelves)).toBe("Keep it under 61 characters")
		expect(collectionNameProblem(" weeknight FAVOURITES ", shelves)).toBe(
			"You already have Weeknight favourites",
		)
		expect(collectionNameProblem("Soups", shelves)).toBeNull()
	})
	test("may keep its own name on rename", () => {
		expect(collectionNameProblem("Weeknight favourites", shelves, "c2")).toBeNull()
	})
})

test("a link tried again shows only its latest attempt", () => {
	const jobs = [
		job({ id: "old", status: "failed", url: "https://www.tiktok.com/@cook/video/1", createdAt: 1 }),
		job({
			id: "new",
			status: "saved",
			url: "https://tiktok.com/@cook/video/1/?lang=en",
			createdAt: 3,
		}),
		job({ id: "other", status: "failed", url: "https://example.com/soup", createdAt: 2 }),
		job({ id: "text", status: "failed", intake: "text", createdAt: 0 }),
	]
	expect(latestImports(jobs).map((kept) => kept.id)).toEqual(["new", "other", "text"])
})
