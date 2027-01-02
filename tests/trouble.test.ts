// What leaves the browser when the app breaks: kinds, places in our own files and screens, never the
// words of an error, and nothing at all from a build that didn't ask for it.
import { readFileSync } from "node:fs"
import { createContext, runInContext } from "node:vm"
import { afterEach, describe, expect, it, vi } from "vitest"
import { troubleTags } from "../scripts/lib/trouble-tag.ts"
import { toUserFacingError } from "../src/backend/errors.ts"
import vercel from "../vercel.json" with { type: "json" }

const SCRIPT = readFileSync("public/trouble.js", "utf8")
const APP = "https://app.test"

/** A browser just real enough to run the file in, with a page at `path`. */
function openPage(path = "/plan") {
	const listeners: Record<string, (event: unknown) => void> = {}
	const timers: Array<() => void> = []
	const root = { childElementCount: 1 }
	const told: Array<Record<string, unknown>> = []
	const window: Record<string, unknown> = {
		document: {
			currentScript: { dataset: { to: "https://backend.test/web/trouble" } },
			getElementById: () => root,
		},
		location: { origin: APP, pathname: path },
		addEventListener: (type: string, run: (event: unknown) => void) => {
			listeners[type] = run
		},
		setTimeout: (run: () => void) => timers.push(run),
		fetch: async (_to: string, { body }: { body: string }) => void told.push(JSON.parse(body)),
	}
	window.window = window
	runInContext(SCRIPT, createContext(window))
	return {
		root,
		told,
		caught: window.bunaTrouble as NonNullable<typeof globalThis.bunaTrouble>,
		/** Something the page hears of, and everything it put off meanwhile. */
		hears(type: string, event: unknown = {}) {
			listeners[type]?.(event)
			for (const run of timers.splice(0)) run()
		},
	}
}

function errorAt(message: string, ...places: string[]) {
	const error = new TypeError(message)
	error.stack = [`TypeError: ${message}`, ...places.map((place) => `    at x (${place})`)].join(
		"\n",
	)
	return error
}
const COOK = `${APP}/assets/recipes._recipeId.cook-BDrbouYl.js:1:2345`

describe("what the page sends when something breaks", () => {
	it("says the kind, the place and the screen, and none of the error's own words", () => {
		const page = openPage("/recipes/k57abcdef/cook")
		const error = errorAt("Cannot read properties of undefined (reading 'Anna's soup')", COOK)
		page.hears("error", { error })
		expect(page.told).toEqual([
			{
				how: "quiet",
				name: "TypeError",
				what: "read-of-undefined",
				at: ["recipes._recipeId.cook-BDrbouYl.js:1:2345"],
				screen: "/recipes/$/cook",
			},
		])
	})

	it("leaves out what it doesn't know, rather than quoting it", () => {
		const page = openPage("/shopping/share-token")
		page.caught("said", errorAt("No list called Anna's pills", COOK))
		page.caught(
			"said",
			errorAt("[CONVEX Q(plan:range)] [Request ID: 1] Server Error: Anna"),
			undefined,
		)
		page.caught("page", new Error("Minified React error #185; visit https://react.dev/185"))
		expect(page.told.map(({ what }) => what)).toEqual([undefined, "plan:range", "react-185"])
		expect(JSON.stringify(page.told)).not.toMatch(/Anna|pills|token|visit/)
	})

	it("hears each engine's words for the same fault", () => {
		const page = openPage()
		for (const words of [
			"undefined is not an object (evaluating 'a.b')",
			'can\'t access property "b", a is undefined',
			"Importing a module script failed.",
			"The object can not be found here.",
		])
			page.caught("said", errorAt(words))
		expect(page.told.map(({ what }) => what)).toEqual([
			"read-of-undefined",
			"file-not-loaded",
			"page-changed",
		])
	})

	it("keeps quiet about extensions, lost connections and what was called off", () => {
		const page = openPage()
		page.hears("error", {
			error: errorAt("x is not a function", "chrome-extension://abc/a.js:1:2"),
		})
		page.hears("error", { message: "Script error.", filename: "", lineno: 0, colno: 0 })
		page.hears("unhandledrejection", { reason: errorAt("Failed to fetch", COOK) })
		page.hears("unhandledrejection", { reason: undefined })
		page.caught("said", Object.assign(new Error("stopped"), { name: "AbortError" }))
		expect(page.told).toEqual([])
	})

	it("says a fault once, and no more than ten in a visit", () => {
		const page = openPage()
		for (let at = 0; at < 40; at++)
			page.caught("said", errorAt("x is not a function", `${APP}/assets/app-x.js:1:${at >> 1}`))
		expect(page.told).toHaveLength(10)
	})
})

describe("a page with nothing on it", () => {
	it("is told of with the error that emptied it, and not again", () => {
		const page = openPage()
		page.root.childElementCount = 0
		const syntax = {
			message: "Unexpected token",
			filename: `${APP}/assets/app-x.js`,
			lineno: 1,
			colno: 9,
		}
		page.hears("error", syntax)
		page.hears("load")
		expect(page.told).toEqual([
			{ how: "blank", name: "Error", at: ["app-x.js:1:9"], screen: "/plan" },
		])
	})

	it("is told of when no error says why", () => {
		const page = openPage("/")
		page.root.childElementCount = 0
		page.hears("load")
		expect(page.told).toEqual([{ how: "blank", name: "NothingDrawn", at: [], screen: "/" }])
		const fine = openPage()
		fine.hears("load")
		expect(fine.told).toEqual([])
	})
})

describe("which faults the app passes on", () => {
	afterEach(() => vi.unstubAllGlobals())

	it("those it calls its own, not a refusal or a lost connection", async () => {
		const { ConvexError } = await import("convex/values")
		const heard = vi.fn()
		vi.stubGlobal("bunaTrouble", heard)
		toUserFacingError(new ConvexError({ code: "name_conflict", message: "That name is taken." }))
		toUserFacingError(new TypeError("Failed to fetch"))
		toUserFacingError(new Error("Connection lost while action was in flight"))
		expect(heard).not.toHaveBeenCalled()
		const ours = [
			new Error("[CONVEX Q(plan:range)] Server Error"),
			new TypeError("x is not a function"),
		]
		for (const error of ours) toUserFacingError(error)
		expect(heard.mock.calls).toEqual(ours.map((error) => ["said", error]))
	})
})

describe("which builds load it", () => {
	const hosted = { VITE_BUNA_TROUBLE: "on", VITE_CONVEX_URL: "https://example.convex.cloud" }

	it("one that asks, and it writes to that build's own backend", () => {
		expect(troubleTags(hosted)[0]?.attrs?.["data-to"]).toBe(
			"https://example.convex.site/web/trouble",
		)
		expect(vercel.buildCommand).toContain("VITE_BUNA_TROUBLE=on ")
	})

	it("no other", () => {
		expect(troubleTags({ ...hosted, VITE_BUNA_TROUBLE: "off" })).toEqual([])
		expect(troubleTags({ VITE_CONVEX_URL: hosted.VITE_CONVEX_URL })).toEqual([])
		expect(troubleTags({ VITE_BUNA_TROUBLE: "on" })).toEqual([])
		expect(readFileSync("index.html", "utf8")).not.toContain("trouble")
	})
})

it("knows every word in the app's addresses", () => {
	const paths = readFileSync("src/routeTree.gen.ts", "utf8").matchAll(/fullPath: ["']([^"']+)/g)
	const words = new Set([...paths].flatMap(([, path = ""]) => path.split("/")))
	const known = SCRIPT.match(/"(activity [^"]+)"/)?.[1]?.split(" ")
	expect([...words].filter((word) => word && !word.startsWith("$")).sort()).toEqual(known)
})
