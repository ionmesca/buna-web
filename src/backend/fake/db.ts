// The fake backend's in-memory tables. Handlers read and write through this; the fake client makes
// each write transactional (snapshot, then restore if the handler throws), like a Convex mutation.

export interface FakeDoc {
	_id: string
	_creationTime: number
	[field: string]: unknown
}

export interface FakeDb {
	insert(table: string, fields: Record<string, unknown>): string
	get(id: string): FakeDoc | null
	patch(id: string, fields: Record<string, unknown>): void
	delete(id: string): void
	/** Every live document in a table, in insertion order (copies; mutate through patch). */
	all(table: string): FakeDoc[]
	snapshot(): unknown
	restore(snapshot: unknown): void
}

type Tables = Map<string, Map<string, FakeDoc>>

export function createFakeDb(now: () => number): FakeDb {
	let tables: Tables = new Map()
	let counter = 0
	const tableOf = (id: string) => {
		for (const rows of tables.values()) if (rows.has(id)) return rows
		return undefined
	}
	return {
		insert(table, fields) {
			counter += 1
			const id = `${table}_${counter}`
			const rows = tables.get(table) ?? new Map<string, FakeDoc>()
			tables.set(table, rows)
			rows.set(id, structuredClone({ ...fields, _id: id, _creationTime: now() + counter }))
			return id
		},
		get(id) {
			const doc = tableOf(id)?.get(id)
			return doc ? structuredClone(doc) : null
		},
		patch(id, fields) {
			const rows = tableOf(id)
			const doc = rows?.get(id)
			if (!rows || !doc) throw new Error(`FakeDb: no document ${id}`)
			rows.set(id, structuredClone({ ...doc, ...fields, _id: id }))
		},
		delete(id) {
			tableOf(id)?.delete(id)
		},
		all(table) {
			return [...(tables.get(table)?.values() ?? [])].map((doc) => structuredClone(doc))
		},
		snapshot: () => structuredClone(tables),
		restore(snapshot) {
			tables = structuredClone(snapshot as Tables)
		},
	}
}
