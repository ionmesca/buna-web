import { expect, test } from "vitest"
import { besideItsList } from "./beside-its-list"

const at = (pathname: string, search: Record<string, unknown> = {}) => ({ pathname, search })

test.each([
	["a link from outside", at("/recipes/r1"), undefined, "/library", { read: "r1" }],
	[
		"with servings",
		at("/recipes/r1", { servings: 3 }),
		undefined,
		"/library",
		{ read: "r1", servings: 3 },
	],
	["from another page", at("/recipes/r1"), at("/settings"), "/library", { read: "r1" }],
	[
		"over the shopping it is for",
		at("/recipes/r1"),
		at("/shopping", { group: "recipe", sheet: "add-item" }),
		"/shopping",
		{ group: "recipe", read: "r1" },
	],
	[
		"over a searched Library with Ask and a sheet open",
		at("/recipes/r1"),
		at("/library", { q: "soup", ask: "1", sheet: "import", read: "r2", servings: 6 }),
		"/library",
		{ q: "soup", read: "r1" },
	],
	[
		"in a collection",
		at("/recipes/r1"),
		at("/library/collections/c1"),
		"/library/collections/c1",
		{ read: "r1" },
	],
	[
		"from Activity",
		at("/recipes/r1"),
		at("/library/activity", { tab: "agents" }),
		"/library/activity",
		{ tab: "agents", read: "r1" },
	],
	[
		"a planned meal",
		at("/recipes/r1", { slot: "s1", dish: "d1" }),
		at("/library"),
		"/plan",
		{ read: "s1:d1", of: "r1" },
	],
	[
		"a planned meal, in the Plan's history",
		at("/recipes/r1", { slot: "s1" }),
		at("/plan", { tab: "history", meal: "s1" }),
		"/plan",
		{ tab: "history", read: "s1", of: "r1" },
	],
])("on the desktop a recipe opens beside its list: %s", (_, to, here, list, search) => {
	expect(besideItsList(to, here)).toEqual({ to: list, search })
})

test.each([
	"/recipes/r1/cook",
	"/recipes/r1/done",
	"/recipes/r1/edit",
	"/recipes/new",
	"/library",
	"/recipes",
	"/recipes/50%",
])("%s is no recipe's own address", (path) => expect(besideItsList(at(path))).toBeNull())
