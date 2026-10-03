// Product copy rules (AGENTS.md › Rules, plan section 0 rule 7). Fails `bun run check`.
//
//   Any string literal or JSX text in src: no em dash (U+2014).
//   JSX text and copy attributes (aria-label, title, placeholder, alt, label): no exclamation
//   marks, and "…" instead of three dots.
// Comments and tests are not product copy. Action titles and descriptions are also checked by
// src/app/catalog.test.ts; display-title periods need judgement and are a review item.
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

const EM_DASH = String.fromCharCode(0x2014)
const COPY_ATTRIBUTES = new Set([
	"aria-label",
	"aria-description",
	"title",
	"placeholder",
	"alt",
	"label",
])

export function findCopyViolations(files: SourceFile[]): Violation[] {
	const violations: Violation[] = []
	for (const file of files) {
		if (!file.path.startsWith("src/") || !/\.tsx?$/.test(file.path)) continue
		if (isGenerated(file.path) || isTestOrStory(file.path)) continue
		violations.push(...checkFile(file))
	}
	return violations
}

function checkFile(file: SourceFile): Violation[] {
	const kind = file.path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
	const source = ts.createSourceFile(file.path, file.text, ts.ScriptTarget.Latest, true, kind)
	const violations: Violation[] = []
	const flag = (node: ts.Node, rule: string, message: string) =>
		violations.push({
			file: file.path,
			line: lineOf(file.text, node.getStart(source)),
			rule,
			message,
		})

	const visit = (node: ts.Node) => {
		const text = literalText(node)
		if (text?.includes(EM_DASH))
			flag(node, "em-dash", "No em dashes in copy. Use a comma, a colon or two sentences.")
		if (text !== undefined && isVisibleCopy(node)) {
			if (text.includes("!")) flag(node, "exclamation", "No exclamation marks in product copy.")
			if (text.includes("..."))
				flag(node, "ellipsis", 'Use the ellipsis character "…", not three dots.')
		}
		ts.forEachChild(node, visit)
	}
	visit(source)
	return violations
}

function literalText(node: ts.Node): string | undefined {
	if (
		ts.isStringLiteral(node) ||
		ts.isNoSubstitutionTemplateLiteral(node) ||
		ts.isTemplateHead(node) ||
		ts.isTemplateMiddle(node) ||
		ts.isTemplateTail(node)
	)
		return node.text
	if (ts.isJsxText(node)) return node.text
	return undefined
}

function isVisibleCopy(node: ts.Node): boolean {
	if (ts.isJsxText(node)) return true
	const parent = node.parent
	return (
		ts.isStringLiteral(node) &&
		parent !== undefined &&
		ts.isJsxAttribute(parent) &&
		COPY_ATTRIBUTES.has(parent.name.getText())
	)
}

if (import.meta.main) {
	const files = readSources(
		listRepoFiles().filter((p) => p.startsWith("src/") && /\.tsx?$/.test(p)),
	)
	process.exit(report("check-copy", findCopyViolations(files)))
}
