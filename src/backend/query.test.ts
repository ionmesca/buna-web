import { describe, expect, test } from "vitest"
import { api } from "./api.gen"
import { createFakeBackend, createFakeClock, type FakeContext, type FakeHandlers } from "./fake"
import { observePages, type PagedSpec } from "./pages"
import {
	type Observed,
	observeConnection,
	observeQuery,
	prewarmQuery,
	querySpec,
	timedHold,
} from "./query"

// Key cursors, like Convex: a page starts after the last id of the page before it. Ordered by
// sortKey, so a test can insert at the front.
function listRecipes({ db }: FakeContext, args: { limit: number; cursor?: string }) {
	const all = db.all("recipes").sort((a, b) => Number(a.sortKey) - Number(b.sortKey))
	const start = args.cursor ? all.findIndex((r) => r._id === args.cursor) + 1 : 0
	const page = all.slice(start, start + args.limit)
	const more = start + args.limit < all.length
	return { recipes: page, hasMore: more, cursor: more ? (page.at(-1)?._id ?? null) : null }
}

// One household doc and a recipe table, served by test handlers through the fake client.
const handlers: FakeHandlers = {
	"households:getHousehold": ({ db }) => db.all("households")[0] ?? null,
	"households:upsertHousehold": ({ db }, args: { name: string }) => {
		const household = db.all("households")[0]
		if (household) db.patch(household._id, { name: args.name })
		return { success: true }
	},
	"recipes:list": listRecipes,
	"recipes:create": ({ db }, args: { title: string; sortKey: number }) => ({
		id: db.insert("recipes", { ...args }),
	}),
	"recipes:remove": ({ db }, args: { id: string }) => {
		db.delete(args.id)
		return { id: args.id }
	},
}

function setup(recipes = 0) {
	const clock = createFakeClock()
	const fake = createFakeBackend({
		handlers,
		seed: (db) => {
			db.insert("households", { name: "Ana's Kitchen" })
			for (let i = 1; i <= recipes; i++) db.insert("recipes", { title: `Recipe ${i}`, sortKey: i })
		},
	})
	const connection = observeConnection(fake.client, { clock })
	return { fake, clock, connection }
}

const household = querySpec(api.households.getHousehold, {}, (raw) => {
	const doc = raw as { name?: unknown } | null
	if (!doc || typeof doc.name !== "string") throw new Error("not a household")
	return { name: doc.name }
})

describe("observeQuery", () => {
	test("is loading first, then ready with the parsed data", async () => {
		const { fake, connection } = setup()
		const query = track(observeQuery(fake.client, household, { connection }))
		expect(query.get()).toEqual({ status: "loading" })
		await fake.settle()
		expect(query.get()).toEqual({
			status: "ready",
			data: { name: "Ana's Kitchen" },
			reconnecting: false,
		})
	})

	test("stays live: a write elsewhere updates the data", async () => {
		const { fake, connection } = setup()
		const query = track(observeQuery(fake.client, household, { connection }))
		await fake.settle()
		await fake.client.mutation(api.households.upsertHousehold, { name: "Ana and Chris" })
		await fake.settle()
		expect(query.get()).toMatchObject({ status: "ready", data: { name: "Ana and Chris" } })
	})

	test("a connection drop keeps the data and says reconnecting only after the grace window", async () => {
		const { fake, clock, connection } = setup()
		const query = track(observeQuery(fake.client, household, { connection }))
		await fake.settle()
		fake.setConnection("disconnected")
		expect(query.get()).toMatchObject({ status: "ready", reconnecting: false })
		clock.advance(1199)
		expect(query.get()).toMatchObject({ status: "ready", reconnecting: false })
		clock.advance(1)
		expect(query.get()).toMatchObject({
			status: "ready",
			data: { name: "Ana's Kitchen" },
			reconnecting: true,
		})
		fake.setConnection("connected")
		expect(query.get()).toMatchObject({ status: "ready", reconnecting: false })
	})

	test("a short blip never shows reconnecting", async () => {
		const { fake, clock, connection } = setup()
		const query = track(observeQuery(fake.client, household, { connection }))
		await fake.settle()
		fake.setConnection("disconnected")
		clock.advance(500)
		fake.setConnection("connected")
		clock.advance(2000)
		expect(query.get()).toMatchObject({ status: "ready", reconnecting: false })
	})

	test("a failing query is an error with calm copy, and retry recovers", async () => {
		const { fake, connection } = setup()
		fake.failQuery("households:getHousehold", new Error("[Request ID: x] Server Error"))
		const query = track(observeQuery(fake.client, household, { connection }))
		await fake.settle()
		const failed = query.get()
		expect(failed).toMatchObject({
			status: "error",
			error: {
				code: "server_error",
				message: "Something failed on our side, so try again in a minute.",
			},
		})
		fake.failQuery("households:getHousehold", undefined)
		if (failed.status === "error") failed.retry()
		await fake.settle()
		expect(query.get()).toMatchObject({ status: "ready", data: { name: "Ana's Kitchen" } })
	})

	test("retry recovers every screen showing the same failed query", async () => {
		const { fake, connection } = setup()
		fake.failQuery("households:getHousehold", new Error("[Request ID: x] Server Error"))
		const header = track(observeQuery(fake.client, household, { connection }))
		const settings = track(observeQuery(fake.client, household, { connection }))
		await fake.settle()
		expect(settings.get().status).toBe("error")
		fake.failQuery("households:getHousehold", undefined)
		const failed = header.get()
		if (failed.status === "error") failed.retry()
		await fake.settle()
		expect(header.get()).toMatchObject({ status: "ready" })
		expect(settings.get()).toMatchObject({ status: "ready" })
	})

	test("retry also recovers a query a route prewarmed (no hidden subscription keeps the error)", async () => {
		const { fake, clock, connection } = setup()
		fake.failQuery("households:getHousehold", new Error("[Request ID: x] Server Error"))
		prewarmQuery(fake.client, household, { clock })
		const screen = track(observeQuery(fake.client, household, { connection }))
		await fake.settle()
		fake.failQuery("households:getHousehold", undefined)
		const failed = screen.get()
		expect(failed.status).toBe("error")
		if (failed.status === "error") failed.retry()
		await fake.settle()
		expect(screen.get()).toMatchObject({ status: "ready", data: { name: "Ana's Kitchen" } })
	})

	test("an unexpected shape is an error, not a crash", async () => {
		const { fake, connection } = setup()
		const strict = querySpec(api.households.getHousehold, {}, () => {
			throw new Error("missing field")
		})
		const query = track(observeQuery(fake.client, strict, { connection }))
		await fake.settle()
		expect(query.get()).toMatchObject({ status: "error", error: { code: "unexpected_shape" } })
	})

	test("a skipped query stays loading and never asks the backend", async () => {
		const { fake, connection } = setup()
		const query = track(observeQuery(fake.client, "skip", { connection }))
		await fake.settle()
		expect(query.get()).toEqual({ status: "loading" })
	})
})

interface Recipe {
	id: string
	title: string
}

const recipePages: PagedSpec<Recipe> = {
	ref: api.recipes.list,
	args: (cursor: string | null) => ({ limit: 2, ...(cursor ? { cursor } : {}) }),
	page: (raw: unknown) => {
		const r = raw as { recipes: Array<{ _id: string; title: string }>; cursor: string | null }
		return { items: r.recipes.map((x) => ({ id: x._id, title: x.title })), cursor: r.cursor }
	},
	id: (recipe) => recipe.id,
}

describe("observePages", () => {
	test("loads the first page, then more pages on demand, keeping the earlier ones", async () => {
		const { fake, connection } = setup(5)
		const pages = track(observePages(fake.client, recipePages, { connection }))
		await fake.settle()
		expect(pages.get()).toMatchObject({ status: "ready", hasMore: true, loadingMore: false })
		expect(titles(pages.get())).toEqual(["Recipe 1", "Recipe 2"])

		pages.loadMore()
		expect(pages.get()).toMatchObject({ status: "ready", loadingMore: true })
		expect(titles(pages.get())).toEqual(["Recipe 1", "Recipe 2"])
		await fake.settle()
		pages.loadMore()
		await fake.settle()
		expect(titles(pages.get())).toEqual([
			"Recipe 1",
			"Recipe 2",
			"Recipe 3",
			"Recipe 4",
			"Recipe 5",
		])
		expect(pages.get()).toMatchObject({ hasMore: false, loadingMore: false })
	})

	test("a recipe that shifts into the next page is shown once", async () => {
		const { fake, connection } = setup(4)
		const pages = track(observePages(fake.client, recipePages, { connection }))
		await fake.settle()
		pages.loadMore()
		await fake.settle()
		// Removing Recipe 1 pulls Recipe 3 into page one; page two still starts after Recipe 2.
		const [first] = fake.db.all("recipes")
		await fake.client.mutation(api.recipes.remove, { id: first?._id as never })
		await fake.settle()
		expect(titles(pages.get())).toEqual(["Recipe 2", "Recipe 3", "Recipe 4"])
	})
})

test("a recipe added at the top after every page loaded leaves nothing out of reach", async () => {
	const { fake, connection } = setup(4)
	const pages = track(observePages(fake.client, recipePages, { connection }))
	await fake.settle()
	pages.loadMore()
	await fake.settle()
	expect(pages.get()).toMatchObject({ hasMore: false })
	await fake.client.mutation(api.recipes.create, { title: "Recipe 0", sortKey: 0 } as never)
	await fake.settle()
	// Page one now ends at Recipe 1, so page two restarts after it: Recipe 2 is not skipped.
	expect(titles(pages.get())).toEqual(["Recipe 0", "Recipe 1", "Recipe 2", "Recipe 3"])
	expect(pages.get()).toMatchObject({ hasMore: true })
	pages.loadMore()
	await fake.settle()
	expect(titles(pages.get())).toEqual(["Recipe 0", "Recipe 1", "Recipe 2", "Recipe 3", "Recipe 4"])
})

test("while later pages reload after a live insert, no row already shown disappears", async () => {
	const { fake, connection } = setup(6)
	const pages = track(observePages(fake.client, recipePages, { connection }))
	await fake.settle()
	pages.loadMore()
	await fake.settle()
	pages.loadMore()
	await fake.settle()
	const shown = ["Recipe 1", "Recipe 2", "Recipe 3", "Recipe 4", "Recipe 5", "Recipe 6"]
	expect(titles(pages.get())).toEqual(shown)
	const seen: string[][] = []
	pages.subscribe(() => seen.push(titles(pages.get())))
	await fake.client.mutation(api.recipes.create, { title: "Recipe 0", sortKey: 0 } as never)
	await fake.settle()
	const settled = ["Recipe 0", ...shown.slice(0, 5)]
	expect(titles(pages.get())).toEqual(settled)
	expect(pages.get()).toMatchObject({ hasMore: true })
	for (const step of seen.slice(0, -1)) expect(step.slice(0, 7)).toEqual(["Recipe 0", ...shown])
})

test("a reloading page that fails keeps the rows on screen, and Retry settles the list", async () => {
	let broken: string | undefined
	const fake = createFakeBackend({
		handlers: {
			...handlers,
			"recipes:list": (ctx, args: { limit: number; cursor?: string }) => {
				if (args.cursor && args.cursor === broken) throw new Error("[Request ID: x] Server Error")
				return listRecipes(ctx, args)
			},
		},
		seed: (db) => {
			for (let i = 1; i <= 6; i++) db.insert("recipes", { title: `Recipe ${i}`, sortKey: i })
		},
	})
	const connection = observeConnection(fake.client, { clock: createFakeClock() })
	const pages = track(observePages(fake.client, recipePages, { connection }))
	await fake.settle()
	pages.loadMore()
	await fake.settle()
	pages.loadMore()
	await fake.settle()
	// Page two will restart after Recipe 1, and that read fails.
	broken = fake.db.all("recipes").find((r) => r.title === "Recipe 1")?._id
	await fake.client.mutation(api.recipes.create, { title: "Recipe 0", sortKey: 0 } as never)
	await fake.settle()
	const all = ["Recipe 0", "Recipe 1", "Recipe 2", "Recipe 3", "Recipe 4", "Recipe 5", "Recipe 6"]
	expect(titles(pages.get())).toEqual(all)
	expect(pages.get()).toMatchObject({ status: "ready", moreError: { code: "server_error" } })
	broken = undefined
	pages.loadMore()
	await fake.settle()
	expect(titles(pages.get())).toEqual(all.slice(0, 6))
	expect(pages.get()).toMatchObject({ hasMore: true, loadingMore: false })
	expect(pages.get()).not.toHaveProperty("moreError")
})

describe("a hold (a kept screen, hidden)", () => {
	const HOLD = 60_000

	test("a read left and come back to within its hold is still live: it shows the latest answer at once", async () => {
		const { fake, clock, connection } = setup()
		const query = observeQuery(fake.client, household, { connection, hold: timedHold(clock, HOLD) })
		const leave = query.subscribe(() => {})
		await fake.settle()
		leave()
		await fake.client.mutation(api.households.upsertHousehold, { name: "Ana and Chris" })
		await fake.settle()
		clock.advance(HOLD - 1)
		track(query)
		expect(query.get()).toMatchObject({ status: "ready", data: { name: "Ana and Chris" } })
	})

	test("once its hold runs out, a read left lets go: coming back asks again", async () => {
		const { fake, clock, connection } = setup()
		const query = observeQuery(fake.client, household, { connection, hold: timedHold(clock, HOLD) })
		const leave = query.subscribe(() => {})
		await fake.settle()
		leave()
		clock.advance(HOLD)
		track(query)
		expect(query.get()).toEqual({ status: "loading" })
		await fake.settle()
		expect(query.get()).toMatchObject({ status: "ready", data: { name: "Ana's Kitchen" } })
	})

	test("without a hold, a read no screen takes over lets go", async () => {
		const { fake, connection } = setup()
		const query = observeQuery(fake.client, household, { connection })
		const leave = query.subscribe(() => {})
		await fake.settle()
		leave()
		await Promise.resolve()
		track(query)
		expect(query.get()).toEqual({ status: "loading" })
	})

	test("a read one screen leaves as the next one shows it never stops: its answer is there at once", async () => {
		const { fake, connection } = setup()
		const leave = observeQuery(fake.client, household, { connection }).subscribe(() => {})
		await fake.settle()
		const next = observeQuery(fake.client, household, { connection })
		expect(next.get()).toMatchObject({ status: "ready", data: { name: "Ana's Kitchen" } })
		leave()
		track(next)
		expect(next.get()).toMatchObject({ status: "ready", data: { name: "Ana's Kitchen" } })
	})

	test("a read come back to during its hold stays live past the hold's end", async () => {
		const { fake, clock, connection } = setup()
		const query = observeQuery(fake.client, household, { connection, hold: timedHold(clock, HOLD) })
		const leave = query.subscribe(() => {})
		await fake.settle()
		leave()
		track(query)
		clock.advance(HOLD * 2)
		await fake.client.mutation(api.households.upsertHousehold, { name: "Ana and Chris" })
		await fake.settle()
		expect(query.get()).toMatchObject({ status: "ready", data: { name: "Ana and Chris" } })
	})

	test("a read left while its hold is not active lets go at once", async () => {
		const { fake, clock, connection } = setup()
		const hold = timedHold(clock, HOLD, () => false)
		const query = observeQuery(fake.client, household, { connection, hold })
		const leave = query.subscribe(() => {})
		await fake.settle()
		leave()
		await Promise.resolve()
		track(query)
		expect(query.get()).toEqual({ status: "loading" })
	})

	test("letting go of everything held ends the hold at once", async () => {
		const { fake, clock, connection } = setup()
		const hold = timedHold(clock, HOLD)
		const query = observeQuery(fake.client, household, { connection, hold })
		const leave = query.subscribe(() => {})
		await fake.settle()
		leave()
		hold.releaseAll()
		track(query)
		expect(query.get()).toEqual({ status: "loading" })
	})

	test("held pages keep every page loaded and stay live", async () => {
		const { fake, clock, connection } = setup(3)
		const hold = timedHold(clock, HOLD)
		const pages = observePages(fake.client, recipePages, { connection, hold })
		const leave = pages.subscribe(() => {})
		await fake.settle()
		pages.loadMore()
		await fake.settle()
		leave()
		await fake.client.mutation(api.recipes.create, { title: "Recipe 4", sortKey: 4 } as never)
		await fake.settle()
		track(pages)
		expect(titles(pages.get())).toEqual(["Recipe 1", "Recipe 2", "Recipe 3", "Recipe 4"])
	})
})

/** A screen subscribed to the store: starts the live query, as a mounted component does. */
function track<S extends Observed<unknown>>(store: S): S {
	store.subscribe(() => {})
	return store
}

function titles(state: { status: string; items?: Array<{ title: string }> }): string[] {
	return state.status === "ready" ? (state.items ?? []).map((item) => item.title) : []
}
