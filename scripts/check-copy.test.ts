import { describe, expect, test } from "vitest"
import { findCopyViolations } from "./check-copy.ts"

const DASH = String.fromCharCode(0x2014)
const rules = (path: string, text: string) =>
	findCopyViolations([{ path, text }]).map((v) => v.rule)

describe("product copy", () => {
	test("an em dash in any string or JSX text is refused", () => {
		expect(rules("src/domains/plan/copy.ts", `export const t = "Dinner ${DASH} tonight"`)).toEqual([
			"em-dash",
		])
		expect(
			rules("src/domains/plan/ui/Row.tsx", `export const R = () => <p>Soon ${DASH} maybe</p>`),
		).toEqual(["em-dash"])
		expect(rules("src/domains/plan/copy.ts", `export const t = \`a ${DASH} \${b}\``)).toEqual([
			"em-dash",
		])
	})

	test("comments and tests are not product copy", () => {
		expect(rules("src/domains/plan/copy.ts", `// a ${DASH} b\nexport const t = 1`)).toEqual([])
		expect(rules("src/domains/plan/plan.test.ts", `test("a ${DASH} b", () => {})`)).toEqual([])
	})

	test("visible text has no exclamation marks and uses the ellipsis character", () => {
		expect(rules("src/shell/A.tsx", "export const A = () => <p>Saved!</p>")).toEqual([
			"exclamation",
		])
		expect(
			rules("src/shell/A.tsx", 'export const A = () => <input placeholder="Search..." />'),
		).toEqual(["ellipsis"])
		expect(
			rules("src/shell/A.tsx", 'export const A = () => <p data-x="a!b">Searching…</p>'),
		).toEqual([])
	})

	test("copy inside {…}, templates and ternaries is still visible copy", () => {
		const tsx = (jsx: string) => rules("src/shell/A.tsx", `export const A = () => ${jsx}`)
		expect(tsx('<input placeholder={"Search..."} />')).toEqual(["ellipsis"])
		expect(tsx(`<p title={\`Saved \${n}!\`} />`)).toEqual(["exclamation"])
		expect(tsx('<p>{busy ? "Saving..." : "Saved!"}</p>')).toEqual(["ellipsis", "exclamation"])
		expect(tsx('<p data-state={busy ? "a!" : "b"}>{kind === "x!" ? 1 : 2}</p>')).toEqual([])
	})

	test("JSX entities count as the characters they render", () => {
		const tsx = (jsx: string) => rules("src/shell/A.tsx", `export const A = () => ${jsx}`)
		expect(tsx("<p>Soon &mdash; maybe</p>")).toEqual(["em-dash"])
		expect(tsx('<p title="Done&#33;">Done&#x21;</p>')).toEqual(["exclamation", "exclamation"])
		expect(tsx("<p>Salt &amp; pepper</p>")).toEqual([])
	})
})
