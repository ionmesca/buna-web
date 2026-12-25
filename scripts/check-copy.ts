// Product copy rules (AGENTS.md › Rules, plan section 0 rule 7). Fails `bun run check`.
//
//   Any string literal or JSX text in src: no em dash (U+2014).
//   Visible copy (JSX text, strings and templates rendered as JSX children, and copy attributes
//   aria-label, title, placeholder, alt, label, even inside {…} or a ternary): no exclamation
//   marks, and "…" instead of three dots. JSX entities (&mdash; &#33;) count as what they render.
//   Any string a person can read: the words settled in CONTEXT.md › Words for acts (WORDS below).
//   What only an agent or a developer reads is left out: descriptions and thrown errors.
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

/** The settled words. Each pattern reads one whole string (or one side of a template's hole). */
const WORDS: Array<{ rule: string; pattern: RegExp; message: string }> = [
	{
		rule: "pointer-verb",
		pattern: /\b(tap|click)(ping|ing)? (a|an|the|to|on|one|it|here)\b/i,
		message: "Name the act, not the finger: no Tap or Click.",
	},
	{
		rule: "filler",
		pattern: /\b(Please|Oops|[Ss]omething went wrong|[Uu]nable to|[Ff]ailed to|successfully)\b/,
		message: 'Say what happened: "Couldn\'t X", then one way out.',
	},
	{
		rule: "cooked",
		pattern: /\b(mark(ed)? (as )?made|mark cooked|cooked it already)\b/i,
		message: 'Recording a cook is "Mark as cooked"; its receipt is "Marked as cooked".',
	},
	{
		rule: "agent-name",
		pattern: /\b(your|the) agent\b/i,
		message: "The agent is called Buna.",
	},
	{
		rule: "no-matches",
		pattern: /\b(nothing match(es|ed)|no results|no matching)\b/i,
		message: 'A search that finds nothing says "No matches".',
	},
	{
		rule: "retry",
		pattern: /^try again$/i,
		message: 'The button that tries again is "Retry".',
	},
	{
		rule: "lone-error-stop",
		pattern: /^Couldn't (?!.* because )[^.]*\.$/,
		message: 'A lone "Couldn\'t X" beside its button has no full stop.',
	},
]

/**
 * Words that change elsewhere: the sign-in pages and the empty screens have their own pull
 * requests, and the welcome line is the iPhone app's. Take a file out once its words are settled.
 */
const ELSEWHERE: Record<string, string[]> = {
	"src/domains/session/ui/AuthPage.tsx": ["retry"],
	"src/domains/library/ui/EmptyLibrary.tsx": ["agent-name"],
	"src/domains/plan/ui/PlanStates.tsx": ["agent-name"],
	"src/domains/shopping/ui/states.tsx": ["agent-name"],
	"src/domains/onboarding/ui/WelcomeStep.tsx": ["agent-name"],
}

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
		const text = decodeJsxEntities(node, literalText(node))
		if (text?.includes(EM_DASH))
			flag(node, "em-dash", "No em dashes in copy. Use a comma, a colon or two sentences.")
		if (text !== undefined && isVisibleCopy(node)) {
			if (text.includes("!")) flag(node, "exclamation", "No exclamation marks in product copy.")
			if (text.includes("..."))
				flag(node, "ellipsis", 'Use the ellipsis character "…", not three dots.')
		}
		if (text !== undefined && !isForAgentsOrDevelopers(node)) {
			const words = text.trim()
			for (const { rule, pattern, message } of WORDS)
				if (pattern.test(words) && !ELSEWHERE[file.path]?.includes(rule)) flag(node, rule, message)
			if (words.endsWith(".") && isReceipt(node))
				flag(node, "receipt-stop", "A receipt has no full stop.")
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

const ENTITIES: Record<string, string> = { mdash: EM_DASH, excl: "!", hellip: "…" }

/** JSX decodes entities in text and attribute strings; TypeScript keeps them raw. */
function decodeJsxEntities(node: ts.Node, text: string | undefined): string | undefined {
	if (text === undefined) return undefined
	const inJsx = ts.isJsxText(node) || (ts.isStringLiteral(node) && ts.isJsxAttribute(node.parent))
	if (!inJsx) return text
	return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, body: string) => {
		if (body.startsWith("#x") || body.startsWith("#X"))
			return String.fromCodePoint(Number.parseInt(body.slice(2), 16))
		if (body.startsWith("#")) return String.fromCodePoint(Number(body.slice(1)))
		return ENTITIES[body] ?? entity
	})
}

/** Expressions a literal can sit inside and still be what the JSX shows. */
function isPassThrough(node: ts.Node): boolean {
	return (
		ts.isParenthesizedExpression(node) ||
		ts.isConditionalExpression(node) ||
		ts.isTemplateExpression(node) ||
		ts.isTemplateSpan(node) ||
		ts.isAsExpression(node) ||
		ts.isSatisfiesExpression(node) ||
		(ts.isBinaryExpression(node) &&
			[
				ts.SyntaxKind.AmpersandAmpersandToken,
				ts.SyntaxKind.BarBarToken,
				ts.SyntaxKind.QuestionQuestionToken,
				ts.SyntaxKind.PlusToken,
			].includes(node.operatorToken.kind))
	)
}

function isVisibleCopy(node: ts.Node): boolean {
	if (ts.isJsxText(node)) return true
	let parent = node.parent
	while (parent && isPassThrough(parent)) parent = parent.parent
	if (parent && ts.isJsxExpression(parent)) parent = parent.parent
	if (!parent) return false
	if (ts.isJsxAttribute(parent)) return COPY_ATTRIBUTES.has(parent.name.getText())
	return ts.isJsxElement(parent) || ts.isJsxFragment(parent)
}

/** Schema and action descriptions, module names, and errors thrown at developers. */
function isForAgentsOrDevelopers(node: ts.Node): boolean {
	let parent = node.parent
	while (parent && isPassThrough(parent)) parent = parent.parent
	if (!parent) return false
	if (ts.isImportDeclaration(parent) || ts.isNewExpression(parent)) return true
	if (ts.isPropertyAssignment(parent)) return parent.name.getText() === "description"
	return (
		ts.isCallExpression(parent) && /\b(describe|console\.\w+)$/.test(parent.expression.getText())
	)
}

/** What an action answers with (`summary`), directly or through a write's `fromWrite`. */
function isReceipt(node: ts.Node): boolean {
	let parent = node.parent
	while (parent && isPassThrough(parent)) parent = parent.parent
	if (!parent) return false
	if (ts.isPropertyAssignment(parent)) return parent.name.getText() === "summary"
	return ts.isCallExpression(parent) && parent.expression.getText() === "fromWrite"
}

if (import.meta.main) {
	const files = readSources(
		listRepoFiles().filter((p) => p.startsWith("src/") && /\.tsx?$/.test(p)),
	)
	process.exit(report("check-copy", findCopyViolations(files)))
}
