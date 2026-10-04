// Retain the pre-headroom runtime merger as an independent oracle. Scan all source literals, a
// superset of literal className/cn/cva inputs, so new UI classes join the comparison automatically.
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { createCn } from "cn/config"
import ts from "typescript"
import { describe, expect, it } from "vitest"
import { cn } from "./cn"
import { themeNames } from "./tokens/tokens.gen"

// Keep this identical to cn.ts before 509c325; do not derive it from the new tables or generator.
const previous = createCn({
	extend: {
		theme: {
			text: [...themeNames.text],
			spacing: [...themeNames.spacing],
			radius: [...themeNames.radius],
			shadow: [...themeNames.shadow],
			ease: [...themeNames.ease],
			leading: [...themeNames.leading],
			animate: [...themeNames.animate],
		},
	},
})

function sourceFiles(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true })
		.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
		.flatMap((entry) => {
			const path = join(dir, entry.name)
			if (entry.isDirectory()) return sourceFiles(path)
			// Generated data has no className expressions; avoid scanning the encoded table strings.
			return /\.[jt]sx?$/.test(path) && !/\.gen\./.test(path) ? [path] : []
		})
}

const literals = new Set<string>()
let classNames = 0
for (const file of sourceFiles(join(import.meta.dirname, ".."))) {
	const ast = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true)
	const visit = (node: ts.Node) => {
		if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
			if (node.text.trim()) literals.add(node.text)
			if (ts.isJsxAttribute(node.parent) && node.parent.name.getText(ast) === "className")
				classNames++
		}
		ts.forEachChild(node, visit)
	}
	visit(ast)
}
const corpus = [...literals].sort()

const groups = [
	themeNames.text.map((name) => `text-${name}`),
	["text-label-primary", "text-label-secondary", "text-[length:13px]", "text-body/6"],
	["material-chrome", "material-sheet", "bg-surface", "bg-(--color-material-sheet)"],
	["size-(--icon-md)", "size-(--icon-lg)", "size-4", "w-[37px]", "h-[41px]"],
	...(["p", "px", "py", "gap", "space-x"] as const).map((prefix) =>
		themeNames.spacing.map((name) => `${prefix}-${name}`),
	),
	themeNames.radius.map((name) => `rounded-${name}`),
	["rounded-capsule", "rounded-[13px]", "rounded-t-(--radius-card)"],
	["border-t", "border-t-2", "border-t-(length:--hairline)", "border-t-[3px]"],
	["grid-cols-[1fr_2fr]", "grid-cols-2", "translate-x-[-13px]", "translate-x-4"],
]
const variants = ["", "desktop:", "max-desktop:", "has-[input:checked]:", "[&_li:first-child]:"]
const overrides = groups.map((group) => group.join(" "))

function compare(input: string) {
	const expected = previous(input)
	const actual = cn(input)
	if (actual !== expected)
		throw new Error(
			`cn drift for ${JSON.stringify(input)}\nPrevious: ${JSON.stringify(expected)}\nShipped: ${JSON.stringify(actual)}`,
		)
}

describe("compiled cn matches the previous runtime merger", () => {
	it(`covers ${corpus.length} source literals, including ${classNames} literal classNames`, () => {
		// A broken scanner must fail rather than silently reducing the corpus to zero.
		expect(classNames).toBeGreaterThan(1000)
		expect(corpus.length).toBeGreaterThan(classNames)
		for (const input of corpus) compare(input)
	})

	it("compares source overrides in both orders, including source-to-source combinations", () => {
		for (const [index, input] of corpus.entries()) {
			for (const override of [...overrides, corpus[(index + 1) % corpus.length] ?? ""]) {
				compare(`${input} ${override}`)
				compare(`${override} ${input}`)
			}
		}
	})

	it("compares every custom token pair with variants and arbitrary values", () => {
		for (const group of groups)
			for (const a of group)
				for (const b of group)
					for (const variant of variants) {
						compare(`${variant}${a} ${variant}${b}`)
						compare(`${a} ${variant}${b} ${variant}${a} ${b}`)
					}
	})
})
