// Boundaries an import graph cannot see, because they are globals rather than imports
// (AGENTS.md › Shape and Rules 13). Fails `bun run check`.
//
//   - network: only src/backend calls fetch, XMLHttpRequest, EventSource, WebSocket or sendBeacon
//   - keyboard: only src/actions/shortcuts.ts listens for keys on window or document
//     (keys on an element, such as a text field's onKeyDown, are fine anywhere)
//
// Both read the TypeScript AST, so comments and strings never count. Tests and stories are exempt.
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

const NETWORK_GLOBALS = new Set(["fetch", "XMLHttpRequest", "EventSource", "WebSocket"])
const GLOBAL_OBJECTS = new Set(["window", "globalThis", "self"])
const KEY_EVENTS = new Set(["keydown", "keyup", "keypress"])
const KEY_HANDLER_PROPS = new Set(["onkeydown", "onkeyup", "onkeypress"])
const SHORTCUTS_MODULE = "src/actions/shortcuts.ts"

export function findBoundaryViolations(files: SourceFile[]): Violation[] {
	const violations: Violation[] = []
	for (const file of files) {
		const { path } = file
		if (!path.startsWith("src/") || !/\.tsx?$/.test(path)) continue
		if (isGenerated(path) || isTestOrStory(path)) continue
		violations.push(...checkFile(file))
	}
	return violations
}

function checkFile(file: SourceFile): Violation[] {
	const kind = file.path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
	const source = ts.createSourceFile(file.path, file.text, ts.ScriptTarget.Latest, true, kind)
	const inBackend = file.path.startsWith("src/backend/")
	const violations: Violation[] = []
	const flag = (node: ts.Node, rule: string, message: string) =>
		violations.push({
			file: file.path,
			line: lineOf(file.text, node.getStart(source)),
			rule,
			message,
		})

	const visit = (node: ts.Node) => {
		if (!inBackend) {
			const name = networkAccess(node)
			if (name)
				flag(
					node,
					"network",
					`${name} outside src/backend. Read with useBackendQuery, write with an action.`,
				)
		}
		if (file.path !== SHORTCUTS_MODULE && isGlobalKeyListener(node))
			flag(
				node,
				"key-listener",
				`Window key listeners live only in ${SHORTCUTS_MODULE}. Give the action a \`shortcut\` instead.`,
			)
		ts.forEachChild(node, visit)
	}
	visit(source)
	return violations
}

/** `fetch(…)`, `new WebSocket(…)`, `window.fetch`, `navigator.sendBeacon`: the global name, or undefined. */
function networkAccess(node: ts.Node): string | undefined {
	if (ts.isPropertyAccessExpression(node)) {
		const owner = node.expression.getText()
		const name = node.name.text
		if (name === "sendBeacon" && /^(window\.|globalThis\.|self\.)?navigator$/.test(owner))
			return "navigator.sendBeacon"
		if (NETWORK_GLOBALS.has(name) && GLOBAL_OBJECTS.has(owner)) return `${owner}.${name}`
		return undefined
	}
	if (!ts.isIdentifier(node) || !NETWORK_GLOBALS.has(node.text)) return undefined
	return isGlobalReference(node) ? node.text : undefined
}

/** True when an identifier reads a global, not when it names a property, a key or a declaration. */
function isGlobalReference(node: ts.Identifier): boolean {
	const parent = node.parent
	if (ts.isPropertyAccessExpression(parent) && parent.name === node) return false
	if (ts.isQualifiedName(parent) || ts.isTypeReferenceNode(parent) || ts.isTypeQueryNode(parent))
		return false
	if (
		(ts.isPropertyAssignment(parent) ||
			ts.isPropertySignature(parent) ||
			ts.isPropertyDeclaration(parent) ||
			ts.isMethodDeclaration(parent) ||
			ts.isMethodSignature(parent) ||
			ts.isVariableDeclaration(parent) ||
			ts.isParameter(parent) ||
			ts.isFunctionDeclaration(parent) ||
			ts.isBindingElement(parent)) &&
		parent.name === node
	)
		return false
	if (ts.isImportSpecifier(parent) || ts.isExportSpecifier(parent) || ts.isImportClause(parent))
		return false
	return true
}

/** `window.addEventListener("keydown", …)`, bare `addEventListener("keyup", …)`, `document.onkeydown = …`. */
function isGlobalKeyListener(node: ts.Node): boolean {
	if (ts.isCallExpression(node)) {
		const [event] = node.arguments
		if (!event || !ts.isStringLiteralLike(event) || !KEY_EVENTS.has(event.text)) return false
		const callee = node.expression
		if (ts.isIdentifier(callee)) return callee.text === "addEventListener"
		return (
			ts.isPropertyAccessExpression(callee) &&
			callee.name.text === "addEventListener" &&
			isGlobalTarget(callee.expression)
		)
	}
	if (
		ts.isBinaryExpression(node) &&
		node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
		ts.isPropertyAccessExpression(node.left)
	)
		return KEY_HANDLER_PROPS.has(node.left.name.text) && isGlobalTarget(node.left.expression)
	return false
}

function isGlobalTarget(node: ts.Expression): boolean {
	const text = node.getText().replace(/^(globalThis|window)\./, "")
	return [
		"window",
		"globalThis",
		"self",
		"document",
		"document.body",
		"document.documentElement",
	].includes(text)
}

if (import.meta.main) {
	const files = readSources(
		listRepoFiles().filter((p) => p.startsWith("src/") && /\.tsx?$/.test(p)),
	)
	process.exit(report("check-boundaries", findBoundaryViolations(files)))
}
