// A call reads only the tables its rules reach for: reaching for one it hasn't loaded runs the call
// again with that table, and nothing is written by the attempt that stopped.
import { expect, it } from "vitest"
import type { QueryCtx } from "../_generated/server"
import { loadWorld, retrying } from "./world"

type Row = { _id: string; key: string; table: string; json: string }

function fakeCtx(rows: Row[]) {
	const reads: string[] = []
	const ctx = {
		db: {
			query: () => ({
				collect: async () => {
					reads.push("*")
					return rows
				},
				withIndex: (
					_: string,
					pick: (q: { eq: (field: string, value: string) => unknown }) => unknown,
				) => {
					let field = ""
					let value = ""
					pick({
						eq: (name, wanted) => {
							field = name
							value = wanted
						},
					})
					const matching = () =>
						rows.filter((row) => (field === "key" ? row.key : row.table) === value)
					return {
						collect: async () => {
							reads.push(value)
							return matching()
						},
						unique: async () => {
							reads.push(value)
							return matching()[0] ?? null
						},
					}
				},
			}),
		},
	}
	return { ctx: ctx as unknown as QueryCtx, reads }
}

const row = (table: string, n: number, doc: Record<string, unknown>): Row => ({
	_id: `${table}${n}`,
	key: `${table}_${n}`,
	table,
	json: JSON.stringify({ ...doc, _id: `${table}_${n}`, _creationTime: n }),
})

it("loads only the tables a call reaches for", async () => {
	const { ctx, reads } = fakeCtx([
		row("users", 1, { name: "Ana" }),
		row("recipes", 2, { title: "Dal" }),
		row("shoppingItems", 3, { name: "Limes" }),
	])
	const titles = await retrying(ctx, async () => {
		const world = await loadWorld(ctx, { instance: { edition: "self_host" } })
		return world.db.all("recipes").map((doc) => doc.title)
	})
	expect(titles).toEqual(["Dal"])
	expect(reads).not.toContain("shoppingItems")
	expect(reads).not.toContain("*")
	expect(reads.filter((table) => table === "recipes")).toHaveLength(1)
})

it("a row read by id loads only that row, and each read happens once", async () => {
	const { ctx, reads } = fakeCtx([
		row("users", 1, { name: "Ana" }),
		row("recipes", 2, { title: "Dal" }),
		row("recipes", 3, { title: "Stew" }),
	])
	const titles = await retrying(ctx, async () => {
		const world = await loadWorld(ctx, {})
		return ["recipes_2", "recipes_3", "recipes_9"].map((id) => world.db.get(id)?.title ?? null)
	})
	expect(titles).toEqual(["Dal", "Stew", null])
	expect(reads).toEqual(["recipes_2", "recipes_3", "recipes_9"])
})

it("a row by id, then its whole table, then a patch: one world", async () => {
	const { ctx } = fakeCtx([
		row("recipes", 2, { title: "Dal" }),
		row("recipes", 3, { title: "Stew" }),
	])
	const out = await retrying(ctx, async () => {
		const world = await loadWorld(ctx, {})
		const first = world.db.get("recipes_2")?.title
		world.db.patch("recipes_3", { title: "Beef stew" })
		return [first, world.db.all("recipes").map((doc) => doc.title)]
	})
	expect(out).toEqual(["Dal", ["Dal", "Beef stew"]])
})

it("the virtual rows stay on top", async () => {
	const { ctx } = fakeCtx([row("users", 1, { name: "Ana" })])
	const out = await retrying(ctx, async () => {
		const world = await loadWorld(ctx, { fakeSession: { userId: "nobody" } })
		world.db.patch("fakeSession_virtual", { userId: "users_1" })
		return [world.db.get("users_1")?.name, world.db.get("fakeSession_virtual")?.userId]
	})
	expect(out).toEqual(["Ana", "users_1"])
})

it("with all, every row in one read", async () => {
	const { ctx, reads } = fakeCtx([row("users", 1, {}), row("recipes", 2, {})])
	const world = await loadWorld(ctx, {}, { all: true })
	expect(world.db.all("recipes")).toHaveLength(1)
	expect(reads).toEqual(["*"])
})

it("a row this call inserted can be read and changed before its table is loaded", async () => {
	const { ctx } = fakeCtx([])
	const token = await retrying(ctx, async () => {
		const world = await loadWorld(ctx, {})
		const id = world.db.insert("householdInvites", { role: "member" })
		world.db.patch(id, { token: "t" })
		return world.db.get(id)?.token
	})
	expect(token).toBe("t")
})

it("from the fourth row of a table read by id, the whole table is read", async () => {
	const rows = Array.from({ length: 10 }, (_, n) => row("recipes", n + 1, { title: `R${n + 1}` }))
	const { ctx, reads } = fakeCtx(rows)
	const titles = await retrying(ctx, async () => {
		const world = await loadWorld(ctx, {})
		return rows.map((r) => world.db.get(r.key)?.title)
	})
	expect(titles).toHaveLength(10)
	expect(reads).toEqual(["recipes_1", "recipes_2", "recipes_3", "recipes"])
})
