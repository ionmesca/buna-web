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

	describe("the settled words", () => {
		const copy = (text: string) =>
			rules("src/domains/plan/copy.ts", `export const t = ${JSON.stringify(text)}`)

		test.each([
			["Tap a row for the full story", "pointer-verb"],
			["Click here", "pointer-verb"],
			["Please choose a day", "filler"],
			["Failed to load your plan", "filler"],
			["Something went wrong", "filler"],
			["Mark as made", "cooked"],
			["Marked made", "cooked"],
			["I cooked it already", "cooked"],
			["Your agent plans from it", "agent-name"],
			["No results", "no-matches"],
			["Nothing matches that", "no-matches"],
			["Try again", "retry"],
			["Couldn't load your plan.", "lone-error-stop"],
		])("%s is refused", (text, rule) => {
			expect(copy(text)).toEqual([rule])
		})

		test.each([
			"Mark as cooked",
			"I made it",
			"No matches",
			"Retry",
			"Couldn't load your plan",
			"Couldn't save that. Try again.",
			"Couldn't move that meal because of a safety conflict.",
			"Add a tap of salt",
		])("%s passes", (text) => {
			expect(copy(text)).toEqual([])
		})

		test("JSX text and attributes are held to them too", () => {
			const tsx = (jsx: string) => rules("src/shell/A.tsx", `export const A = () => ${jsx}`)
			expect(tsx("<button>\n\tTry again\n</button>")).toEqual(["retry"])
			expect(tsx('<input placeholder="Tap to search" />')).toEqual(["pointer-verb"])
		})

		test("a receipt has no full stop, wherever the action makes it", () => {
			const ts = (code: string) => rules("src/domains/plan/handlers/a.ts", code)
			expect(ts('export const r = { summary: "Removed from plan." }')).toEqual(["receipt-stop"])
			expect(ts(`export const r = { summary: \`Added \${name}.\` }`)).toEqual(["receipt-stop"])
			expect(ts('export const r = fromWrite(raw, "Moved.")')).toEqual(["receipt-stop"])
			expect(ts('export const r = { summary: "Removed from plan" }')).toEqual([])
		})

		test("what only an agent or a developer reads is left alone", () => {
			const ts = (code: string) => rules("src/domains/plan/actions.ts", code)
			expect(ts('export const a = { description: "Use when the agent plans." }')).toEqual([])
			expect(ts('export const a = z.describe("The meal the agent offered")')).toEqual([])
			expect(ts('throw new Error("Failed to parse")')).toEqual([])
		})
	})
})
