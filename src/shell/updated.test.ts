// A tab left open across a deploy: a navigation whose code is gone reloads into the new version and
// runs again there once its screen draws; anything else, or a second miss right after a reload,
// keeps the screen and says Buna has been updated.
import { expect, test } from "vitest"
import { z } from "zod"
import { type ActionDef, createRegistry, createRunner, defineAction } from "@/actions"
import { createFakeBackend } from "@/backend/fake"
import { createScreenContext } from "@/context"
import { createUpdateHost } from "./updated"

const GONE = () => Promise.reject(new TypeError("Failed to fetch dynamically imported module"))

function memoryStorage(): Storage {
	const map = new Map<string, string>()
	return {
		get length() {
			return map.size
		},
		clear: () => map.clear(),
		getItem: (key) => map.get(key) ?? null,
		key: (index) => [...map.keys()][index] ?? null,
		removeItem: (key) => void map.delete(key),
		setItem: (key, value) => void map.set(key, value),
	}
}

function openCook(load: ActionDef["load"]) {
	return defineAction({
		name: "start_cook",
		title: "Start cooking",
		description: "Use when testing.",
		phase: "cook",
		input: z.object({ recipeId: z.string() }).strict(),
		effect: "navigate",
		risk: "read",
		confirm: "none",
		idempotent: "natural",
		available: ({ screen }) => screen.read().data.read !== undefined,
		load,
	})
}

const addToList = defineAction({
	name: "add_to_list",
	title: "Add to list",
	description: "Use when testing.",
	phase: "shop",
	input: z.object({ name: z.string() }).strict(),
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	load: GONE,
})

/** One page load: a runner over these actions, with the update host on a shared storage. */
function pageLoad(storage: Storage, clock: { now: number }, load: ActionDef["load"]) {
	const said: string[] = []
	const reloads: string[] = []
	const went: string[] = []
	const host = createUpdateHost({
		announce: () => said.push("Buna has been updated"),
		reload: () => reloads.push("reload"),
		storage: () => storage,
		now: () => clock.now,
		online: () => true,
	})
	const screen = createScreenContext()
	const runner = createRunner({
		registry: createRegistry([openCook(load), addToList]),
		client: createFakeBackend().client,
		screen,
		navigate: (to) => went.push(to),
		updated: host.updated,
	})
	return { host, screen, runner, said, reloads, went }
}

const cookLoads: ActionDef["load"] = async () => ({
	default: {
		run: async (ctx, input) => {
			ctx.navigate(`/recipes/${String(input.recipeId)}/cook`)
			return { ok: true, summary: "Cooking" }
		},
	},
})

test("Cook pressed on a stale tab reloads, then opens Cook once the Read page draws", async () => {
	const storage = memoryStorage()
	const clock = { now: 1_000_000 }
	const stale = pageLoad(storage, clock, GONE)
	stale.screen.publish("read", { phase: "cook", value: { recipeId: "r1" } })
	const result = await stale.runner.run("start_cook", { recipeId: "r1" }, { source: "pointer" })
	expect(result).toMatchObject({ ok: false, code: "app_updated", outcome: "not_sent" })
	expect(stale.reloads).toEqual(["reload"])
	expect(stale.said).toEqual([])

	clock.now += 2_000
	const fresh = pageLoad(storage, clock, cookLoads)
	fresh.host.resume(fresh.runner, fresh.screen)
	expect(fresh.went).toEqual([])
	fresh.screen.publish("read", { phase: "cook", value: { recipeId: "r1" } })
	await expect.poll(() => fresh.went).toEqual(["/recipes/r1/cook"])

	// Taken once: a later page load does not open Cook again.
	const later = pageLoad(storage, clock, cookLoads)
	later.screen.publish("read", { phase: "cook", value: { recipeId: "r1" } })
	later.host.resume(later.runner, later.screen)
	await Promise.resolve()
	expect(later.went).toEqual([])
})

test("a write keeps the screen and says Buna has been updated; so does a miss right after a reload", async () => {
	const storage = memoryStorage()
	const clock = { now: 1_000_000 }
	const page = pageLoad(storage, clock, GONE)
	await page.runner.run("add_to_list", { name: "limes" }, { source: "pointer" })
	expect(page.reloads).toEqual([])
	expect(page.said).toEqual(["Buna has been updated"])

	page.screen.publish("read", { phase: "cook", value: { recipeId: "r1" } })
	await page.runner.run("start_cook", { recipeId: "r1" }, { source: "pointer" })
	expect(page.reloads).toEqual(["reload"])

	clock.now += 2_000
	const again = pageLoad(storage, clock, GONE)
	again.host.resume(again.runner, again.screen)
	again.screen.publish("read", { phase: "cook", value: { recipeId: "r1" } })
	await expect.poll(() => again.said).toEqual(["Buna has been updated"])
	expect(again.reloads).toEqual([])
})

test("an agent's navigation is not replayed after a reload; it is told instead", async () => {
	const page = pageLoad(memoryStorage(), { now: 1 }, GONE)
	page.screen.publish("read", { phase: "cook", value: { recipeId: "r1" } })
	await page.runner.run("start_cook", { recipeId: "r1" }, { source: "webmcp" })
	expect(page.reloads).toEqual([])
	expect(page.said).toEqual(["Buna has been updated"])
})
