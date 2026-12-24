// One import in every state the Imports list can show (src/domains/library/rules.ts `kindOf`), newest
// first as listed. Stopped and saved imports are not here because the backend's list leaves them out.
import type { FakeDb } from "../../../src/backend/fake"
import { dishPhoto } from "./photos"

const MINUTE = 60_000
const HOUR = 60 * MINUTE

const site = (path: string) => ({
	url: `https://www.example.com/${path}`,
	platform: "blog",
	intakeContext: "url",
})
const reel = (id: string) => ({
	url: `https://www.instagram.com/reel/${id}/`,
	platform: "instagram",
	intakeContext: "url",
})
const read = (title: string, more: Record<string, unknown> = {}) => ({
	status: "review",
	readiness: "needs_review",
	extractedData: {
		title,
		servings: 4,
		ingredients: ["2 aubergines", "3 tbsp olive oil", "1 tin chopped tomatoes", "1 tsp cumin"],
		steps: [
			{ text: "Char the aubergines over a flame until they collapse." },
			{ text: "Simmer the tomatoes with the cumin for 15 minutes.", timerMinutes: 15 },
			{ text: "Stir in the aubergine and season." },
		],
		sourceLabel: "example.com",
		confidence: { ingredients: [3] },
		...more,
	},
})
const failed = (failureKind: string) => ({ status: "failed", failureKind })

const SETTLED = new Set(["failed", "saved", "cancelled"])

/** A normal day's imports: one of each kind of news, so the Library still opens on recipes. */
const USUAL = new Set([0, 3, 5, 7, 9])

/** How long ago each began, and what the backend says about it. */
const JOBS: ReadonlyArray<readonly [number, Record<string, unknown>]> = [
	[MINUTE / 2, { ...site("recipes/slow-roast-tomatoes"), status: "extracting" }],
	[MINUTE, { ...reel("CrispyGnocchi1"), status: "extracting" }],
	[2 * MINUTE, { ...site("recipes/plum-crumble"), status: "pending", workId: "work_demo" }],
	[
		4 * MINUTE,
		{ ...site("recipes/saffron-rice"), status: "extracting", retryState: { attempt: 2 } },
	],
	[
		9 * MINUTE,
		{ ...site("recipes/smoky-aubergine-stew"), ...read("Smoky aubergine and tomato stew") },
	],
	[
		25 * MINUTE,
		{
			...reel("LemonOrzo22"),
			...read("One-pan lemon orzo with charred courgettes, feta and far too many herbs", {
				imageUrl: dishPhoto("greek-salad"),
			}),
			webRescue: { status: "matched", foundUrl: "https://www.example.com/lemon-orzo" },
		},
	],
	[
		40 * MINUTE,
		{ intakeContext: "manual_text", platform: "unknown", ...read("Gran's soda bread") },
	],
	[2 * HOUR, { ...reel("AbCdEf123"), ...failed("login_blocked") }],
	[
		3 * HOUR,
		{
			url: "https://www.tiktok.com/@noodle.example/video/7300000000000000001",
			platform: "tiktok",
			intakeContext: "url",
			...failed("needs_source_input"),
		},
	],
	[5 * HOUR, { ...site("blog/our-holiday"), ...failed("no_recipe") }],
	[8 * HOUR, { ...site("recipes/gone"), ...failed("unreachable") }],
	[26 * HOUR, { ...site("recipes/rye-loaf"), ...failed("our_side") }],
	[
		30 * HOUR,
		{
			intakeContext: "attachment",
			platform: "unknown",
			...failed("unreadable_attachment"),
		},
	],
	[
		20 * HOUR,
		{ ...site("recipes/brown-butter-gnocchi"), ...read("Brown butter gnocchi"), status: "saved" },
	],
	[50 * HOUR, { ...reel("StoppedReel9"), status: "cancelled" }],
]

/** `every`: all of them (`?demo=imports`). Otherwise the usual few. */
export function seedDemoImports(db: FakeDb, householdId: string, now: number, every: boolean) {
	for (const [index, [ago, job]] of JOBS.entries()) {
		if (!every && !USUAL.has(index)) continue
		const at = now - ago
		const settled = SETTLED.has(String(job.status)) ? { settledAt: at } : {}
		// A saved import points at a recipe the Library has, so tapping its row opens it.
		const saved =
			job.status === "saved"
				? { recipeId: db.all("recipes").find((recipe) => recipe.householdId === householdId)?._id }
				: {}
		db.insert("importJobs", {
			householdId,
			createdAt: at,
			updatedAt: at,
			...settled,
			...saved,
			...job,
		})
	}
}
