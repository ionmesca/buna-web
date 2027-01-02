// The cooks that were put down: the last one first, none while it is on screen, kept through a reload,
// gone when another tab finishes them, and never an address that leads anywhere but to a recipe.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import type { CookInHand } from "./cook-in-hand"

const KEY = "buna.cook.inhand"
const soup: CookInHand = {
	key: "buna.cook.meal.s1",
	href: "/recipes/soup/cook?slot=s1&dish=d1",
	title: "Soup",
	recipeId: "soup",
	slotId: "s1",
	dishId: "d1",
	by: "ana",
}
const cake: CookInHand = {
	key: "buna.cook.recipe.cake",
	href: "/recipes/cake/cook",
	title: "Cake",
	recipeId: "cake",
	by: "ana",
}

let kept: Map<string, string>
let tabs: Array<(event: { key: string | null }) => void>

beforeEach(() => {
	kept = new Map()
	tabs = []
	vi.stubGlobal("localStorage", {
		getItem: (key: string) => kept.get(key) ?? null,
		setItem: (key: string, value: string) => void kept.set(key, value),
		removeItem: (key: string) => void kept.delete(key),
	})
	vi.stubGlobal("window", {
		addEventListener: (_: string, listener: (typeof tabs)[number]) => void tabs.push(listener),
		removeEventListener: () => {
			tabs = []
		},
	})
	vi.resetModules()
})
afterEach(() => void vi.unstubAllGlobals())

const load = async () => (await import("./cook-in-hand")).cooksInHand
const titles = (cooks: readonly CookInHand[]) => cooks.map((cook) => cook.title)

describe("cooks in hand", () => {
	test("the last one put down is first, and a reload finds them again", async () => {
		const cooks = await load()
		cooks.keep(soup)
		cooks.keep(cake)
		expect(titles(cooks.get())).toEqual(["Cake", "Soup"])
		cooks.keep(soup)
		expect(titles(cooks.get())).toEqual(["Soup", "Cake"])
		vi.resetModules()
		expect(titles((await load()).get())).toEqual(["Soup", "Cake"])
	})

	test("the one on screen is not in hand, until it is left", async () => {
		const cooks = await load()
		const leave = cooks.show(soup.key)
		cooks.keep(soup)
		expect(cooks.get()).toEqual([])
		leave()
		expect(titles(cooks.get())).toEqual(["Soup"])
	})

	test("the next cook's screen is not undone by the one before it leaving", async () => {
		const cooks = await load()
		const leaveSoup = cooks.show(soup.key)
		cooks.keep(soup)
		cooks.keep(cake)
		cooks.show(cake.key)
		leaveSoup()
		expect(titles(cooks.get())).toEqual(["Soup"])
	})

	test("dropping the last leaves nothing behind, and keeping the same again tells no one", async () => {
		const cooks = await load()
		const heard = vi.fn()
		cooks.subscribe(heard)
		cooks.keep(soup)
		cooks.keep({ ...soup })
		expect(heard).toHaveBeenCalledTimes(1)
		cooks.drop(soup.key)
		cooks.drop(soup.key)
		expect(heard).toHaveBeenCalledTimes(2)
		expect(kept.has(KEY)).toBe(false)
	})

	test("finished in another tab, it is over here too", async () => {
		const cooks = await load()
		cooks.subscribe(() => {})
		cooks.keep(soup)
		kept.delete(KEY)
		for (const tab of tabs) tab({ key: "something else" })
		expect(titles(cooks.get())).toEqual(["Soup"])
		for (const tab of tabs) tab({ key: KEY })
		expect(cooks.get()).toEqual([])
	})

	test("junk, and an address that is no recipe's, are not offered", async () => {
		for (const raw of [
			"{nope",
			"{}",
			JSON.stringify([null, { ...soup, href: "https://evil.example" }]),
		]) {
			kept.set(KEY, raw)
			vi.resetModules()
			expect((await load()).get()).toEqual([])
		}
	})
})
