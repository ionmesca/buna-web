// `cn` must know every Buna token name, or it merges the wrong classes: the stock rules read
// `text-row-title` as a colour (dropping the type role beside `text-label-primary`) and never merge
// `p-xl` with `p-lg`. Names are read from the generated CSS, so a new token cannot slip past.
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { cn } from "./cn"

const css = readFileSync(join(import.meta.dirname, "tokens", "tokens.gen.css"), "utf8")
const names = (ns: string) => [
	...new Set(
		[...css.matchAll(new RegExp(`--${ns}-([a-z][a-z0-9-]*?):`, "g"))]
			.map((m) => m[1] as string)
			.filter((n) => !n.includes("--") && n !== "*"),
	),
]

const roles = names("text")
const pairs = (list: string[]) => list.slice(1).map((b, i) => [list[i] as string, b] as const)

describe("cn knows the Buna tokens", () => {
	it("found the namespaces it checks", () => {
		expect(roles).toContain("row-title")
		expect(names("shadow")).toContain("hairline")
		expect(names("radius")).toContain("capsule")
		expect(names("spacing")).toContain("row-gap")
		expect(names("ease")).toContain("snappy")
	})

	it("a type role and a colour are different groups", () => {
		for (const r of roles)
			expect(cn(`text-${r} text-label-primary`), r).toBe(`text-${r} text-label-primary`)
	})

	it("the later of two values in one group wins", () => {
		const groups: Array<[string, string]> = [
			["text", "text"],
			["shadow", "shadow"],
			["radius", "rounded"],
			["spacing", "p"],
			["spacing", "gap"],
			["ease", "ease"],
			["leading", "leading"],
		]
		for (const [ns, prefix] of groups)
			for (const [a, b] of pairs(names(ns)))
				expect(cn(`${prefix}-${a} ${prefix}-${b}`), `${prefix}-${a} vs ${prefix}-${b}`).toBe(
					`${prefix}-${b}`,
				)
	})

	it("different groups survive together", () => {
		expect(cn("p-xl gap-sm rounded-card shadow-hairline text-caption")).toBe(
			"p-xl gap-sm rounded-card shadow-hairline text-caption",
		)
		expect(cn("bg-card bg-muted")).toBe("bg-muted")
		expect(cn("max-w-xl max-w-md")).toBe("max-w-md")
	})
})
