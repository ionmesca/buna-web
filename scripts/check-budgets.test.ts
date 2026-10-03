import { describe, expect, test } from "vitest"
import { findBudgetViolations, findPackageViolations } from "./check-budgets.ts"

const lines = (n: number) => Array.from({ length: n }, (_, i) => `// line ${i + 1}`).join("\n")
const fn = (name: string, bodyLines: number) =>
	`export function ${name}() {\n${Array.from({ length: bodyLines - 2 }, () => "\tvoid 0").join("\n")}\n}\n`
const rules = (files: Array<{ path: string; text: string }>) =>
	findBudgetViolations(files).map((v) => `${v.rule} ${v.file}`)

describe("file budgets", () => {
	test("a screen file may have 250 lines, not 251", () => {
		expect(rules([{ path: "src/domains/plan/ui/PlanList.tsx", text: lines(250) }])).toEqual([])
		expect(rules([{ path: "src/domains/plan/ui/PlanList.tsx", text: lines(251) }])).toEqual([
			"file-lines src/domains/plan/ui/PlanList.tsx",
		])
	})

	test("a route file may have 60 lines", () => {
		expect(rules([{ path: "src/routes/plan.tsx", text: lines(61) }])).toEqual([
			"file-lines src/routes/plan.tsx",
		])
	})

	test("shadcn primitives get 700 lines, plain .ts files 300", () => {
		expect(rules([{ path: "src/design-system/primitives/sidebar.tsx", text: lines(700) }])).toEqual(
			[],
		)
		expect(rules([{ path: "src/domains/plan/rules.ts", text: lines(301) }])).toEqual([
			"file-lines src/domains/plan/rules.ts",
		])
	})

	test("tests, stories and generated files are not budgeted", () => {
		expect(
			rules([
				{ path: "src/domains/plan/plan.test.ts", text: lines(900) },
				{ path: "src/design-system/primitives/button.stories.tsx", text: lines(900) },
				{ path: "src/backend/api.gen.ts", text: lines(5000) },
			]),
		).toEqual([])
	})
})

describe("function budget", () => {
	test("a function may span 80 lines, not 81, and the report names it", () => {
		expect(findBudgetViolations([{ path: "src/lib/a.ts", text: fn("tidy", 80) }])).toEqual([])
		const [violation] = findBudgetViolations([{ path: "src/lib/a.ts", text: fn("sprawling", 81) }])
		expect(violation?.message).toBe("sprawling is 81 lines, budget 80.")
	})
})

describe("domain interface", () => {
	test("an index.ts may export 12 names, not 13", () => {
		const names = (n: number) =>
			Array.from({ length: n }, (_, i) => `export const a${i} = ${i}`).join("\n")
		expect(rules([{ path: "src/domains/plan/index.ts", text: names(12) }])).toEqual([])
		expect(rules([{ path: "src/domains/plan/index.ts", text: names(13) }])).toEqual([
			"domain-exports src/domains/plan/index.ts",
		])
	})

	test("export * is refused because it hides the interface", () => {
		expect(
			rules([{ path: "src/domains/plan/index.ts", text: 'export * from "./data"\n' }]),
		).toEqual(["domain-export-star src/domains/plan/index.ts"])
	})
})

describe("keyboard", () => {
	test("window key listeners are allowed only in the shortcuts module", () => {
		const text = 'window.addEventListener("keydown", onKey)\n'
		expect(rules([{ path: "src/shell/Frame.tsx", text }])).toEqual([
			"key-listener src/shell/Frame.tsx",
		])
		expect(rules([{ path: "src/actions/shortcuts.ts", text }])).toEqual([])
	})
})

describe("package.json", () => {
	test("versions are exact and banned libraries are refused", () => {
		const found = findPackageViolations({
			dependencies: { react: "19.3.0", "lucide-react": "1.0.0", zod: "^4.6.5" },
			devDependencies: { eslint: "10.0.0" },
		}).map((v) => `${v.rule}: ${v.message.split(":")[0]}`)
		expect(found).toEqual([
			"banned-package: lucide-react",
			"exact-version: zod@^4.6.5",
			"banned-package: eslint",
		])
	})
})
