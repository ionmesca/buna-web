import { describe, expect, test } from "vitest"
import { api } from "./api.gen"
import type { Session } from "./auth"
import { createFakeBackend, createFakeClock, type FakeHandlers } from "./fake"
import {
	createScreenMemory,
	MEMORY_WRITE_MS,
	type MemoryStorage,
	rememberedAccount,
	SETTLE_CAP_MS,
} from "./memory"
import { observePages, type PagedSpec } from "./pages"
import { observeConnection, observeQuery, querySpec, remembered } from "./query"

/** This browser's localStorage, as the memory sees it. */
function deviceStorage(): MemoryStorage & { keys(): string[] } {
	const items = new Map<string, string>()
	return {
		getItem: (key) => items.get(key) ?? null,
		setItem: (key, value) => void items.set(key, value),
		removeItem: (key) => void items.delete(key),
		key: (index) => [...items.keys()][index] ?? null,
		get length() {
			return items.size
		},
		clear: () => items.clear(),
		keys: () => [...items.keys()],
	} as MemoryStorage & { keys(): string[] }
}

function sessionAs(id: string | null) {
	let session: Session = id
		? { status: "signedIn", user: { id, name: "Ana", email: "ana@example.test" } }
		: { status: "signedOut" }
	const listeners = new Set<() => void>()
	return {
		getSnapshot: () => session,
		subscribe(listener: () => void) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
		/** A new open, before the session answers: presumed (auth-session.ts) or plainly loading. */
		restore(presumed?: string) {
			session = { status: "loading", presumed }
			for (const listener of [...listeners]) listener()
		},
		set(next: string | null) {
			session = next
				? { status: "signedIn", user: { id: next, name: "Chris", email: "chris@example.test" } }
				: { status: "signedOut" }
			for (const listener of [...listeners]) listener()
		},
	}
}

const handlers: FakeHandlers = {
	"households:getHousehold": ({ db }) => db.all("households")[0] ?? null,
	"households:upsertHousehold": ({ db }, args: { name: string }) => {
		const household = db.all("households")[0]
		if (household) db.patch(household._id, { name: args.name })
		return { success: true }
	},
	"recipes:list": ({ db }, args: { limit: number; cursor?: string }) => {
		const all = db.all("recipes").sort((a, b) => Number(a.sortKey) - Number(b.sortKey))
		const start = args.cursor ? all.findIndex((r) => r._id === args.cursor) + 1 : 0
		const page = all.slice(start, start + args.limit)
		const more = start + args.limit < all.length
		return { recipes: page, cursor: more ? (page.at(-1)?._id ?? null) : null }
	},
}

const householdName = (raw: unknown) => {
	const doc = raw as { name?: unknown } | null
	if (!doc || typeof doc.name !== "string") throw new Error("not a household")
	return { name: doc.name }
}
const household = remembered(querySpec(api.households.getHousehold, {}, householdName))

/** One open of the app on this device: a fresh backend connection, the same storage. */
function open(storage: MemoryStorage, auth = sessionAs("users_ana"), name = "Ana's Kitchen") {
	const clock = createFakeClock()
	const fake = createFakeBackend({
		handlers,
		seed: (db) => {
			db.insert("households", { name })
			for (let i = 1; i <= 3; i++) db.insert("recipes", { title: `Recipe ${i}`, sortKey: i })
		},
	})
	const connection = observeConnection(fake.client, { clock })
	const memory = createScreenMemory({ auth, storage, clock })
	const watch = <T>(spec: Parameters<typeof observeQuery<T>>[1]) => {
		const query = observeQuery(fake.client, spec, { connection, memory })
		query.subscribe(() => {})
		return query
	}
	return { fake, clock, memory, auth, watch, connection }
}

describe("remembered screens", () => {
	test("a second open draws the last answer at once, then the live one replaces it", async () => {
		const storage = deviceStorage()
		const first = open(storage)
		const firstQuery = first.watch(household)
		expect(firstQuery.get()).toEqual({ status: "loading" })
		await first.fake.settle()
		first.clock.advance(MEMORY_WRITE_MS)

		const second = open(storage, sessionAs("users_ana"), "Ana and Chris")
		const query = second.watch(household)
		expect(query.get()).toEqual({
			status: "ready",
			data: { name: "Ana's Kitchen" },
			reconnecting: false,
		})
		await second.fake.settle()
		expect(query.get()).toMatchObject({ status: "ready", data: { name: "Ana and Chris" } })
	})

	test("a read watched again after a while shows what it last showed until it answers", async () => {
		const app = open(deviceStorage())
		const query = observeQuery(app.fake.client, household, app)
		const leave = query.subscribe(() => {})
		await app.fake.settle()
		app.clock.advance(MEMORY_WRITE_MS)
		leave()
		await Promise.resolve() // the screen is gone, and no other took the read over
		app.fake.db.patch(String(app.fake.db.all("households")[0]?._id), { name: "Ana and Chris" })
		query.subscribe(() => {})
		expect(query.get()).toMatchObject({ status: "ready", data: { name: "Ana's Kitchen" } })
		await app.fake.settle()
		expect(query.get()).toMatchObject({ status: "ready", data: { name: "Ana and Chris" } })
	})

	test("while a presumed session answers, its screens are drawn; if it had ended, they are wiped", async () => {
		const storage = deviceStorage()
		const first = open(storage)
		first.watch(household)
		await first.fake.settle()
		first.clock.advance(MEMORY_WRITE_MS)

		const plain = sessionAs("users_ana")
		plain.restore()
		expect(open(storage, plain).watch(household).get()).toEqual({ status: "loading" })

		const presumed = sessionAs("users_ana")
		presumed.restore("users_ana")
		expect(open(storage, presumed).watch(household).get()).toEqual({
			status: "ready",
			data: { name: "Ana's Kitchen" },
			reconnecting: false,
		})
		presumed.set(null)
		expect(storage.length).toBe(0)
	})

	test("a read that is not marked remembered is never kept or drawn from memory", async () => {
		const storage = deviceStorage()
		const plain = querySpec(api.households.getHousehold, {}, householdName)
		const first = open(storage)
		first.watch(plain)
		await first.fake.settle()
		first.clock.advance(MEMORY_WRITE_MS)
		expect(storage.length).toBe(0)
		expect(open(storage).watch(plain).get()).toEqual({ status: "loading" })
	})

	test("another account on this device never sees it, and signing out wipes it", async () => {
		const storage = deviceStorage()
		const first = open(storage)
		first.watch(household)
		await first.fake.settle()
		first.clock.advance(MEMORY_WRITE_MS)

		expect(open(storage, sessionAs("users_chris")).watch(household).get()).toEqual({
			status: "loading",
		})
		const again = open(storage)
		again.auth.set(null)
		expect(storage.keys()).toEqual([])
		again.auth.set("users_ana")
		expect(again.watch(household).get()).toEqual({ status: "loading" })
	})

	test("a picture of a screen is kept at once, for whoever is signed in, and goes with the rest", async () => {
		const storage = deviceStorage()
		const app = open(storage)
		app.watch(household)
		await app.fake.settle()
		expect(app.memory.keepPicture("plan", { html: "<p>Soup</p>" })).toBe(true)
		// The page may go now: the picture is where the next open looks, with the answer still waiting.
		const pictured = () => storage.getItem("buna.screens/picture/plan")
		expect(pictured()).toContain("Soup")
		const next = open(storage)
		expect(next.watch(household).get()).toMatchObject({ status: "ready" })
		next.memory.dropPicture("plan")
		expect(pictured()).toBeNull()

		next.memory.keepPicture("plan", { html: "<p>Rice</p>" })
		next.auth.set(null)
		expect(storage.keys()).toEqual([])
		expect(next.memory.keepPicture("plan", { html: "<p>Rice</p>" })).toBe(false)
		expect(storage.keys()).toEqual([])
	})

	test("it says when a remembered answer has changed, and not when the same one comes again", async () => {
		const app = open(deviceStorage())
		let heard = 0
		app.memory.onChange(() => heard++)
		app.memory.keep("a", { name: "Ana's Kitchen" })
		app.clock.advance(MEMORY_WRITE_MS)
		app.memory.keep("a", { name: "Ana's Kitchen" })
		app.clock.advance(MEMORY_WRITE_MS)
		expect(heard).toBe(0)
		app.memory.keep("a", { name: "Ana and Chris" })
		app.clock.advance(MEMORY_WRITE_MS)
		expect(heard).toBe(1)
	})

	test("a device says an account is likely still signed in until that account signs out", async () => {
		const storage = deviceStorage()
		expect(rememberedAccount(storage)).toBeUndefined()
		expect(rememberedAccount(undefined)).toBeUndefined()
		const first = open(storage)
		first.watch(household)
		await first.fake.settle()
		first.clock.advance(MEMORY_WRITE_MS)
		expect(rememberedAccount(storage)).toBe("users_ana")
		open(storage).auth.set(null)
		expect(rememberedAccount(storage)).toBeUndefined()
	})

	test("an answer kept in a shape this version no longer reads is not drawn", async () => {
		const storage = deviceStorage()
		const first = open(storage)
		first.watch(household)
		await first.fake.settle()
		first.clock.advance(MEMORY_WRITE_MS)

		const strict = remembered(
			querySpec(api.households.getHousehold, {}, (raw) => {
				const doc = raw as { name?: unknown; motto?: unknown }
				if (typeof doc.motto !== "string") throw new Error("no motto")
				return { motto: doc.motto }
			}),
		)
		expect(open(storage).watch(strict).get()).toEqual({ status: "loading" })
	})

	test("a write asked for on a remembered screen waits for the live answer", async () => {
		const storage = deviceStorage()
		const first = open(storage)
		first.watch(household)
		await first.fake.settle()
		first.clock.advance(MEMORY_WRITE_MS)

		const second = open(storage)
		second.watch(household)
		let live = false
		const waiting = second.memory.settled().then(() => {
			live = true
		})
		await Promise.resolve()
		expect(live).toBe(false)
		await second.fake.settle()
		await waiting
		expect(live).toBe(true)
	})

	test("with no live answer, a write waits no longer than the cap", async () => {
		const storage = deviceStorage()
		const first = open(storage)
		first.watch(household)
		await first.fake.settle()
		first.clock.advance(MEMORY_WRITE_MS)

		const second = open(storage)
		second.watch(household)
		let done = false
		const waiting = second.memory.settled().then(() => {
			done = true
		})
		second.clock.advance(SETTLE_CAP_MS)
		await waiting
		expect(done).toBe(true)
	})

	test("a remembered list draws every page it had, then follows the live pages", async () => {
		const storage = deviceStorage()
		const recipes: PagedSpec<string> = {
			ref: api.recipes.list,
			args: (cursor) => (cursor ? { limit: 2, cursor } : { limit: 2 }),
			page: (raw) => {
				const page = raw as { recipes: Array<{ title: string }>; cursor: string | null }
				return { items: page.recipes.map((r) => r.title), cursor: page.cursor }
			},
			id: (title) => title,
			remember: true,
		}
		const first = open(storage)
		const pages = observePages(first.fake.client, recipes, {
			connection: first.connection,
			memory: first.memory,
		})
		pages.subscribe(() => {})
		await first.fake.settle()
		pages.loadMore()
		await first.fake.settle()
		first.clock.advance(MEMORY_WRITE_MS)

		const second = open(storage)
		const again = observePages(second.fake.client, recipes, {
			connection: second.connection,
			memory: second.memory,
		})
		// Before anyone watches: this is what the first render draws.
		expect(again.get()).toMatchObject({ status: "ready" })
		again.subscribe(() => {})
		again.loadMore()
		expect(again.get()).toMatchObject({
			status: "ready",
			items: ["Recipe 1", "Recipe 2", "Recipe 3"],
			hasMore: false,
		})
	})
})
