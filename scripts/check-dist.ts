// What a production build may contain (plan 1.3). Run after a build: `bun run check-dist`.
//
//   - every JS chunk ships its source map (the rest of this check reads them), and the maps carry
//     file names and mappings only: no `sourcesContent` (vite.config.ts excludes it)
//   - no fake adapter, fixture, test or story module in any chunk (map `sources`)
//   - no full ("classic") zod in any chunk: app code parses with zod/mini, about 15 KB gzip lighter
//   - no dev/e2e test hook or flag in shipped JS, HTML or maps
//   - none of the canary values planted in .env.test, anywhere in dist (JS, CSS, HTML, maps)
//   - the first chunk (entry + modulepreloads) holds no Cook, Chat, Voice, Settings or Onboarding
//     code beyond the room's metadata: its index.ts and actions.ts (or actions/), which the action
//     catalogue imports eagerly. Screens (ui/), handlers/ and engines load with the room.
//   - the first load (entry + modulepreloads, gzip -9) fits INITIAL_JS_BUDGET (PLAN INT); over it,
//     the report names the largest chunks and packages (docs/decisions/2026-10-04-int-bundle.md)
//   - glass blurs in every browser, not only in Safari: a rule with -webkit-backdrop-filter also has
//     backdrop-filter (the minifier drops it when it is written first)
//   - no dynamic import modulepreloads its own chunk (vite.config.ts): a module fetch that failed
//     through a preload link stays failed for the page's life, and import() can ask again
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { gzipSync } from "node:zlib"
import { repoRoot, report, type SourceFile, type Violation } from "./lib/repo.ts"

/** The most JavaScript a first visit may download before the app can start: 220 KB gzip (PLAN INT). */
export const INITIAL_JS_BUDGET = 220 * 1024

const TEST_HOOKS = ["__buna", "VITE_E2E", "VITE_FAKE_BACKEND"]
const NOT_SHIPPED =
	/(^|\/)(src\/backend\/fake|fixtures|e2e|tests)\/|(^|\/)src\/actions\/test-hook\.ts$|\.(test|browser\.test|stories)\.tsx?$/
export const LAZY_ROOMS = ["cook", "chat", "voice", "settings", "onboarding"] as const
const LAZY_ROOM_SOURCE = new RegExp(`(^|/)src/domains/(${LAZY_ROOMS.join("|")})/(.+)$`)
/** What a lazy room may put in the first chunk: its interface and its action metadata (PLAN 1.8). */
// A room may load up front only its interface, its action metadata, and its live status (the shell
// shows a call on the + circle before the voice room loads).
const ROOM_METADATA = /^(index|actions|status)\.tsx?$|^actions\//

interface SourceMap {
	sources?: string[]
	sourcesContent?: Array<string | null>
}

export interface DistOptions {
	/** Bytes, gzip -9 (tests pass small budgets). */
	initialJsBudget: number
}

export function findDistViolations(
	files: SourceFile[],
	canaries: string[],
	options: DistOptions = { initialJsBudget: INITIAL_JS_BUDGET },
): Violation[] {
	const violations: Violation[] = []
	const byPath = new Map(files.map((f) => [f.path, f]))
	const mapOf = (chunk: string): SourceMap => {
		const map = byPath.get(`${chunk}.map`)
		return map ? (JSON.parse(map.text) as SourceMap) : {}
	}
	const sourcesOf = (chunk: string): string[] => mapOf(chunk).sources ?? []

	for (const file of files) {
		const flag = (rule: string, message: string) =>
			violations.push({ file: `dist/${file.path}`, rule, message })
		for (const canary of canaries)
			if (file.text.includes(canary))
				flag("secret-canary", "a canary value from .env.test reached the build.")

		// Bundled chunks live in assets/; files copied from public/ (config.js) have no map by design.
		if (file.path.startsWith("assets/") && file.path.endsWith(".js")) {
			// The bundler's own runtime helpers carry no source of ours, so they have nothing to map.
			if (
				!byPath.has(`${file.path}.map`) &&
				!/^assets\/(rolldown-runtime|preload-helper)-[\w-]+\.js$/.test(file.path)
			)
				flag("source-map-missing", "no source map; build.sourcemap must stay on.")
			for (const source of sourcesOf(file.path)) {
				if (NOT_SHIPPED.test(source))
					flag("test-code-shipped", `${source} is in a production chunk.`)
				if (/node_modules\/cn\/dist\/(config|compiler)(2)?\.[cm]?js$/.test(source))
					flag("cn-compiler-shipped", `${source} belongs in token generation, not the browser.`)
				if (/node_modules\/zod\/v4\/classic\//.test(source))
					flag("zod-classic-shipped", `${source} is full zod; app code imports "zod/mini".`)
			}
			if (mapOf(file.path).sourcesContent?.some((content) => content))
				flag(
					"source-content-shipped",
					"the map embeds source text; keep sourcemapExcludeSources on.",
				)
		}
		if (file.path.endsWith(".js"))
			for (const chunk of selfPreloads(file.text))
				flag(
					"dynamic-import-preloads-itself",
					`import() of ${chunk} also preloads it; keep build.modulePreload.resolveDependencies.`,
				)
		if (file.path.endsWith(".css"))
			for (const [rule] of file.text.matchAll(/[^{}]+\{[^{}]*-webkit-backdrop-filter:[^{}]*\}/g))
				if (!/[;{]backdrop-filter:/.test(rule))
					flag(
						"blur-only-in-safari",
						`${rule.split("{")[0]} lost its backdrop-filter; write -webkit-backdrop-filter before it.`,
					)
		if (/\.(js|html|map)$/.test(file.path))
			for (const hook of TEST_HOOKS)
				if (file.text.includes(hook))
					flag("test-hook-shipped", `"${hook}" appears in shipped code.`)
	}

	const initial = initialChunks(byPath.get("index.html")?.text ?? "")
	if (initial.length === 0)
		violations.push({
			file: "dist/index.html",
			rule: "no-entry",
			message: "no module entry script found.",
		})
	for (const chunk of initial)
		for (const source of sourcesOf(chunk)) {
			const inRoom = source.match(LAZY_ROOM_SOURCE)?.[3]
			if (inRoom !== undefined && !ROOM_METADATA.test(inRoom))
				violations.push({
					file: `dist/${chunk}`,
					rule: "lazy-room-in-first-chunk",
					message: `${source} loads up front. Only a lazy room's index.ts and action metadata may; screens and handlers load with the room.`,
				})
		}
	const load = initialLoad(files)
	if (load.gzipBytes > options.initialJsBudget)
		violations.push({
			file: "dist/index.html",
			rule: "initial-js-budget",
			message: `first load ${kb(load.gzipBytes)} gzip, over the ${kb(options.initialJsBudget)} budget. ${describeLoad(load)}`,
		})
	return violations
}

/** The chunks this chunk imports dynamically and also lists in that import's preloads (Vite's
 *  `__vite__mapDeps`: one files list per chunk, then each import's indexes into it). The preload
 *  call follows its import within the same loader: `import(…)`, `import(…).then(e=>e.t)` for a
 *  shared chunk, or an awaited destructure. */
function selfPreloads(code: string): string[] {
	const list = code.match(/m\.f=(\[[^\]]*\])/)?.[1]
	if (!list) return []
	const files = JSON.parse(list) as string[]
	const loaders = code.matchAll(
		/import\((["'`])\.\/([^"'`]+\.js)\1\)((?:(?!import\(|__vite__mapDeps)[\s\S]){0,200})__vite__mapDeps\(\[([\d,]*)\]\)/g,
	)
	return [...loaders]
		.map(([, , file = "", , deps = ""]) => ({ file: `assets/${file}`, deps: deps.split(",") }))
		.filter(({ file, deps }) => deps.some((i) => files[Number(i)] === file))
		.map(({ file }) => file)
}

/** The entry script and every modulepreload in index.html: what a first visit downloads up front. */
function initialChunks(html: string): string[] {
	return [
		...html.matchAll(/<script[^>]+type="module"[^>]+src="\/([^"]+\.js)"/g),
		...html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="\/([^"]+\.js)"/g),
	].map((m) => m[1] ?? "")
}

export interface InitialLoad {
	gzipBytes: number
	chunks: Array<{ path: string; gzipBytes: number }>
	/** Packages (node_modules) and app folders, largest first. Approximate: each chunk's gzip size
	 *  is shared out by how many generated bytes its source map gives each source. */
	contributors: Array<{ name: string; gzipBytes: number }>
}

export function initialLoad(files: SourceFile[]): InitialLoad {
	const byPath = new Map(files.map((f) => [f.path, f]))
	const chunks: InitialLoad["chunks"] = []
	const shares = new Map<string, number>()
	for (const path of initialChunks(byPath.get("index.html")?.text ?? "")) {
		const text = byPath.get(path)?.text ?? ""
		const gzipBytes = gzipSync(text, { level: 9 }).length
		chunks.push({ path, gzipBytes })
		const map = byPath.get(`${path}.map`)
		const bytes = map ? bytesPerSource(text, JSON.parse(map.text)) : new Map<string, number>()
		const mapped = [...bytes.values()].reduce((sum, n) => sum + n, 0)
		for (const [source, n] of bytes) {
			const name = contributorOf(source)
			shares.set(name, (shares.get(name) ?? 0) + (gzipBytes * n) / mapped)
		}
	}
	const by = <T extends { gzipBytes: number }>(a: T, b: T) => b.gzipBytes - a.gzipBytes
	return {
		gzipBytes: chunks.reduce((sum, c) => sum + c.gzipBytes, 0),
		chunks: chunks.sort(by),
		contributors: [...shares].map(([name, gzipBytes]) => ({ name, gzipBytes })).sort(by),
	}
}

/** "react-dom", "@ui-sdk/react", "src/domains/plan", "src/shell". */
function contributorOf(source: string): string {
	const pkg = source.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1]
	if (pkg) return pkg
	const app = source.match(/(?:^|\/)(src\/(?:domains|design-system)\/[^/]+|src\/[^/]+)/)?.[1]
	return app?.replace(/\.tsx?$/, "") ?? source
}

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"

/** Generated bytes per source, from a v3 source map's mappings (each segment owns the bytes up to
 *  the next segment on its line). */
function bytesPerSource(code: string, map: { sources?: string[]; mappings?: string }) {
	const out = new Map<string, number>()
	const lines = code.split("\n")
	let source = 0
	;(map.mappings ?? "").split(";").forEach((line, index) => {
		let column = 0
		let owner: string | undefined
		let from = 0
		const credit = (to: number) => {
			if (owner !== undefined) out.set(owner, (out.get(owner) ?? 0) + to - from)
		}
		for (const segment of line ? line.split(",") : []) {
			const fields = decodeVlq(segment)
			column += fields[0] ?? 0
			credit(column)
			if (fields.length >= 4) source += fields[1] ?? 0
			owner = fields.length >= 4 ? map.sources?.[source] : undefined
			from = column
		}
		credit(lines[index]?.length ?? from)
	})
	return out
}

function decodeVlq(segment: string): number[] {
	const values: number[] = []
	let value = 0
	let shift = 0
	for (const char of segment) {
		const digit = BASE64.indexOf(char)
		value += (digit & 31) << shift
		if (digit & 32) shift += 5
		else {
			values.push(value & 1 ? -(value >>> 1) : value >>> 1)
			value = 0
			shift = 0
		}
	}
	return values
}

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`

function describeLoad(load: InitialLoad): string {
	const list = <T extends { gzipBytes: number }>(items: T[], name: (item: T) => string) =>
		items
			.slice(0, 8)
			.map((item) => `${name(item)} ${kb(item.gzipBytes)}`)
			.join(", ")
	return `Largest chunks: ${list(load.chunks, (c) => c.path)}. Largest contributors: ${list(load.contributors, (c) => c.name)}.`
}

export function readCanaries(envText: string): string[] {
	return envText
		.split("\n")
		.map((line) => line.match(/^\s*[A-Z0-9_]*CANARY[A-Z0-9_]*\s*=\s*(.+?)\s*$/)?.[1])
		.filter((v): v is string => Boolean(v))
}

function readDist(dir: string): SourceFile[] {
	const out: SourceFile[] = []
	const walk = (d: string) => {
		for (const name of readdirSync(d)) {
			const full = join(d, name)
			if (statSync(full).isDirectory()) walk(full)
			else if (/\.(js|css|html|map|json|webmanifest|txt|svg)$/.test(name))
				out.push({ path: relative(dir, full), text: readFileSync(full, "utf8") })
		}
	}
	walk(dir)
	return out
}

if (import.meta.main) {
	const dist = join(repoRoot, "dist")
	if (!existsSync(join(dist, "index.html"))) {
		console.error(
			"check-dist: no dist/index.html. Run bun run build first (bun run check-dist does both).",
		)
		process.exit(1)
	}
	const canaries = readCanaries(readFileSync(join(repoRoot, ".env.test"), "utf8"))
	if (canaries.length === 0) throw new Error(".env.test plants no *CANARY* values")
	const files = readDist(dist)
	console.log(
		`check-dist: first load ${kb(initialLoad(files).gzipBytes)} of ${kb(INITIAL_JS_BUDGET)}`,
	)
	process.exit(report("check-dist", findDistViolations(files, canaries)))
}
