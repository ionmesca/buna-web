// One page of a list, newest first, the way the backend pages recipes.
import type { FakeDoc } from "./db"

/** Newest first (ties by id), then a page after the cursor: the last row's creation time and id on
 *  the page before. Rows added in one call share a creation time, so the id keeps the page from
 *  skipping the rest of them. */
export function page(rows: FakeDoc[], cursor: unknown, limit: unknown) {
	const size = Math.max(1, Math.min(typeof limit === "number" ? limit : 20, 500))
	const newer = (a: FakeDoc, b: FakeDoc) =>
		b._creationTime - a._creationTime || (a._id < b._id ? 1 : a._id > b._id ? -1 : 0)
	const sorted = [...rows].sort(newer)
	const [time, id = ""] = typeof cursor === "string" ? cursor.split("|") : []
	const mark = {
		_creationTime: time === undefined ? Number.POSITIVE_INFINITY : Number(time),
		_id: id,
	}
	const rest = time === undefined ? sorted : sorted.filter((row) => newer(mark as FakeDoc, row) < 0)
	const items = rest.slice(0, size)
	const hasMore = rest.length > size
	const last = items.at(-1)
	return { items, hasMore, cursor: hasMore && last ? `${last._creationTime}|${last._id}` : null }
}
