// Shared plumbing for the scripts/check-*.ts rails: which files exist, how to read them, how to
// report. Each check keeps its rules in a pure function over { path, text } so tests can feed it
// literal sources; this module is the only part that touches git and the disk.
import { execFileSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative, sep } from "node:path"

export const repoRoot = join(import.meta.dirname, "..", "..")

export interface SourceFile {
	/** Repo-relative path with forward slashes. */
	path: string
	text: string
}

export interface Violation {
	file: string
	line?: number
	rule: string
	message: string
}

const SKIP_DIRS = new Set([
	".git",
	"node_modules",
	"dist",
	"storybook-static",
	"test-results",
	"playwright-report",
])

/** Tracked plus untracked-but-not-ignored files, repo-relative. Falls back to a walk outside git. */
export function listRepoFiles(root = repoRoot): string[] {
	try {
		const out = execFileSync(
			"git",
			["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
			{
				cwd: root,
				encoding: "utf8",
				stdio: ["ignore", "pipe", "ignore"],
			},
		)
		return out
			.split("\0")
			.filter(Boolean)
			.filter((p) => existsSync(join(root, p)))
			.sort()
	} catch {
		return walk(root, root).sort()
	}
}

function walk(root: string, dir: string): string[] {
	const files: string[] = []
	for (const name of readdirSync(dir)) {
		if (SKIP_DIRS.has(name)) continue
		const full = join(dir, name)
		if (statSync(full).isDirectory()) files.push(...walk(root, full))
		else files.push(relative(root, full).split(sep).join("/"))
	}
	return files
}

export function readSources(paths: string[], root = repoRoot): SourceFile[] {
	return paths.map((path) => ({ path, text: readFileSync(join(root, path), "utf8") }))
}

/**
 * Files a generator must write (never hand-edited, never budgeted): any `*.gen.*`, plus generated
 * outputs whose names are fixed by the plan (the design tokens, built from the native snapshot).
 */
export const GENERATED_PATHS = [/\.gen\.[a-z]+$/, /^src\/design-system\/tokens\/tokens\.(css|ts)$/]

export function isGenerated(path: string): boolean {
	return GENERATED_PATHS.some((pattern) => pattern.test(path))
}

/** A file that says it is generated in its first lines (`@generated`, `DO NOT EDIT`). */
export function declaresGenerated(text: string): boolean {
	return /@generated\b|\bDO NOT EDIT\b|\bautomatically generated\b/i.test(text.slice(0, 400))
}

export function isTestOrStory(path: string): boolean {
	return /\.(test|browser\.test|stories)\.tsx?$/.test(path) || path.endsWith(".d.ts")
}

export function lineOf(text: string, index: number): number {
	let line = 1
	for (let i = 0; i < index && i < text.length; i++) if (text.charCodeAt(i) === 10) line++
	return line
}

/** Prints violations and returns the process exit code (0 when clean). */
export function report(check: string, violations: Violation[]): number {
	if (violations.length === 0) {
		console.log(`${check}: ok`)
		return 0
	}
	for (const v of violations) {
		const where = v.line ? `${v.file}:${v.line}` : v.file
		console.error(`${check}: ${where}  [${v.rule}] ${v.message}`)
	}
	console.error(`${check}: ${violations.length} problem${violations.length === 1 ? "" : "s"}`)
	return 1
}
