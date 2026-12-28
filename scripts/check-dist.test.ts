import { describe, expect, test } from "vitest"
import { findDistViolations, INITIAL_JS_BUDGET, initialLoad, readCanaries } from "./check-dist.ts"

const html = (...preloads: string[]) =>
	`<script type="module" crossorigin src="/assets/index.js"></script>${preloads
		.map((p) => `<link rel="modulepreload" crossorigin href="/${p}">`)
		.join("")}`
const chunk = (path: string, sources: string[], code = "export{}", names: string[] = []) => [
	{ path, text: code },
	{ path: `${path}.map`, text: JSON.stringify({ version: 3, sources, names }) },
]
const rules = (
	files: Array<{ path: string; text: string }>,
	canaries: string[] = [],
	options?: { initialJsBudget: number },
) => findDistViolations(files, canaries, options).map((v) => `${v.rule} ${v.file}`)

/** `length` characters of seeded hex noise: gzip cannot shrink it below half, so sizes are known. */
function noise(seed: number, length: number): string {
	let state = seed
	let out = ""
	while (out.length < length) {
		state = (state * 1103515245 + 12345) % 2 ** 31
		out += (state >>> 8).toString(16).padStart(6, "0")
	}
	return out.slice(0, length)
}

describe("check-dist", () => {
	test("cn config and compiler stay in generation, even out of the first load", () => {
		const files = [
			{ path: "index.html", text: html() },
			...chunk("assets/index.js", ["../../node_modules/cn/dist/engine.js"]),
			...chunk("assets/later.js", [
				"../../node_modules/cn/dist/config2.js",
				"../../node_modules/cn/dist/compiler2.js",
			]),
		]
		expect(rules(files)).toEqual([
			"cn-compiler-shipped dist/assets/later.js",
			"cn-compiler-shipped dist/assets/later.js",
		])
	})

	test("full zod never ships, even out of the first load; zod/mini does", () => {
		const files = [
			{ path: "index.html", text: html() },
			...chunk("assets/index.js", ["../../node_modules/zod/v4/mini/schemas.js"]),
			...chunk("assets/later.js", ["../../node_modules/zod/v4/classic/schemas.js"]),
		]
		expect(rules(files)).toEqual(["zod-classic-shipped dist/assets/later.js"])
	})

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

	test("the first load is the entry plus its modulepreloads, gzipped at -9, against the budget", () => {
		const files = [
			{ path: "index.html", text: html("assets/vendor.js") },
			...chunk("assets/index.js", ["../../src/main.tsx"], noise(1, 3000)),
			...chunk("assets/vendor.js", ["../../node_modules/react-dom/index.js"], noise(2, 3000)),
		]
		const load = initialLoad(files)
		expect(load.chunks.map((c) => c.path).sort()).toEqual(["assets/index.js", "assets/vendor.js"])
		// Hex noise compresses to a bit over half; both chunks count, nothing else does.
		expect(load.gzipBytes).toBeGreaterThan(3000)
		expect(load.gzipBytes).toBeLessThan(4000)
		expect(rules(files, [], { initialJsBudget: 4000 })).toEqual([])
		expect(rules(files, [], { initialJsBudget: 3000 })).toEqual([
			"initial-js-budget dist/index.html",
		])
	})

	test("lazy chunks do not count toward the first load", () => {
		const files = [
			{ path: "index.html", text: html() },
			...chunk("assets/index.js", ["../../src/main.tsx"], noise(1, 1000)),
			...chunk(
				"assets/CookScreen.js",
				["../../src/domains/cook/ui/CookScreen.tsx"],
				noise(2, 9000),
			),
		]
		expect(rules(files, [], { initialJsBudget: 1000 })).toEqual([])
	})

	test("an over-budget first load names the total, the budget and its largest contributors", () => {
		// One line, two sources: the first 2000 bytes map to react-dom, the next 1000 to our code.
		const code = noise(3, 3000)
		const files = [
			{ path: "index.html", text: html() },
			{ path: "assets/index.js", text: code },
			{
				path: "assets/index.js.map",
				text: JSON.stringify({
					version: 3,
					sources: [
						"../../node_modules/react-dom/cjs/react-dom-client.production.js",
						"../../src/shell/AppShell.tsx",
					],
					names: [],
					// "AAAA": column 0, source 0. "g9DCAA": column +2000, source +1.
					mappings: "AAAA,g9DCAA",
				}),
			},
		]
		const [violation] = findDistViolations(files, [], { initialJsBudget: 1024 })
		expect(violation?.rule).toBe("initial-js-budget")
		expect(violation?.message).toMatch(/^first load \d+\.\d KB gzip, over the 1\.0 KB budget/)
		const contributors = initialLoad(files).contributors
		expect(contributors.map((c) => c.name)).toEqual(["react-dom", "src/shell"])
		expect(contributors[0]?.gzipBytes).toBeCloseTo(2 * (contributors[1]?.gzipBytes ?? 0), 0)
		expect(violation?.message).toContain("react-dom")
		expect(violation?.message).toContain("assets/index.js")
	})

	test("a dynamic import never modulepreloads its own chunk, so a failed one can be fetched again", () => {
		// What Vite emits: the files list once per chunk, then each import with its preload indexes,
		// in the three shapes it takes (a chunk of its own, a shared chunk's namespace, an awaited
		// destructure).
		const files = `const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/Sheet-a1.js","assets/framework-b2.js","assets/Toast-c3.js","assets/plan-d4.js"])))=>i.map(i=>d[i]);`
		const loaders = (sheet: number[], toast: number[], plan: number[]) =>
			files +
			`const Sheet=()=>x(()=>import(\`./Sheet-a1.js\`),__vite__mapDeps([${sheet.join(",")}]));` +
			`const Toast=()=>x(()=>import(\`./Toast-c3.js\`).then(e=>e.t),__vite__mapDeps([${toast.join(",")}]));` +
			`const plan=()=>x(async()=>{let{planRecipe:e}=await import(\`./plan-d4.js\`);return{planRecipe:e}},__vite__mapDeps([${plan.join(",")}]))`
		const build = (sheet: number[], toast: number[], plan: number[]) => [
			{ path: "index.html", text: html() },
			...chunk("assets/index.js", ["../../src/main.tsx"], loaders(sheet, toast, plan)),
		]
		expect(rules(build([1], [1], [1]))).toEqual([])
		expect(rules(build([0, 1], [2, 1], [1, 3]))).toEqual([
			"dynamic-import-preloads-itself dist/assets/index.js",
			"dynamic-import-preloads-itself dist/assets/index.js",
			"dynamic-import-preloads-itself dist/assets/index.js",
		])
	})

	test("glass blurs in every browser: a rule keeps backdrop-filter beside Safari's older name", () => {
		const css = (rule: string) => [
			{ path: "index.html", text: html() },
			...chunk("assets/index.js", ["../../src/main.tsx"]),
			{ path: "assets/index.css", text: rule },
		]
		const both = "-webkit-backdrop-filter:var(--b);backdrop-filter:var(--b)"
		expect(rules(css(`.glass{${both}}.t{transition-property:-webkit-backdrop-filter}`))).toEqual([])
		expect(rules(css(".a{color:red}.glass{-webkit-backdrop-filter:var(--b)}"))).toEqual([
			"blur-only-in-safari dist/assets/index.css",
		])
	})

	test("the shipped budget is 220 KB", () => {
		expect(INITIAL_JS_BUDGET).toBe(220 * 1024)
	})

	test("canaries are read from .env.test lines whose name says CANARY", () => {
		expect(
			readCanaries("# note\nVITE_BUILD_CANARY=abc\nOTHER=x\nBUNA_SECRET_CANARY = def \n"),
		).toEqual(["abc", "def"])
	})
})
