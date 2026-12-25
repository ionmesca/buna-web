// The self-hosted backend's own rules: the recipe format agents write, adding and finding recipes,
// invite links nobody can guess, and the check on link secrets. The app's rules it hosts are tested
// where they live, in src/backend/fake.
import { describe, expect, it } from "vitest"
import { createFakeDb } from "../../../src/backend/fake/db"
import type { FakeContext } from "../../../src/backend/fake/live-queries"
import { extraHandlers } from "./extra"
import { bringsSecret, PUBLIC, PUBLIC_SECRETS, reachesProtectedRow } from "./policy"
import { recipeRow } from "./recipeInput"

function household(): FakeContext {
	const db = createFakeDb(() => 1_000)
	const userId = db.insert("users", { name: "Ana", email: "ana@example.com" })
	const householdId = db.insert("households", { name: "Ana's household" })
	db.insert("householdMembers", { householdId, userId, role: "owner", isDefault: true })
	db.insert("fakeSession", { userId })
	return { db, now: () => 1_000 }
}

const run = (ctx: FakeContext, name: string, args: unknown) =>
	(extraHandlers[name] as (ctx: FakeContext, args: unknown) => unknown)(ctx, args)

describe("recipe rows", () => {
	it("links a step to the ingredients it uses and gives it a timer", () => {
		const row = recipeRow({
			title: "Dal",
			ingredients: ["200 g red lentils", "1 onion"],
			steps: [{ text: "Simmer the lentils.", uses: ["lentils"], minutes: 20 }, "Serve."],
		})
		expect(row.steps[0]).toMatchObject({
			ingredientIndices: [0],
			timers: [{ durationMinutes: 20 }],
		})
		expect(row.steps[1]).toMatchObject({ ingredientIndices: [], timers: [] })
	})

	it("keeps every timer a step has, and links by the words of the line too", () => {
		const row = recipeRow({
			title: "Pasta bake",
			ingredients: [
				{ line: "1.4 kg boneless beef chuck, cubed", name: "beef chuck", amount: 1.4, unit: "kg" },
			],
			steps: [
				{
					text: "Bake covered, then uncovered.",
					uses: ["boneless beef"],
					timers: [{ label: "Covered", minutes: 20 }, { minutes: 15 }],
				},
			],
		})
		expect(row.steps[0]).toMatchObject({
			ingredientIndices: [0],
			timers: [
				{ id: "step-0-0", label: "Covered", durationMinutes: 20 },
				{ id: "step-0-1", label: "Bake covered, then uncovered.", durationMinutes: 15 },
			],
		})
	})

	it("adds prep and cook into a total when none is given", () => {
		expect(
			recipeRow({ title: "Dal", ingredients: [], steps: [], times: { prep: 10, cook: 30 } }).times,
		).toEqual({ prep: 10, cook: 30, total: 40 })
	})

	it("refuses a recipe without a title or with an empty step", () => {
		expect(() => recipeRow({ title: " ", ingredients: [], steps: [] })).toThrow()
		expect(() => recipeRow({ title: "Dal", ingredients: [], steps: [""] })).toThrow()
	})
})

describe("adding and finding recipes", () => {
	it("gives each recipe a free slug and finds it by an ingredient", () => {
		const ctx = household()
		const input = { title: "Red lentil dal", ingredients: ["200 g red lentils"], steps: ["Cook."] }
		expect(run(ctx, "recipes:create", input)).toMatchObject({ slug: "red-lentil-dal" })
		expect(run(ctx, "recipes:create", input)).toMatchObject({ slug: "red-lentil-dal-2" })
		const hits = run(ctx, "recipes:search", { query: "lentils" }) as Array<{ title: string }>
		expect(hits.map((hit) => hit.title)).toEqual(["Red lentil dal", "Red lentil dal"])
		expect(run(ctx, "recipes:search", { query: "chicken" })).toEqual([])
	})
})

describe("shopping lines", () => {
	it("go to their aisle, unless the app names one", () => {
		const ctx = household()
		const listId = ctx.db.insert("shoppingLists", { status: "active" })
		run(ctx, "shoppingItems:addItem", { listId, name: "½ kg carrots" })
		run(ctx, "shoppingItems:addItem", { listId, name: "Oat milk", category: "beverages" })
		const lines = ctx.db.all("shoppingItems").map((row) => [row.name, row.category])
		expect(lines).toEqual([
			["½ kg carrots", "produce"],
			["Oat milk", "beverages"],
		])
	})
})

describe("invite links", () => {
	it("are random, and the public details find the invite by them", () => {
		const ctx = household()
		const householdId = ctx.db.all("households")[0]._id
		const a = run(ctx, "householdInvites:createInvite", { householdId, role: "member" }) as {
			token: string
		}
		const b = run(ctx, "householdInvites:createInvite", { householdId, role: "member" }) as {
			token: string
		}
		expect(a.token).toMatch(/^invite_[0-9a-f]{32}$/)
		expect(a.token).not.toBe(b.token)
		expect(run(ctx, "householdInvites:getInviteDetails", { token: a.token })).toMatchObject({
			householdName: "Ana's household",
			inviterName: "Ana",
			status: "pending",
		})
	})
})

describe("link secrets", () => {
	it("every rule found by a secret is public, and asks for a real one", () => {
		for (const name of Object.keys(PUBLIC_SECRETS)) {
			expect(PUBLIC.has(name)).toBe(true)
			expect(bringsSecret(name, {})).toBe(false)
			expect(bringsSecret(name, { [PUBLIC_SECRETS[name]]: "short" })).toBe(false)
			expect(bringsSecret(name, { [PUBLIC_SECRETS[name]]: "x".repeat(32) })).toBe(true)
		}
	})

	it("leaves other rules alone", () => {
		expect(bringsSecret("recipes:list", {})).toBe(true)
	})
})

describe("protected rows", () => {
	it("refuses an account or the claim passed where a recipe belongs", () => {
		expect(reachesProtectedRow({ id: "users_123" })).toBe(true)
		expect(reachesProtectedRow({ id: "instanceClaim_123" })).toBe(true)
		expect(reachesProtectedRow({ ids: ["recipes_1", "householdMembers_2"] })).toBe(true)
		expect(reachesProtectedRow({ slot: { recipeId: "users_9" } })).toBe(true)
	})

	it("lets the arguments meant for them through", () => {
		expect(reachesProtectedRow({ householdId: "households_1", userId: "users_2" })).toBe(false)
		expect(reachesProtectedRow({ id: "recipes_1", name: "users of salt" })).toBe(false)
	})
})

describe("protected rows in keys", () => {
	it("checks object keys too, and lets choices be keyed by household", () => {
		expect(reachesProtectedRow({ choices: { users_123: "purge" } })).toBe(true)
		expect(reachesProtectedRow({ choices: { households_123: "handoff" } })).toBe(false)
	})
})
