// Size and shape budgets that keep modules small enough for agents to hold in their head
// (AGENTS.md › Rules, plan 1.3). Fails `bun run check`.
//
//   .tsx in src ≤ 250 lines (shadcn primitives ≤ 700), .ts in src ≤ 300, route files ≤ 60,
//   any function ≤ 80 lines, a domain index.ts ≤ 12 exports and no `export *`,
//   window-level key listeners only in src/actions/shortcuts.ts,
//   package.json: exact versions only, nothing from the banned list.
import ts from "typescript"
import {
	isGenerated,
	isTestOrStory,
	lineOf,
	listRepoFiles,
	readSources,
	report,
	type SourceFile,
	type Violation,
} from "./lib/repo.ts"

export const BUDGETS = {
	tsxLines: 250,
	primitiveLines: 700,
	tsLines: 300,
	routeLines: 60,
	functionLines: 80,
	domainIndexExports: 12,
} as const

const BANNED_PACKAGES: Array<[RegExp, string]> = [
	[/^lucide-react$/, "Buna uses Phosphor through <Icon> (ADR 0007)"],
	[/^(sonner|vaul)$/, "Base UI toast and drawer only (ADR 0007)"],
	[/^@radix-ui\//, "Base UI only (owner ruling 6, ADR 0007)"],
	[
		/^(react-aria|react-aria-components|@headlessui\/.*|@mui\/.*)$/,
		"one primitive library: Base UI",
	],
	[/^@fontsource(-variable)?\//, "fonts are self-hosted from the native files (plan 1.10)"],
	[/^(@tanstack\/react-query|zustand|redux|@reduxjs\/toolkit)$/, "Convex is the store (ADR 0002)"],
	[/^(next|gsap)$/, "not part of the stack (ADR 0002)"],
	[
		/^(eslint|prettier)(-|$)|^@eslint\/|^typescript-eslint$/,
		"Biome is the one linter and formatter",
	],
]

export function findBudgetViolations(files: SourceFile[]): Violation[] {
	const violations: Violation[] = []
	for (const file of files) {
		const { path } = file
		if (!path.startsWith("src/") || !/\.tsx?$/.test(path)) continue
		if (isGenerated(path) || isTestOrStory(path)) continue
		violations.push(...fileLength(file), ...functionLengths(file), ...keyListeners(file))
		if (/^src\/domains\/[^/]+\/index\.tsx?$/.test(path)) violations.push(...domainExports(file))
	}
	return violations
}

function fileLength({ path, text }: SourceFile): Violation[] {
	const lines = text.replace(/\n$/, "").split("\n").length
	const limit = path.startsWith("src/routes/")
		? BUDGETS.routeLines
		: path.startsWith("src/design-system/primitives/")
			? BUDGETS.primitiveLines
			: path.endsWith(".tsx")
				? BUDGETS.tsxLines
				: BUDGETS.tsLines
	if (lines <= limit) return []
	return [
		{
			file: path,
			rule: "file-lines",
			message: `${lines} lines, budget ${limit}. Split by responsibility, not by line count.`,
		},
	]
}

function parse({ path, text }: SourceFile): ts.SourceFile {
	const kind = path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
	return ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind)
}

function functionName(node: ts.Node): string {
	if (
		(ts.isFunctionDeclaration(node) ||
			ts.isMethodDeclaration(node) ||
			ts.isFunctionExpression(node)) &&
		node.name
	)
		return node.name.getText()
	if (ts.isVariableDeclaration(node.parent)) return node.parent.name.getText()
	if (ts.isPropertyAssignment(node.parent)) return node.parent.name.getText()
	return "anonymous function"
}

function functionLengths(file: SourceFile): Violation[] {
	const source = parse(file)
	const violations: Violation[] = []
	const visit = (node: ts.Node) => {
		if (ts.isFunctionLike(node) && "body" in node && node.body) {
			const start = source.getLineAndCharacterOfPosition(node.getStart(source)).line
			const end = source.getLineAndCharacterOfPosition(node.getEnd()).line
			const lines = end - start + 1
			if (lines > BUDGETS.functionLines)
				violations.push({
					file: file.path,
					line: start + 1,
					rule: "function-lines",
					message: `${functionName(node)} is ${lines} lines, budget ${BUDGETS.functionLines}.`,
				})
		}
		ts.forEachChild(node, visit)
	}
	visit(source)
	return violations
}

function domainExports(file: SourceFile): Violation[] {
	const source = parse(file)
	const violations: Violation[] = []
	let count = 0
	for (const statement of source.statements) {
		if (ts.isExportDeclaration(statement)) {
			if (!statement.exportClause) {
				violations.push({
					file: file.path,
					line: lineOf(file.text, statement.getStart(source)),
					rule: "domain-export-star",
					message: "`export *` hides the interface; name each export.",
				})
			} else if (ts.isNamedExports(statement.exportClause)) {
				count += statement.exportClause.elements.length
			} else {
				count += 1
			}
		} else if (ts.isExportAssignment(statement)) {
			count += 1
		} else if (ts.canHaveModifiers(statement) && hasExportModifier(statement)) {
			count += ts.isVariableStatement(statement) ? statement.declarationList.declarations.length : 1
		}
	}
	if (count > BUDGETS.domainIndexExports)
		violations.push({
			file: file.path,
			rule: "domain-exports",
			message: `${count} exports, budget ${BUDGETS.domainIndexExports}. A deep module has a small interface.`,
		})
	return violations
}

function hasExportModifier(node: ts.Node): boolean {
	return (
		ts.canHaveModifiers(node) &&
		(ts.getModifiers(node) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
	)
}

function keyListeners({ path, text }: SourceFile): Violation[] {
	if (path === "src/actions/shortcuts.ts") return []
	const violations: Violation[] = []
	for (const match of text.matchAll(/addEventListener\(\s*["'`]key(down|up|press)["'`]/g))
		violations.push({
			file: path,
			line: lineOf(text, match.index),
			rule: "key-listener",
			message:
				"Window-level key listeners live only in src/actions/shortcuts.ts. Give the action a `shortcut` instead.",
		})
	return violations
}

export function findPackageViolations(pkg: {
	dependencies?: Record<string, string>
	devDependencies?: Record<string, string>
}): Violation[] {
	const violations: Violation[] = []
	const all = { ...pkg.dependencies, ...pkg.devDependencies }
	for (const [name, version] of Object.entries(all)) {
		const banned = BANNED_PACKAGES.find(([pattern]) => pattern.test(name))
		if (banned)
			violations.push({
				file: "package.json",
				rule: "banned-package",
				message: `${name}: ${banned[1]}.`,
			})
		if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version))
			violations.push({
				file: "package.json",
				rule: "exact-version",
				message: `${name}@${version}: record the exact version (bun add --exact).`,
			})
	}
	return violations
}

if (import.meta.main) {
	const files = readSources(
		listRepoFiles().filter((p) => p.startsWith("src/") && /\.tsx?$/.test(p)),
	)
	const [pkg] = readSources(["package.json"])
	const violations = [
		...findBudgetViolations(files),
		...findPackageViolations(JSON.parse(pkg?.text ?? "{}")),
	]
	process.exit(report("check-budgets", violations))
}
