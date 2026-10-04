// What a production build may contain (plan 1.3). Run after a build: `bun run check-dist`.
//
//   - every JS chunk ships its source map (the rest of this check reads them), and the maps carry
//     file names and mappings only: no `sourcesContent` (vite.config.ts excludes it)
//   - no fake adapter, fixture, test or story module in any chunk (map `sources`)
//   - no dev/e2e test hook or flag in shipped JS, HTML or maps
//   - none of the canary values planted in .env.test, anywhere in dist (JS, CSS, HTML, maps)
//   - the first chunk (entry + modulepreloads) holds no Cook, Chat, Voice, Settings or Onboarding
//     code beyond the room's metadata: its index.ts and actions.ts (or actions/), which the action
//     catalogue imports eagerly. Screens (ui/), handlers/ and engines load with the room.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { repoRoot, report, type SourceFile, type Violation } from "./lib/repo.ts"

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

export function findDistViolations(files: SourceFile[], canaries: string[]): Violation[] {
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
			for (const source of sourcesOf(file.path))
				if (NOT_SHIPPED.test(source))
					flag("test-code-shipped", `${source} is in a production chunk.`)
			if (mapOf(file.path).sourcesContent?.some((content) => content))
				flag(
					"source-content-shipped",
					"the map embeds source text; keep sourcemapExcludeSources on.",
				)
		}
		if (/\.(js|html|map)$/.test(file.path))
			for (const hook of TEST_HOOKS)
				if (file.text.includes(hook))
					flag("test-hook-shipped", `"${hook}" appears in shipped code.`)
	}

	const html = byPath.get("index.html")?.text ?? ""
	const initial = [
		...html.matchAll(/<script[^>]+type="module"[^>]+src="\/([^"]+\.js)"/g),
		...html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="\/([^"]+\.js)"/g),
	].map((m) => m[1] ?? "")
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
	return violations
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
	process.exit(report("check-dist", findDistViolations(readDist(dist), canaries)))
}
