import { describe, expect, test } from "vitest"
import { findDistViolations, readCanaries } from "./check-dist.ts"

const html = (...preloads: string[]) =>
	`<script type="module" crossorigin src="/assets/index.js"></script>${preloads
		.map((p) => `<link rel="modulepreload" crossorigin href="/${p}">`)
		.join("")}`
const chunk = (path: string, sources: string[], code = "export{}") => [
	{ path, text: code },
	{ path: `${path}.map`, text: JSON.stringify({ version: 3, sources }) },
]
const rules = (files: Array<{ path: string; text: string }>, canaries: string[] = []) =>
	findDistViolations(files, canaries).map((v) => `${v.rule} ${v.file}`)

describe("check-dist", () => {
	test("a build of app code only is clean", () => {
		expect(
			rules([
				{ path: "index.html", text: html() },
				...chunk("assets/index.js", ["../../src/main.tsx"]),
			]),
		).toEqual([])
	})

	test("fake adapters, fixtures and tests never ship", () => {
		const files = [
			{ path: "index.html", text: html() },
			...chunk("assets/index.js", [
				"../../src/backend/fake/FakeConvexClient.ts",
				"../../fixtures/household/index.ts",
			]),
		]
		expect(rules(files)).toEqual([
			"test-code-shipped dist/assets/index.js",
			"test-code-shipped dist/assets/index.js",
		])
	})

	test("test hooks and planted canaries are found in shipped text", () => {
		const files = [
			{ path: "index.html", text: html() },
			...chunk("assets/index.js", ["../../src/main.tsx"], "window.__buna={}"),
			{ path: "assets/index.css", text: ".a{content:'buna-canary-0001'}" },
		]
		expect(rules(files, ["buna-canary-0001"])).toEqual([
			"test-hook-shipped dist/assets/index.js",
			"secret-canary dist/assets/index.css",
		])
	})

	test("every bundled chunk needs its source map; runtime config copied from public/ does not", () => {
		expect(
			rules([
				{ path: "index.html", text: html() },
				{ path: "assets/index.js", text: "" },
				{ path: "config.js", text: "window.BUNA_CONFIG = {}" },
			]),
		).toEqual(["source-map-missing dist/assets/index.js"])
	})

	test("lazy rooms stay out of the first chunk but may ship in their own", () => {
		const files = [
			{ path: "index.html", text: html("assets/vendor.js") },
			...chunk("assets/index.js", ["../../src/main.tsx"]),
			...chunk("assets/vendor.js", ["../../src/domains/chat/rows.ts"]),
			...chunk("assets/cook.js", ["../../src/domains/cook/machine.ts"]),
		]
		expect(rules(files)).toEqual(["lazy-room-in-first-chunk dist/assets/vendor.js"])
	})

	test("canaries are read from .env.test lines whose name says CANARY", () => {
		expect(
			readCanaries("# note\nVITE_BUILD_CANARY=abc\nOTHER=x\nBUNA_SECRET_CANARY = def \n"),
		).toEqual(["abc", "def"])
	})
})
