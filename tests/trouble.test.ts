// What leaves the browser when the app breaks: kinds, places in our own files and screens, never the
// words of an error, and nothing at all from a build that didn't ask for it.
import { readFileSync } from "node:fs"
import { createContext, runInContext } from "node:vm"
import { afterEach, describe, expect, it, vi } from "vitest"
import { troubleTags } from "../scripts/lib/trouble-tag.ts"
import { authAnswerFrom } from "../src/backend/auth-answers.ts"
import { toUserFacingError } from "../src/backend/errors.ts"
import vercel from "../vercel.json" with { type: "json" }

const SCRIPT = readFileSync("public/trouble.js", "utf8")
const APP = "https://app.test"

/** A browser just real enough to run the file in, with a page at `path`. */
function openPage(path = "/plan", config?: object, children = 1) {
	const listeners: Record<string, (event: unknown) => void> = {}
	const timers: Array<() => void> = []
	const root = { childElementCount: children }
	const told: Array<Record<string, unknown>> = []
	let changed = () => {}
	const window: Record<string, unknown> = {
		BUNA_CONFIG: config,
		document: {
			currentScript: { dataset: { to: "https://backend.test/web/trouble" } },
			getElementById: () => root,
			visibilityState: "hidden",
		},
		MutationObserver: class {
			constructor(run: (changes: unknown, self: unknown) => void) {
				changed = () => run([], this)
			}
			observe() {}
			disconnect() {}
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
		draws(count: number) {
			root.childElementCount = count
			changed()
		},
		/** Two things one right after the other, before anything they set off. */
		hearsBoth(first: [string, unknown], second: [string, unknown]) {
			for (const [type, event] of [first, second]) listeners[type]?.(event)
		},
		/** Something the page hears of, and what it does at once after. */
		hears(type: string, event: unknown = {}) {
			listeners[type]?.(event)
			for (const run of timers.splice(0)) run()
		},
		/** Ten seconds more. */
		waits() {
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
		page.caught("page", errorAt("x is not iterable"))
		expect(page.told).toHaveLength(11)
	})

	it("sends an error's name only when it is the name of a kind of error", () => {
		const page = openPage()
		page.caught("said", { name: "Anna's peanut allergy" })
		page.caught("page", Object.assign(new Error("x"), { name: "QuotaExceededError" }))
		page.caught("said", { name: "$ZodError" })
		expect(page.told.map(({ name }) => name)).toEqual(["Error", "QuotaExceededError", "ZodError"])
	})
})

describe("a page with nothing on it", () => {
	it("is told of with the error that emptied it, and not again", () => {
		const page = openPage("/plan", undefined, 0)
		const syntax = {
			message: "Unexpected token",
			filename: `${APP}/assets/app-x.js`,
			lineno: 1,
			colno: 9,
		}
		page.hears("error", syntax)
		expect(page.told).toEqual([])
		page.waits()
		page.hears("load")
		expect(page.told).toEqual([
			{ how: "blank", name: "Error", at: ["app-x.js:1:9"], screen: "/plan" },
		])
	})

	it("is not one that is still on its way", () => {
		const page = openPage("/plan", undefined, 0)
		page.hears("unhandledrejection", { reason: errorAt("x is not a function", COOK) })
		page.draws(1)
		page.waits()
		expect(page.told).toMatchObject([{ how: "quiet" }])
	})

	it("is told of at once when somebody leaves it", () => {
		const page = openPage("/plan", undefined, 0)
		page.hears("error", { error: errorAt("x is not a function", COOK) })
		page.hears("visibilitychange")
		expect(page.told).toMatchObject([{ how: "blank", what: "not-a-function" }])
	})

	it("is told of at once when a crash took away what was drawn", () => {
		const page = openPage("/plan", undefined, 0)
		page.draws(1)
		page.draws(0)
		page.hears("error", { error: errorAt("x is not a function", COOK) })
		expect(page.told).toMatchObject([{ how: "blank", what: "not-a-function" }])
	})

	it("is told of once, with its error, when the page finishes loading right after it", () => {
		const page = openPage("/plan", undefined, 0)
		page.hearsBoth(["error", { error: errorAt("x is not a function", COOK) }], ["load", {}])
		page.waits()
		page.waits()
		expect(page.told).toMatchObject([{ how: "blank", what: "not-a-function" }])
		expect(page.told).toHaveLength(1)
	})

	it("is told of when no error says why", () => {
		const page = openPage("/", undefined, 0)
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
		heard.mockClear()
		toUserFacingError(new ConvexError({ code: "not_ready" }))
		expect(heard.mock.calls).toEqual([["said", null, "code-not_ready"]])
	})

	it("and of a sign-in it has no better answer for, not of a wrong password", () => {
		const heard = vi.fn()
		vi.stubGlobal("bunaTrouble", heard)
		authAnswerFrom({ error: { status: 401 } })
		authAnswerFrom({ error: { status: 429 } })
		authAnswerFrom({ error: {} })
		expect(heard).not.toHaveBeenCalled()
		authAnswerFrom({ error: { status: 500 } })
		expect(heard.mock.calls).toEqual([["said", null, "code-auth_failed"]])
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
		expect(openPage("/plan", { convexUrl: "https://own.convex.cloud" }).caught).toBeUndefined()
		expect(readFileSync("index.html", "utf8")).not.toContain("trouble")
	})
})

it("knows every word in the app's addresses", () => {
	const paths = readFileSync("src/routeTree.gen.ts", "utf8").matchAll(/fullPath: ["']([^"']+)/g)
	const words = new Set([...paths].flatMap(([, path = ""]) => path.split("/")))
	const known = SCRIPT.match(/"(activity [^"]+)"/)?.[1]?.split(" ")
	expect([...words].filter((word) => word && !word.startsWith("$")).sort()).toEqual(known)
})
