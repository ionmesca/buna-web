// The home as the app's rules see it: the stored rows of the tables a call touches, loaded into
// memory behind the same small database the web app's demo mode uses (src/backend/fake/db.ts). A
// function loads the world, runs one rule on it, and a mutation then writes back only the rows that
// changed.
//
// A table is read only once a rule reaches for it, and a row read by id only that row. The rules are
// synchronous, so reaching for rows that aren't loaded throws, and `retrying` runs the whole function
// again with them loaded first. A call then reads only what it uses (the plan doesn't read the whole
// library), and Convex re-runs an open query only when those rows change.
import type { FakeDb, FakeDoc } from "../../../src/backend/fake/db"
import type { Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { toStored, withPictures } from "./pictures"

/** Rows the rules read but this backend never stores: who is asking, and "no assistant here". */
const VIRTUAL = "_virtual"

/** Tables whose rows are never written: the demo's sign-up keeps a password there. */
const NEVER_STORED = new Set(["authAccounts", "fakeSession"])

/**
 * Thrown when a rule reaches for rows this call hasn't loaded: a whole table, or (from `get`) one row
 * of it. `retrying` loads them and runs again.
 */
export class NotLoaded extends Error {
	constructor(
		readonly table: string,
		readonly key?: string,
	) {
		super(key ? `Row ${key} is not loaded` : `Table ${table} is not loaded`)
	}
}

type Row = { _id: Id<"rows">; key: string; table: string; json: string }

/**
 * Per call (one Convex ctx): the tables and single rows an earlier attempt reached for, and what each
 * read answered, so a run again doesn't read them again.
 */
interface Wanted {
	tables: Set<string>
	keys: Set<string>
	read: Map<string, Row[]>
}
const wanted = new WeakMap<object, Wanted>()
const wantedBy = (ctx: object): Wanted => {
	const want = wanted.get(ctx) ?? { tables: new Set(), keys: new Set(), read: new Map() }
	wanted.set(ctx, want)
	return want
}

/** Rows of one table read by id before a call reads the whole table instead. */
const ROWS_BEFORE_TABLE = 3

/**
 * Runs a Convex handler's body until no rule reaches for rows it didn't load, loading what each
 * attempt reached for. Everything before saveWorld only reads, and saveWorld never reaches for new
 * rows, so a run that throws wrote nothing and can start again.
 */
export async function retrying<Out>(ctx: object, run: () => Promise<Out>): Promise<Out> {
	for (;;) {
		try {
			return await run()
		} catch (error) {
			if (!(error instanceof NotLoaded)) throw error
			const want = wantedBy(ctx)
			// Each row read by id costs a run again: from the fourth in one table, read the table.
			const byId = [...want.keys].filter((key) => tableOfKey(key) === error.table).length
			const whole = !error.key || byId >= ROWS_BEFORE_TABLE
			const set = whole ? want.tables : want.keys
			const name = whole ? error.table : (error.key as string)
			if (set.has(name)) throw error
			set.add(name)
		}
	}
}

export interface World {
	db: FakeDb
	/** The rows as loaded: key → [row id, JSON], to tell what a rule changed. */
	loaded: Map<string, [Id<"rows">, string]>
	tables: Map<string, Map<string, FakeDoc>>
	/** Whether this call read all of the table's stored rows. */
	isLoaded(table: string): boolean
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

function memoryDb(
	tables: Map<string, Map<string, FakeDoc>>,
	now: () => number,
	loaded: { table(table: string): boolean; row(key: string): boolean },
): FakeDb {
	const rowsOf = (id: string) => {
		const table = tableOfKey(id)
		// A row in memory was loaded or inserted by this call.
		if (!loaded.table(table) && !loaded.row(id) && !tables.get(table)?.has(id))
			throw new NotLoaded(table, id)
		return tables.get(table)
	}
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
			if (!loaded.table(table)) throw new NotLoaded(table)
			return [...(tables.get(table)?.values() ?? [])].map((doc) => structuredClone(doc))
		},
		snapshot: () => structuredClone(tables),
		restore(snapshot) {
			tables.clear()
			for (const [name, rows] of snapshot as typeof tables) tables.set(name, rows)
		},
	}
}

/**
 * Loads the tables and rows this call is known to reach for (with `all`, every table), then lays the
 * virtual rows over theirs. A virtual table is always loaded.
 */
export async function loadWorld(
	ctx: QueryCtx,
	virtual: Record<string, Record<string, unknown>>,
	options: { all?: boolean } = {},
): Promise<World> {
	const tables = new Map<string, Map<string, FakeDoc>>()
	const loaded = new Map<string, [Id<"rows">, string]>()
	const want = wantedBy(ctx)
	const names = new Set([...Object.keys(virtual), ...want.tables])
	const keys = new Set([...want.keys].filter((key) => !names.has(tableOfKey(key))))
	const once = async (name: string, read: () => Promise<Row[]>) => {
		const rows = want.read.get(name) ?? (await read())
		want.read.set(name, rows)
		return rows
	}
	const take = (row: Row) => {
		const rows = tables.get(row.table) ?? new Map<string, FakeDoc>()
		tables.set(row.table, rows)
		rows.set(row.key, withPictures(row.table, JSON.parse(row.json) as FakeDoc))
		loaded.set(row.key, [row._id, row.json])
	}
	if (options.all) for (const row of await ctx.db.query("rows").collect()) take(row)
	else {
		for (const table of names)
			for (const row of await once(`table:${table}`, () =>
				ctx.db
					.query("rows")
					.withIndex("by_table", (q) => q.eq("table", table))
					.collect(),
			))
				take(row)
		for (const key of keys)
			for (const row of await once(`key:${key}`, async () => {
				const one = await ctx.db
					.query("rows")
					.withIndex("by_key", (q) => q.eq("key", key))
					.unique()
				return one ? [one] : []
			}))
				take(row)
	}
	for (const [table, fields] of Object.entries(virtual)) {
		const key = `${table}${VIRTUAL}`
		const rows = new Map<string, FakeDoc>([[key, { ...fields, _id: key, _creationTime: 0 }]])
		for (const [id, doc] of tables.get(table) ?? []) rows.set(id, doc)
		tables.set(table, rows)
	}
	const isLoaded = options.all ? () => true : (table: string) => names.has(table)
	// A row asked for by id that doesn't exist counts as loaded: `get` answers null.
	const rowLoaded = (key: string) => keys.has(key)
	return {
		db: memoryDb(tables, Date.now, { table: isLoaded, row: rowLoaded }),
		loaded,
		tables,
		isLoaded,
	}
}

/** Whether a rule changed, added or deleted a row of this table since the world was loaded. */
export function changed(world: World, table: string): boolean {
	const rows = world.tables.get(table)
	if (!rows) return false
	for (const [key, doc] of rows)
		if (!key.endsWith(VIRTUAL) && world.loaded.get(key)?.[1] !== toStored(doc)) return true
	for (const key of world.loaded.keys())
		if (tableOfKey(key) === table && !rows.has(key)) return true
	return false
}

/** The rows of a table as they were loaded, before the rule ran. */
export const asLoaded = (world: World, table: string): FakeDoc[] =>
	[...world.loaded]
		.filter(([key]) => tableOfKey(key) === table)
		.map(([, [, json]]) => JSON.parse(json) as FakeDoc)

const KEEP_MS = 30 * 86_400_000

/**
 * Drops what only undo and history kept, once it is a month old: change records and shopping lines
 * taken off the list. A call reads every row of a table it touches, so without this a Buna slows
 * and in time reaches Convex's per-call read limit.
 */
function prune(world: World): void {
	const cutoff = Date.now() - KEEP_MS
	// Only what this call loaded: saving never reaches for a new table (see retrying).
	if (world.isLoaded("changeRows"))
		for (const row of world.db.all("changeRows"))
			if (Number(row._creationTime) < cutoff) world.db.delete(row._id)
	if (world.isLoaded("shoppingItems"))
		for (const row of world.db.all("shoppingItems"))
			if (typeof row.archivedAt === "number" && row.archivedAt < cutoff) world.db.delete(row._id)
}

/** Rows most writes add but never read, so old ones go here, a few per write: change records after a
 *  month, Activity's lines after a year. */
const KEPT_UNREAD = { changeRows: KEEP_MS, auditLog: 365 * 86_400_000 }

async function pruneUnread(ctx: MutationCtx, world: World): Promise<void> {
	for (const [table, keep] of Object.entries(KEPT_UNREAD)) {
		if (world.isLoaded(table)) continue
		const old = await ctx.db
			.query("rows")
			.withIndex("by_table", (q) => q.eq("table", table).lt("_creationTime", Date.now() - keep))
			.take(50)
		for (const row of old) await ctx.db.delete(row._id)
	}
}

/** Writes back what changed: new rows, changed rows, and rows a rule deleted. */
export async function saveWorld(ctx: MutationCtx, world: World): Promise<void> {
	prune(world)
	const seen = new Set<string>()
	for (const [table, rows] of world.tables) {
		if (NEVER_STORED.has(table)) continue
		for (const [key, doc] of rows) {
			if (key.endsWith(VIRTUAL)) continue
			seen.add(key)
			const json = toStored(doc)
			const before = world.loaded.get(key)
			if (!before) await ctx.db.insert("rows", { key, table, json })
			else if (before[1] !== json) await ctx.db.patch(before[0], { json })
		}
	}
	for (const [key, [id]] of world.loaded) if (!seen.has(key)) await ctx.db.delete(id)
	await pruneUnread(ctx, world)
}

/** A value Convex can send: what JSON keeps (no undefined, no class instances). */
export const plain = (value: unknown): unknown =>
	value === undefined ? null : JSON.parse(JSON.stringify(value))
