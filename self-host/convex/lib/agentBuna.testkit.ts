// A small Buna kept in memory for tests of an agent's calls, saved between calls as Convex would.
import { expect } from "vitest"
import type { FakeContext } from "../../../src/backend/fake/live-queries"
import about from "../../catalog/about.json"
import recipes from "../../catalog/recipes.json"
import type { MutationCtx } from "../_generated/server"
import { runTool, toolNamed, worldOfKey } from "./agentTools"
import { shelfOf } from "./bunaRecipes"
import type { About } from "./catalogAbout"
import { OFF_ROWS } from "./policy"
import type { RecipeInput } from "./recipeInput"
import { loadWorld, retrying, saveWorld, type World } from "./world"

export const SHELF = shelfOf(recipes as RecipeInput[], about as Record<string, About>)

interface Stored {
	_id: string
	key: string
	table: string
	json: string
	_creationTime: number
}

let rows: Stored[] = []
let ana = ""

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
export async function inBuna<Out>(work: (world: World) => Out, userId = "nobody"): Promise<Out> {
	const ctx = memory()
	const world = await loadWorld(ctx, { ...OFF_ROWS, fakeSession: { userId } }, { all: true })
	const out = work(world)
	await saveWorld(ctx, world)
	return out
}

export const app = <Out>(rule: (ctx: FakeContext, args: never) => unknown, args: object = {}) =>
	inBuna((world) => rule({ db: world.db, now: Date.now }, args as never) as Out, ana)

interface Said {
	isError: boolean
	text: string
	// biome-ignore lint/suspicious/noExplicitAny: each tool answers its own shape
	out: any
}

/** One tool call as agents.ts makes it; undefined when the key opens nothing. */
export async function call(
	name: string,
	args: object = {},
	hash = "full",
): Promise<Said | undefined> {
	const ctx = memory()
	return retrying(ctx, async () => {
		const found = await worldOfKey(ctx, hash)
		const tool = toolNamed(name)
		if (!found || !tool) return undefined
		const { answer, save } = runTool(found.world, found.key, tool, args, tool.shelf ? SHELF : [])
		if (save) await saveWorld(ctx, found.world)
		return { ...answer, out: answer.isError ? undefined : JSON.parse(answer.text) }
	})
}
export const ok = async (name: string, args: object = {}) => {
	const said = await call(name, args)
	expect(said, name).toMatchObject({ isError: false })
	return said?.out
}

/** Everything stored, to tell that nothing changed. */
export const stored = () => JSON.stringify(rows)

/** A fresh Buna: Ana, her household, and a key of each kind. Answers Ana's id. */
export async function freshBuna(): Promise<string> {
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
	return ana
}

export const day = (ahead: number) =>
	new Date(Date.now() + ahead * 86_400_000).toISOString().slice(0, 10)
