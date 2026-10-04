// Links the backend hands us (plan 1.7): ids become in-app routes; heybuna.com paths we know are
// rewritten to this app; other web links open outside, safely; anything else is plain text.
import { readFileSync } from "node:fs"
import { afterEach, expect, test, vi } from "vitest"
import { type ChatEvent, createChatStreamParser } from "./chat-stream"
import { linkFor, resolveHref } from "./links"

function goldenEvents(name: string): ChatEvent[] {
	const events: ChatEvent[] = []
	const parser = createChatStreamParser((event) => events.push(event))
	parser.push(readFileSync(new URL(`../../fixtures/sse/${name}.sse`, import.meta.url), "utf8"))
	parser.end()
	return events
}

test("a recommendation card links to its recipe by id, not to heybuna.com", () => {
	const card = goldenEvents("recommendationTurn").find((e) => e.type === "result")
	if (card?.type !== "result") throw new Error("no card in the fixture")
	expect(card.result.appUrl).toBe("https://heybuna.com/recipes/lentil-curry")
	expect(linkFor(card.result)).toEqual({ kind: "internal", to: "/recipes/recipes_lentil" })
	expect(linkFor({ recipeSlug: "lentil-curry", appUrl: card.result.appUrl })).toEqual({
		kind: "internal",
		to: "/recipes/lentil-curry",
	})
})

test("a plan change links to its meal on Plan, with the dish when there is one", () => {
	const change = goldenEvents("planMealTurn").find((e) => e.type === "change")
	if (change?.type !== "change") throw new Error("no change in the fixture")
	expect(linkFor(change.change)).toEqual({ kind: "internal", to: "/plan?meal=slot_fixture_1" })
	expect(linkFor({ slotId: "slot_1", dishId: "dish_2" })).toEqual({
		kind: "internal",
		to: "/plan?meal=slot_1%3Adish_2",
	})
})

test("heybuna.com paths we know are rewritten to this app, including a configured app URL", () => {
	expect(resolveHref("https://heybuna.com/recipes/lentil-curry")).toEqual({
		kind: "internal",
		to: "/recipes/lentil-curry",
	})
	expect(resolveHref("https://www.heybuna.com/plan")).toEqual({ kind: "internal", to: "/plan" })
	expect(resolveHref("https://heybuna.com/shopping?x=1")).toEqual({
		kind: "internal",
		to: "/shopping?x=1",
	})
	expect(resolveHref("/library")).toEqual({ kind: "internal", to: "/library" })
	expect(
		resolveHref("https://buna.example.com/recipes/soup", {
			appOrigins: ["https://buna.example.com"],
		}),
	).toEqual({ kind: "internal", to: "/recipes/soup" })
})

test("other web links open outside without passing our window or referrer", () => {
	expect(resolveHref("https://www.bbcgoodfood.com/recipes/lentil-curry")).toEqual({
		kind: "external",
		href: "https://www.bbcgoodfood.com/recipes/lentil-curry",
		rel: "noopener noreferrer",
		target: "_blank",
	})
	expect(resolveHref("https://heybuna.com/pricing")).toMatchObject({ kind: "external" })
	expect(resolveHref("https://heybuna.com/recipes/%E0")).toMatchObject({ kind: "external" })
})

test("script, data and file links, look-alike hosts and unknown app paths render as plain text", () => {
	for (const href of [
		"javascript:alert(1)",
		"JaVaScRiPt:alert(1)",
		"data:text/html,<b>x</b>",
		"vbscript:msgbox",
		"file:///etc/passwd",
		"https://xn--hybuna-1ta.com/recipes/x",
		"https://heybuna.com.evil.example/recipes/x",
		"/settings/keys",
		"not a url",
	])
		expect(resolveHref(href), href).toEqual({ kind: "inert", text: href })
})

afterEach(() => vi.unstubAllGlobals())

test("links to the current app origin stay in the app without configuration", () => {
	vi.stubGlobal("window", { location: { origin: "https://app.heybuna.com" } })
	expect(resolveHref("https://app.heybuna.com/recipes/lentil-curry")).toEqual({
		kind: "internal",
		to: "/recipes/lentil-curry",
	})
	expect(resolveHref("https://heybuna.com.evil.example/recipes/lentil-curry")).toMatchObject({
		kind: "inert",
	})
})

test("legacy Library and Chat links open their current rooms", () => {
	expect(resolveHref("https://heybuna.com/recipes")).toEqual({ kind: "internal", to: "/library" })
	expect(resolveHref("/agent")).toEqual({ kind: "internal", to: "/chat" })
	expect(resolveHref("/chat")).toEqual({ kind: "internal", to: "/chat" })
})

test("recipe links keep cooking addresses and the query and anchor a person follows", () => {
	expect(
		resolveHref("https://heybuna.com/recipes/lentil-curry/cook?step=2&servings=4#ingredients"),
	).toEqual({ kind: "internal", to: "/recipes/lentil-curry/cook?step=2&servings=4#ingredients" })
	expect(resolveHref("/recipes/lentil-curry/done?slot=s1&dish=d2")).toEqual({
		kind: "internal",
		to: "/recipes/lentil-curry/done?slot=s1&dish=d2",
	})
	expect(resolveHref("/recipes/lentil-curry?servings=6&from=chat")).toEqual({
		kind: "internal",
		to: "/recipes/lentil-curry?servings=6&from=chat",
	})
})
