import { describe, expect, test } from "vitest"
import { findDistViolations, readCanaries } from "./check-dist.ts"

const html = (...preloads: string[]) =>
	`<script type="module" crossorigin src="/assets/index.js"></script>${preloads
		.map((p) => `<link rel="modulepreload" crossorigin href="/${p}">`)
		.join("")}`
const chunk = (path: string, sources: string[], code = "export{}", names: string[] = []) => [
	{ path, text: code },
	{ path: `${path}.map`, text: JSON.stringify({ version: 3, sources, names }) },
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
				// Playwright's door: a build with VITE_E2E=1 must never be the one that ships.
				"../../src/actions/test-hook.ts",
			]),
		]
		expect(rules(files)).toEqual([
			"test-code-shipped dist/assets/index.js",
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

	test("maps carry no source text, and test hooks in a map's names are found too", () => {
		const files = [
			{ path: "index.html", text: html() },
			{ path: "assets/index.js", text: "export{}" },
			{
				path: "assets/index.js.map",
				text: JSON.stringify({
					version: 3,
					sources: ["../../src/main.tsx"],
					sourcesContent: ["export {}"],
					names: ["__buna"],
				}),
			},
		]
		expect(rules(files)).toEqual([
			"source-content-shipped dist/assets/index.js",
			"test-hook-shipped dist/assets/index.js.map",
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

	test("the bundler's own runtime and preload helpers have no source of ours, so they need no map", () => {
		expect(
			rules([
				{ path: "index.html", text: html() },
				...chunk("assets/index.js", ["../../src/main.tsx"]),
				{ path: "assets/rolldown-runtime-CbXtAM7H.js", text: "" },
				{ path: "assets/preload-helper-DjzSQ1t3.js", text: "" },
			]),
		).toEqual([])
	})

	test("lazy rooms stay out of the first chunk but may ship in their own", () => {
		const files = [
			{ path: "index.html", text: html("assets/vendor.js") },
			...chunk("assets/index.js", ["../../src/main.tsx"]),
			...chunk("assets/vendor.js", [
				"../../src/domains/chat/rows.ts",
				"../../src/domains/voice/ui/VoiceSheet.tsx",
				"../../src/domains/cook/handlers/start-cook.ts",
			]),
			...chunk("assets/cook.js", ["../../src/domains/cook/machine.ts"]),
		]
		expect(rules(files)).toEqual([
			"lazy-room-in-first-chunk dist/assets/vendor.js",
			"lazy-room-in-first-chunk dist/assets/vendor.js",
			"lazy-room-in-first-chunk dist/assets/vendor.js",
		])
	})

	test("a lazy room's interface and action metadata may load up front for the catalogue", () => {
		const files = [
			{ path: "index.html", text: html() },
			...chunk("assets/index.js", [
				"../../src/main.tsx",
				"../../src/app/catalog.ts",
				"../../src/domains/voice/index.ts",
				"../../src/domains/voice/actions.ts",
				"../../src/domains/voice/status.ts",
				"../../src/domains/cook/actions/start.ts",
			]),
		]
		expect(rules(files)).toEqual([])
	})

	test("canaries are read from .env.test lines whose name says CANARY", () => {
		expect(
			readCanaries("# note\nVITE_BUILD_CANARY=abc\nOTHER=x\nBUNA_SECRET_CANARY = def \n"),
		).toEqual(["abc", "def"])
	})
})
