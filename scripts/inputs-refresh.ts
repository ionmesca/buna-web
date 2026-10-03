#!/usr/bin/env bun
// Maintainer command: refresh the committed backend inputs from the backend checkout
// (`bun run inputs:refresh`). Generators read only these committed files, so a clean clone never
// needs the backend (scripts/lib/generator.ts). Run it when the backend's functions, MCP tools or
// chat-stream fixtures change, then `bun run gen` and commit both.
//
//   inputs/function-spec.json   public queries, mutations and actions with their validators
//                               (from `convex function-spec` on the LOCAL anonymous backend)
//   inputs/mcp-catalog.json     MCP tool names, phases, risk tiers, idempotency, input schemas
//   fixtures/sse/*.sse          the backend's golden chat-stream turns, as wire bytes
//
// Safety: the function spec is read through scripts/lib/convex-guard.sh with the local-only check,
// and the CLI must resolve to 127.0.0.1:3210; anything else is refused. Nothing is deployed.
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { repoRoot } from "./lib/repo.ts"

const BACKEND_DIR =
	process.env.BACKEND_DIR ?? join(process.env.HOME ?? "", "Developer/buna-agent-web")
const LOCAL_CLOUD = "http://127.0.0.1:3210"

interface SpecFunction {
	identifier: string
	functionType: string
	visibility?: { kind: string }
	args?: unknown
	returns?: unknown
}

function sh(command: string, args: string[], cwd: string): string {
	return execFileSync(command, args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
}

function backendSource() {
	const git = (...args: string[]) => sh("git", ["-C", BACKEND_DIR, ...args], repoRoot).trim()
	const dirty = git("status", "--porcelain", "--untracked-files=no", "--", "convex", "packages")
	return {
		repo: "buna-agent",
		branch: git("branch", "--show-current"),
		commit: git("rev-parse", "HEAD"),
		...(dirty ? { uncommittedChanges: true } : {}),
	}
}

function readFunctionSpec(): SpecFunction[] {
	const guard = join(repoRoot, "scripts/lib/convex-guard.sh")
	const script = `set -euo pipefail; BACKEND_DIR="$1"; source "$2"; guard_clean_env; guard_check_local_only; cd "$BACKEND_DIR"; bunx convex function-spec`
	const out = sh("bash", ["-c", script, "inputs-refresh", BACKEND_DIR, guard], repoRoot)
	const spec = JSON.parse(out) as { url?: string; functions: SpecFunction[] }
	if (spec.url !== LOCAL_CLOUD)
		throw new Error(`function-spec resolved to ${spec.url ?? "nothing"}, not ${LOCAL_CLOUD}`)
	return spec.functions
		.filter((f) => f.visibility?.kind === "public" && f.functionType !== "HttpAction")
		.map(({ identifier, functionType, args, returns }) => ({
			identifier,
			functionType,
			args,
			returns,
		}))
		.sort((a, b) => a.identifier.localeCompare(b.identifier))
}

const sha256 = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex")

function writeJson(path: string, value: unknown) {
	writeFileSync(join(repoRoot, path), `${JSON.stringify(value, null, 2)}\n`)
	console.log(`inputs:refresh: wrote ${path}`)
}

if (import.meta.main) {
	const source = backendSource()
	const functions = readFunctionSpec()
	if (functions.length === 0) throw new Error("function-spec returned no public functions")
	writeJson("inputs/function-spec.json", { source, sha256: sha256(functions), functions })

	const exported = JSON.parse(
		sh("bun", [join(repoRoot, "scripts/lib/backend-export.ts")], BACKEND_DIR),
	) as { tools: Array<{ name: string }>; retired: string[]; sse: Record<string, string> }
	if (exported.tools.length === 0) throw new Error("the backend registered no MCP tools")
	const catalog = { tools: exported.tools, retired: exported.retired }
	writeJson("inputs/mcp-catalog.json", { source, sha256: sha256(catalog), ...catalog })

	mkdirSync(join(repoRoot, "fixtures/sse"), { recursive: true })
	for (const [name, wire] of Object.entries(exported.sse)) {
		writeFileSync(join(repoRoot, "fixtures/sse", `${name}.sse`), wire)
		console.log(`inputs:refresh: wrote fixtures/sse/${name}.sse`)
	}
}
