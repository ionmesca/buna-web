// The home as the app's rules see it: every stored row loaded into memory, behind the same small
// database the web app's demo mode uses (src/backend/fake/db.ts). A function loads the world, runs
// one rule on it, and a mutation then writes back only the rows that changed. A household's data is
// small (hundreds of rows), so reading all of it per call is cheap, and Convex re-runs every open
// query after a change, which is what keeps two phones on the same list in step.
import type { FakeDb, FakeDoc } from "../../../src/backend/fake/db"
import type { Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"

/** Rows the rules read but this backend never stores: who is asking, and "no assistant here". */
const VIRTUAL = "_virtual"

/** Tables whose rows are never written: the demo's sign-up keeps a password there. */
const NEVER_STORED = new Set(["authAccounts", "fakeSession"])

export interface World {
	db: FakeDb
	/** The rows as loaded: key → [row id, JSON], to tell what a rule changed. */
	loaded: Map<string, [Id<"rows">, string]>
	tables: Map<string, Map<string, FakeDoc>>
}

const tableOfKey = (key: string) =>
	key.endsWith(VIRTUAL) ? key.slice(0, -VIRTUAL.length) : key.slice(0, key.lastIndexOf("_"))

/**
 * A fresh id in the form the app reads as an id, `<table>_<digits>` (src/domains/recipe/rules.ts);
 * 18 random digits, so links that carry one (invites) cannot be guessed.
 */
function newKey(table: string): string {
	let digits = ""
	while (digits.length < 18)
		digits += Math.floor(Math.random() * 1e9)
			.toString()
			.padStart(9, "0")
	return `${table}_${digits.slice(0, 18)}`
}

function memoryDb(tables: Map<string, Map<string, FakeDoc>>, now: () => number): FakeDb {
	const rowsOf = (id: string) => tables.get(tableOfKey(id))
	return {
		insert(table, fields) {
			const id = newKey(table)
			const rows = tables.get(table) ?? new Map<string, FakeDoc>()
			tables.set(table, rows)
			rows.set(id, structuredClone({ ...fields, _id: id, _creationTime: now() }))
			return id
		},
		get(id) {
			const doc = rowsOf(id)?.get(id)
			return doc ? structuredClone(doc) : null
		},
		patch(id, fields) {
			const rows = rowsOf(id)
			const doc = rows?.get(id)
			if (!rows || !doc) throw new Error(`No document ${id}`)
			rows.set(id, structuredClone({ ...doc, ...fields, _id: id }))
		},
		delete(id) {
			rowsOf(id)?.delete(id)
		},
		all(table) {
			return [...(tables.get(table)?.values() ?? [])].map((doc) => structuredClone(doc))
		},
		snapshot: () => structuredClone(tables),
		restore(snapshot) {
			tables.clear()
			for (const [name, rows] of snapshot as typeof tables) tables.set(name, rows)
		},
	}
}

/** Loads every stored row, then lays the virtual rows over it. */
export async function loadWorld(
	ctx: QueryCtx,
	virtual: Record<string, Record<string, unknown>>,
): Promise<World> {
	const tables = new Map<string, Map<string, FakeDoc>>()
	const loaded = new Map<string, [Id<"rows">, string]>()
	for (const row of await ctx.db.query("rows").collect()) {
		const rows = tables.get(row.table) ?? new Map<string, FakeDoc>()
		tables.set(row.table, rows)
		rows.set(row.key, JSON.parse(row.json) as FakeDoc)
		loaded.set(row.key, [row._id, row.json])
	}
	for (const [table, fields] of Object.entries(virtual)) {
		const key = `${table}${VIRTUAL}`
		const rows = new Map<string, FakeDoc>([[key, { ...fields, _id: key, _creationTime: 0 }]])
		for (const [id, doc] of tables.get(table) ?? []) rows.set(id, doc)
		tables.set(table, rows)
	}
	return { db: memoryDb(tables, Date.now), loaded, tables }
}

/** Writes back what changed: new rows, changed rows, and rows a rule deleted. */
const KEEP_MS = 30 * 86_400_000

/**
 * Drops what only undo and history kept, once it is a month old: change records and shopping lines
 * taken off the list. Every call reads every row, so without this a Buna slows and in time reaches
 * Convex's per-call read limit.
 */
function prune(world: World): void {
	const cutoff = Date.now() - KEEP_MS
	for (const row of world.db.all("changeRows"))
		if (Number(row._creationTime) < cutoff) world.db.delete(row._id)
	for (const row of world.db.all("shoppingItems"))
		if (typeof row.archivedAt === "number" && row.archivedAt < cutoff) world.db.delete(row._id)
}

export async function saveWorld(ctx: MutationCtx, world: World): Promise<void> {
	prune(world)
	const seen = new Set<string>()
	for (const [table, rows] of world.tables) {
		if (NEVER_STORED.has(table)) continue
		for (const [key, doc] of rows) {
			if (key.endsWith(VIRTUAL)) continue
			seen.add(key)
			const json = JSON.stringify(doc)
			const before = world.loaded.get(key)
			if (!before) await ctx.db.insert("rows", { key, table, json })
			else if (before[1] !== json) await ctx.db.patch(before[0], { json })
		}
	}
	for (const [key, [id]] of world.loaded) if (!seen.has(key)) await ctx.db.delete(id)
}

/** A value Convex can send: what JSON keeps (no undefined, no class instances). */
export const plain = (value: unknown): unknown =>
	value === undefined ? null : JSON.parse(JSON.stringify(value))
