// An agent's calls on a small Buna kept in memory, saved between calls as Convex would: what a key
// opens, what each change does, how Activity tells it, and Undo.
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { FakeContext } from "../../../src/backend/fake/live-queries"
import type { MutationCtx } from "../_generated/server"
import { upcomingPlan } from "../tools"
import { agentActivityHandlers } from "./agentActivity"
import { listingFor, runTool, toolNamed, worldOfKey } from "./agentTools"
import { homeHandlers } from "./home"
import { OFF_ROWS } from "./policy"
import { loadWorld, retrying, saveWorld, type World } from "./world"

interface Stored {
	_id: string
	key: string
	table: string
	json: string
	_creationTime: number
}

let rows: Stored[]

/** As much of Convex's database as world.ts uses. */
function memory(): MutationCtx {
	const picked = (list: Stored[]) => ({
		collect: async () => list,
		unique: async () => list[0] ?? null,
		take: async (n: number) => list.slice(0, n),
	})
	const db = {
		query: () => ({
			...picked(rows),
			withIndex: (_: string, pick: (q: object) => unknown) => {
				let list = rows
				const q = {
					eq: (field: "key" | "table", value: string) => {
						list = list.filter((row) => row[field] === value)
						return q
					},
					lt: (field: "_creationTime", value: number) => {
						list = list.filter((row) => row[field] < value)
						return q
					},
				}
				pick(q)
				return picked(list)
			},
		}),
		insert: async (_: string, row: Omit<Stored, "_id" | "_creationTime">) => {
			rows.push({ ...row, _id: `row${rows.length}`, _creationTime: Date.now() })
		},
		patch: async (id: string, fields: Partial<Stored>) => {
			rows = rows.map((row) => (row._id === id ? { ...row, ...fields } : row))
		},
		delete: async (id: string) => {
			rows = rows.filter((row) => row._id !== id)
		},
	}
	return { db } as unknown as MutationCtx
}

/** Works on the whole Buna, signed in as `userId`, and saves. */
async function inBuna<Out>(work: (world: World) => Out, userId = "nobody"): Promise<Out> {
	const ctx = memory()
	const world = await loadWorld(ctx, { ...OFF_ROWS, fakeSession: { userId } }, { all: true })
	const out = work(world)
	await saveWorld(ctx, world)
	return out
}

const app = <Out>(rule: (ctx: FakeContext, args: never) => unknown, args: object = {}) =>
	inBuna((world) => rule({ db: world.db, now: Date.now }, args as never) as Out, ana)

interface Said {
	isError: boolean
	text: string
	// biome-ignore lint/suspicious/noExplicitAny: each tool answers its own shape
	out: any
}

/** One tool call as agents.ts makes it; undefined when the key opens nothing. */
async function call(name: string, args: object = {}, hash = "full"): Promise<Said | undefined> {
	const ctx = memory()
	return retrying(ctx, async () => {
		const found = await worldOfKey(ctx, hash)
		const tool = toolNamed(name)
		if (!found || !tool) return undefined
		const { answer, save } = runTool(found.world, found.key, tool, args)
		if (save) await saveWorld(ctx, found.world)
		return { ...answer, out: answer.isError ? undefined : JSON.parse(answer.text) }
	})
}
const ok = async (name: string, args: object = {}) => {
	const said = await call(name, args)
	expect(said, name).toMatchObject({ isError: false })
	return said?.out
}

let ana: string
let dal: string

const day = (ahead: number) => new Date(Date.now() + ahead * 86_400_000).toISOString().slice(0, 10)
const dinner = (ahead: number, more: object = {}) => ({
	date: day(ahead),
	mealType: "dinner",
	recipeId: dal,
	...more,
})
const listNames = async () =>
	((await ok("shop")).items as Array<{ name: string }>).map((item) => item.name.toLowerCase())

beforeEach(async () => {
	rows = []
	ana = await inBuna(({ db }) => {
		const userId = db.insert("users", { name: "Ana", email: "ana@example.com" })
		const householdId = db.insert("households", { name: "Ana's household", defaultServings: 3 })
		db.insert("householdMembers", { householdId, userId, role: "owner", isDefault: true })
		for (const tokenClass of ["full", "readonly"])
			db.insert("bearerTokens", {
				userId,
				householdId,
				label: "Claude Code",
				tokenClass,
				tokenHash: tokenClass,
				createdAt: 1,
			})
		return userId
	})
	const recipe = { title: "Dal", ingredients: ["250 g red lentils"], steps: ["Simmer."] }
	dal = (await ok("create_recipe", recipe)).id
})

describe("what a key opens", () => {
	it("opens nothing when it is unknown or removed, or its person left", async () => {
		expect(await call("orient", {}, "nope")).toBeUndefined()
		await inBuna(({ db }) => {
			const key = db.all("bearerTokens").find((row) => row.tokenHash === "readonly")
			db.patch(String(key?._id), { revokedAt: 2 })
		})
		expect(await call("orient", {}, "readonly")).toBeUndefined()
		await inBuna(({ db }) => db.delete(String(db.all("householdMembers")[0]?._id)))
		expect(await call("orient")).toBeUndefined()
	})

	it("lists and runs only the reading tools for a key that only reads", async () => {
		const key = { id: "t", userId: ana, label: "Display", stale: false }
		const names = (access: "full" | "readonly") =>
			listingFor({ ...key, access }).map((tool) => tool.name)
		expect(names("readonly")).toEqual(names("full").slice(0, names("readonly").length))
		expect(names("readonly")).not.toContain("plan_meals")
		expect(await call("orient", {}, "readonly")).toMatchObject({ isError: false })
		const refused = await call("plan_meals", { meals: [dinner(1)] }, "readonly")
		expect(refused).toMatchObject({ isError: true, text: expect.stringContaining("only read") })
	})

	it("never answers with accounts, keys or invites", async () => {
		const said = JSON.stringify(await Promise.all(["orient", "plan", "shop"].map((n) => ok(n))))
		expect(said).not.toMatch(/ana@example\.com|tokenHash|invite/)
	})

	it("counts as connected in Setup once a key with full access was used", async () => {
		await inBuna(({ db }) => db.insert("instanceClaim", { state: "claimed", claimedBy: ana }))
		const connected = () =>
			app<{ ownAgentConnected?: boolean }>(homeHandlers["selfHost:setupStatus"]).then(
				(status) => status.ownAgentConnected,
			)
		const use = (hash: string) =>
			inBuna(({ db }) => {
				const key = db.all("bearerTokens").find((row) => row.tokenHash === hash)
				db.patch(String(key?._id), { lastUsedAt: 5 })
			})
		await use("readonly")
		expect(await connected()).toBe(false)
		await use("full")
		expect(await connected()).toBe(true)
	})
})

describe("upcomingPlan", () => {
	it.each([
		["America/New_York", "2027-01-31", "2027-02-06"],
		[undefined, "2027-02-01", "2027-02-07"],
	])("starts in time zone %s, or UTC when absent", async (timeZone, from, to) => {
		vi.useFakeTimers({ toFake: ["Date"] })
		try {
			vi.setSystemTime(new Date("2027-02-01T01:00:00Z"))
			await inBuna(({ db }) => {
				const home = db.all("households")[0]
				if (timeZone) db.patch(home._id, { timeZone })
			})
			// Convex keeps the registered handler at runtime but omits it from public types.
			const query = upcomingPlan as typeof upcomingPlan & {
				_handler(ctx: MutationCtx, args: { days?: number }): Promise<unknown>
			}
			expect(await query._handler(memory(), {})).toMatchObject({ from, to })
		} finally {
			vi.useRealTimers()
		}
	})
})

describe("planning", () => {
	it("tells the agent the household's numbers", async () => {
		expect(await ok("orient")).toMatchObject({ defaultServings: 3 })
	})

	it("suggests meals, and a suggestion buys nothing until it is accepted", async () => {
		const { planned } = await ok("plan_meals", { meals: [dinner(1)] })
		const [slot] = (await ok("plan")).meals
		expect(slot).toMatchObject({ slotId: planned[0].slotId, status: "suggested" })
		expect(await listNames()).toEqual([])
		const { runId } = await ok("set_slot_status", { slotIds: [slot.slotId], action: "accept" })
		expect((await listNames()).join()).toContain("lentils")
		await ok("undo_run", { runId })
		expect(await listNames()).toEqual([])
	})

	it("leaves what is planned there unless told to replace it", async () => {
		await ok("plan_meals", { meals: [dinner(1)] })
		const again = await call("plan_meals", {
			meals: [dinner(1, { recipeId: undefined, title: "Out" })],
		})
		expect(JSON.stringify(again)).toMatch(/already|taken|there/i)
		expect((await ok("plan")).meals).toHaveLength(1)
	})

	it("refuses what doesn't fit in words the agent can act on, and saves nothing", async () => {
		const before = JSON.stringify(rows)
		for (const [name, args] of [
			["plan_meals", { meals: [{ date: "tomorrow", mealType: "dinner", recipeId: dal }] }],
			["plan_meals", { meals: [dinner(1, { recipeId: "recipes_1" })] }],
			["get_recipe", { id: ana }],
			["plan", { from: "2027-02-30" }],
			["orient", { extra: 1 }],
		] as const) {
			const said = await call(name, args)
			expect(said?.isError, `${name} ${JSON.stringify(args)}`).toBe(true)
			expect(said?.text).toMatch(/\.$|YYYY-MM-DD/)
		}
		expect(JSON.stringify(rows)).toBe(before)
	})
})

describe("in Activity", () => {
	interface Line {
		who: { kind: string; name?: string }
		what: string
		count: number
		names: string[]
		dishes: Array<{ recipeId?: string; title: string }>
		undo?: { runId: string; state: string }
	}
	const feed = () =>
		app<{ items: Line[] }>(agentActivityHandlers["activityEvents:list"]).then((page) => page.items)

	it("each change is one line with the key's name, which Undo takes back and Undo again returns", async () => {
		await ok("add_shopping_items", { items: ["2 limes", "Oat milk"] })
		const [line] = await feed()
		expect(line).toMatchObject({
			who: { kind: "app", name: "Claude Code" },
			what: "listed",
			count: 2,
			names: ["Limes", "Oat milk"],
			undo: { state: "can" },
		})
		const undo = agentActivityHandlers["changeLog:undoRunPublic"]
		const undone = await app<{ receipt: { operationId: string } }>(undo, {
			runId: line?.undo?.runId,
		})
		expect((await feed())[0]).toMatchObject({ what: "listed", undo: { state: "done" } })
		expect(await listNames()).toEqual([])
		await app(undo, { runId: undone.receipt.operationId })
		const [again] = await feed()
		expect(again).toMatchObject({ what: "listed", undo: { state: "can" } })
		expect(await listNames()).toHaveLength(2)
		await app(undo, { runId: again?.undo?.runId })
		expect(await listNames()).toEqual([])
	})

	it("an old line stays, without its Undo", async () => {
		await inBuna(({ db }) => {
			for (const row of db.all("auditLog"))
				db.patch(row._id, { createdAt: Date.now() - 40 * 86_400_000 })
		})
		const [line] = await feed()
		expect(line).toBeDefined()
		expect(line?.undo).toBeUndefined()
	})

	it("tells the latest first, also when several changes fall in one millisecond", async () => {
		vi.useFakeTimers({ toFake: ["Date"] })
		try {
			const { planned } = await ok("plan_meals", { meals: [dinner(0)] })
			const slotIds = [planned[0].slotId]
			await ok("set_slot_status", { slotIds, action: "accept" })
			await ok("remove_meals", { slotIds })
			const told = (await feed()).slice(0, 3).map((line) => line.what)
			expect(told).toEqual(["cleared", "confirmed", "planned"])
		} finally {
			vi.useRealTimers()
		}
	})

	it("a meal is told with its dish, day and what became of it", async () => {
		const { planned } = await ok("plan_meals", { meals: [dinner(0)] })
		const slotIds = [planned[0].slotId]
		await ok("set_slot_status", { slotIds, action: "accept" })
		await ok("remove_meals", { slotIds })
		const lines = await feed()
		expect(
			lines
				.slice(0, 3)
				.map((line) => line.what)
				.sort(),
		).toEqual(["cleared", "confirmed", "planned"])
		for (const line of lines.slice(0, 3))
			expect(line).toMatchObject({
				count: 1,
				dishes: [{ title: "Dal" }],
				mealType: "dinner",
				date: planned[0].date,
			})
	})

	it("cooking is told once, as the person's own; taking it back leaves no line", async () => {
		const { planned } = await ok("plan_meals", { meals: [dinner(0)], accepted: true })
		const slotIds = [planned[0].slotId]
		const cooked = async () => (await feed()).filter((line) => line.what === "cooked")
		expect(await ok("set_slot_status", { slotIds, action: "cook" })).not.toHaveProperty("runId")
		const [line, ...rest] = await cooked()
		expect(rest).toEqual([])
		expect(line).toMatchObject({ who: { kind: "member" }, dishes: [{ title: "Dal" }] })
		expect(line?.undo).toBeUndefined()
		await ok("set_slot_status", { slotIds, action: "uncook" })
		expect(await cooked()).toEqual([])
	})

	it("what was so already leaves no line", async () => {
		await ok("add_pantry_items", { items: ["Rice", "rice "] })
		expect((await ok("pantry")).items).toHaveLength(1)
		const lines = (await feed()).length
		expect(await ok("add_pantry_items", { items: ["rice"] })).not.toHaveProperty("runId")
		expect(await feed()).toHaveLength(lines)
		await ok("add_pantry_items", { items: ["rice"], staples: true })
		expect((await ok("pantry")).items[0]).toMatchObject({ staple: true })
	})

	it("the agent takes back only what agents did", async () => {
		const said = await call("undo_run", { runId: "run_of_a_person" })
		expect(said?.isError).toBe(true)
	})
})

describe("Undo, after people went on", () => {
	const undo = async (runId: string) => {
		const before = JSON.stringify(rows)
		const said = await call("undo_run", { runId })
		if (said?.isError) expect(JSON.stringify(rows)).toBe(before)
		return said
	}
	const refused = { isError: true, text: expect.stringMatching(/can't be undone/) }

	it("leaves a meal they accepted, cooked or swapped", async () => {
		const { runId, planned } = await ok("plan_meals", { meals: [dinner(1)] })
		await ok("set_slot_status", { slotIds: [planned[0].slotId], action: "accept" })
		expect(await undo(runId)).toMatchObject(refused)
	})

	it("leaves a recipe that is on the plan by now, and a line that is in the basket", async () => {
		const soup = { title: "Soup", ingredients: ["1 leek"], steps: ["Boil."] }
		const { id, runId } = await ok("create_recipe", soup)
		await ok("plan_meals", { meals: [dinner(1, { recipeId: id })], accepted: true })
		expect(await undo(runId)).toMatchObject(refused)
		await ok("add_shopping_items", { items: ["2 limes"] })
		const more = await ok("add_shopping_items", { items: ["3 limes"] })
		const limes = (await ok("shop")).items.find((line: { name: string }) => /lime/i.test(line.name))
		await ok("check_shopping_items", { itemIds: [limes.itemId] })
		expect(await undo(more.runId)).toMatchObject(refused)
	})

	it("still works when a meal's groceries came to the same line and went again", async () => {
		const { runId } = await ok("add_shopping_items", { items: ["100 g red lentils"] })
		const { planned } = await ok("plan_meals", { meals: [dinner(1)], accepted: true })
		await ok("remove_meals", { slotIds: [planned[0].slotId] })
		expect(await undo(runId)).toMatchObject({ isError: false })
		expect(await listNames()).toEqual([])
	})

	it("doesn't put a meal back where they planned another", async () => {
		const { planned } = await ok("plan_meals", { meals: [dinner(1)] })
		const { runId } = await ok("remove_meals", { slotIds: [planned[0].slotId] })
		await ok("plan_meals", { meals: [dinner(1, { recipeId: undefined, title: "Leftovers" })] })
		expect(await undo(runId)).toMatchObject(refused)
		expect((await ok("plan")).meals).toHaveLength(1)
	})

	it("leaves a recipe's words they rewrote, whatever else happened to the recipe", async () => {
		const { runId } = await ok("update_recipe", { id: dal, title: "Red dal" })
		await inBuna(({ db }) => db.patch(dal, { timesMade: 1 }))
		expect(await undo(runId)).toMatchObject({ isError: false })
		const second = await ok("update_recipe", { id: dal, title: "Red dal" })
		await inBuna(({ db }) => db.patch(dal, { title: "Nana's dal" }))
		expect(await undo(second.runId)).toMatchObject(refused)
	})

	it("leaves a line that holds more by now, or a recipe that is gone for good", async () => {
		const { runId } = await ok("add_shopping_items", { items: ["2 limes"] })
		await ok("add_shopping_items", { items: ["3 limes"] })
		expect(await undo(runId)).toMatchObject(refused)
		const soup = { title: "Soup", ingredients: ["1 leek"], steps: ["Boil."] }
		const added = await ok("create_recipe", soup)
		await inBuna(({ db }) => db.delete(added.id))
		expect(await undo(added.runId)).toMatchObject(refused)
	})
})

describe("one meal in one place", () => {
	it("swaps two meals, and refuses to move or plan two into one place", async () => {
		const { planned } = await ok("plan_meals", {
			meals: [dinner(1), dinner(2, { recipeId: undefined, title: "Leftovers" })],
		})
		const [a, b] = planned.map((meal: { slotId: string }) => meal.slotId)
		const move = (slotId: string, ahead: number) => ({ slotId, toDate: day(ahead) })
		for (const [name, args] of [
			["move_meals", { moves: [move(a, 3), move(b, 3)] }],
			["move_meals", { moves: [move(a, 3), move(a, 4)] }],
			["plan_meals", { meals: [dinner(5), dinner(5)] }],
		] as const)
			expect(await call(name, args)).toMatchObject({ isError: true })
		await ok("move_meals", { moves: [move(a, 2), move(b, 1)] })
		const titles = ((await ok("plan")).meals as Array<{ title: string }>).map((meal) => meal.title)
		expect(titles).toEqual(["Leftovers", "Dal"])
	})

	it("plans over a meal the household skipped", async () => {
		const { planned } = await ok("plan_meals", { meals: [dinner(1)] })
		await ok("set_slot_status", { slotIds: [planned[0].slotId], action: "skip" })
		expect((await ok("plan_meals", { meals: [dinner(1)] })).planned).toHaveLength(1)
	})
})
