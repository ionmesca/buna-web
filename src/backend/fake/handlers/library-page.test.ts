// The Library's pages: recipes added in one call share a creation time, and paging past them
// must neither skip nor repeat any (a self-hosted Buna adds its catalog twenty at a time).
import { expect, test } from "vitest"
import { createFakeDb } from "../db"
import { fakeHandlers } from "./index"

test("recipes:list pages through rows that share a creation time", () => {
	const db = createFakeDb(() => 1000)
	// One creation time for all, as when one call adds them (the fake's own clock would part them).
	for (let n = 0; n < 30; n += 1)
		db.patch(db.insert("recipes", { title: `Recipe ${n}` }), { _creationTime: 1000 })
	const list = fakeHandlers["recipes:list"] as (
		ctx: { db: typeof db; now: () => number },
		args: Record<string, unknown>,
	) => { recipes: Array<{ _id: string }>; hasMore: boolean; cursor: string | null }
	const ctx = { db, now: () => 1000 }
	const first = list(ctx, { limit: 12 })
	expect(first.hasMore).toBe(true)
	const rest = list(ctx, { limit: 500, cursor: first.cursor })
	const ids = [...first.recipes, ...rest.recipes].map((row) => row._id)
	expect(rest.hasMore).toBe(false)
	expect(new Set(ids).size).toBe(30)
})
