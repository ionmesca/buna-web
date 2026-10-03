// Every shared component has a story (AGENTS.md › Rules). Stories run as tests with axe in the
// storybook Vitest project, so a story is also the component's accessibility test.
//
// Applies to every .tsx under src/design-system (primitives, components, icons, doodles, …)
// except tokens/, styles/ and hooks/. The sibling story may be .stories.tsx or .stories.ts, and
// must be runnable: a default export (the meta) and at least one named story.
// Light, dark, phone and desktop come from the Storybook globals in .storybook/preview.tsx
// (P0.2), so each story runs in every mode without repeating them per file.
import ts from "typescript"
import { listRepoFiles, readSources, report, type SourceFile, type Violation } from "./lib/repo.ts"

const SHARED_UI = /^src\/design-system\/(?!(tokens|styles|hooks)\/).+\.tsx$/
const NOT_A_COMPONENT = /\.(stories|test|browser\.test)\.tsx$/
const STORY = /\.stories\.tsx?$/

export function findStoryViolations(files: SourceFile[]): Violation[] {
	const byPath = new Map(files.map((f) => [f.path, f]))
	const violations: Violation[] = []
	for (const { path } of files) {
		if (!SHARED_UI.test(path) || NOT_A_COMPONENT.test(path)) continue
		const base = path.replace(/\.tsx$/, "")
		const story = byPath.get(`${base}.stories.tsx`) ?? byPath.get(`${base}.stories.ts`)
		if (!story)
			violations.push({
				file: path,
				rule: "story-missing",
				message: `add ${base.replace(/^.*\//, "")}.stories.tsx with its states.`,
			})
	}
	for (const file of files)
		if (STORY.test(file.path) && file.path.startsWith("src/design-system/") && !isRunnable(file))
			violations.push({
				file: file.path,
				rule: "story-not-runnable",
				message: "a story file needs `export default meta` and at least one named story export.",
			})
	return violations
}

function isRunnable({ path, text }: SourceFile): boolean {
	const kind = path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, false, kind)
	let meta = false
	let stories = 0
	for (const statement of source.statements) {
		if (ts.isExportAssignment(statement) && !statement.isExportEquals) meta = true
		else if (ts.isExportDeclaration(statement) && statement.exportClause) {
			if (!ts.isNamedExports(statement.exportClause)) continue
			for (const element of statement.exportClause.elements)
				if (element.name.text === "default") meta = true
				else stories++
		} else if (isExported(statement)) {
			if (ts.isVariableStatement(statement))
				stories += statement.declarationList.declarations.length
			else if (ts.isFunctionDeclaration(statement)) stories++
		}
	}
	return meta && stories > 0
}

function isExported(node: ts.Statement): boolean {
	return (
		ts.canHaveModifiers(node) &&
		(ts.getModifiers(node) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
	)
}

if (import.meta.main) {
	const files = readSources(
		listRepoFiles().filter((p) => p.startsWith("src/design-system/") && /\.tsx?$/.test(p)),
	)
	process.exit(report("check-stories", findStoryViolations(files)))
}
