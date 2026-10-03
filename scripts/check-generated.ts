// Generated files are rebuilt from committed inputs and must match byte for byte (plan 1.3).
//
//   bun scripts/check-generated.ts          check: run every generator in a sandbox, diff outputs
//   bun scripts/check-generated.ts --write  regenerate in place (`bun run gen`)
//
// Also fails when a generated file has no generator claiming it (any `*.gen.*`, the design tokens
// tokens.css and tokens.ts, or a file in src/ or inputs/ whose header says it is generated), or
// when a generator rewrites one of its own inputs (for example TanStack fixing a route path
// string): commit what it wrote.
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { CodeGenerator } from "./lib/generator.ts"
import {
	declaresGenerated,
	isGenerated,
	listRepoFiles,
	readSources,
	repoRoot,
	report,
	type SourceFile,
	type Violation,
} from "./lib/repo.ts"

export async function loadGenerators(paths: string[], root = repoRoot): Promise<CodeGenerator[]> {
	const generators: CodeGenerator[] = []
	for (const path of paths.filter((p) => /^scripts\/.+\.generator\.ts$/.test(p))) {
		const module = (await import(join(root, path))) as { default?: CodeGenerator }
		if (!module.default) throw new Error(`${path} has no default export from defineGenerator()`)
		generators.push(module.default)
	}
	return generators
}

/** Files that must come from a generator but none lists in its outputs. `files` carry text only
 * for the header check; pass an empty text when a file was not read. */
export function findUnclaimed(files: SourceFile[], generators: CodeGenerator[]): Violation[] {
	const claimed = new Set(generators.flatMap((g) => g.outputs))
	return files
		.filter((f) => (isGenerated(f.path) || declaresGenerated(f.text)) && !claimed.has(f.path))
		.map((f) => ({
			file: f.path,
			rule: "unclaimed-generated-file",
			message: "no scripts/**/*.generator.ts lists this file in its outputs.",
		}))
}

const HEADER_CHECKED = /^(src|inputs)\/.+\.(ts|tsx|css|json)$/

function filesUnder(root: string, rel: string): string[] {
	const full = join(root, rel)
	if (!existsSync(full)) return []
	return listRepoFiles(root).filter((p) => p === rel || p.startsWith(`${rel}/`))
}

/** Runs one generator in a fresh sandbox and lists every difference from the repo at `root`. */
export async function checkGenerator(
	generator: CodeGenerator,
	root = repoRoot,
): Promise<Violation[]> {
	const sandbox = mkdtempSync(join(tmpdir(), "buna-gen-"))
	try {
		const inputFiles = generator.inputs.flatMap((input) => filesUnder(root, input))
		for (const file of inputFiles)
			cpSync(join(root, file), join(sandbox, file), { recursive: true })
		await generator.generate(sandbox)

		const violations: Violation[] = []
		const differs = (file: string) => {
			const fresh = join(sandbox, file)
			const committed = join(root, file)
			if (!existsSync(fresh)) return "the generator did not write it"
			if (!existsSync(committed)) return "missing from the repo"
			return readFileSync(fresh).equals(readFileSync(committed))
				? undefined
				: "differs from a fresh build"
		}
		for (const file of generator.outputs) {
			const problem = differs(file)
			if (problem)
				violations.push({
					file,
					rule: "generated-drift",
					message: `${problem} (${generator.name}). Run bun run gen and commit the result.`,
				})
		}
		for (const file of inputFiles) {
			if (generator.outputs.includes(file)) continue
			if (differs(file))
				violations.push({
					file,
					rule: "generator-rewrote-input",
					message: `${generator.name} rewrites this input. Run bun run gen and commit it.`,
				})
		}
		return violations
	} finally {
		rmSync(sandbox, { recursive: true, force: true })
	}
}

if (import.meta.main) {
	const paths = listRepoFiles()
	const generators = await loadGenerators(paths)
	if (process.argv.includes("--write")) {
		for (const generator of generators) {
			await generator.generate(repoRoot)
			console.log(`gen: ${generator.name} -> ${generator.outputs.join(", ")}`)
		}
		process.exit(0)
	}
	const files = paths.map((path) =>
		HEADER_CHECKED.test(path) ? (readSources([path])[0] as SourceFile) : { path, text: "" },
	)
	const violations = [...findUnclaimed(files, generators)]
	for (const generator of generators) violations.push(...(await checkGenerator(generator)))
	process.exit(report(`check-generated (${generators.length} generators)`, violations))
}
