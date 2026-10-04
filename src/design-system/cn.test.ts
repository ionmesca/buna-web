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
	it.each([
		["hover:p-xl hover:p-sm", "hover:p-sm"],
		["md:rounded-card md:rounded-capsule", "md:rounded-capsule"],
		["p-2 px-4 p-[13px]", "p-[13px]"],
		["text-[length:13px] text-label-primary", "text-[length:13px] text-label-primary"],
		["text-body/6 leading-8", "text-body/6 leading-8"],
		["p-2! p-4! p-6", "p-4! p-6"],
		["mask-type-alpha mask-type-luminance", "mask-type-luminance"],
		["custom-one custom-two", "custom-one custom-two"],
	])("full compiled rules preserve %s", (input, expected) => {
		expect(cn(input)).toBe(expected)
	})

	it("merges runtime-built values and nested conditional inputs", () => {
		const amount = 37
		expect(cn("p-xl", [false, `p-[${amount}px]`], { "rounded-card": true })).toBe(
			"p-[37px] rounded-card",
		)
	})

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
