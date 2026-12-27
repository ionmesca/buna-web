// Never the stock shadcn look (owner ruling 6, ADR 0007): no stock colour tokens or classes, no
// `.dark` class theme, no oklch, no lucide, no raw colour literals outside the generated tokens.
import { describe, expect, it } from "vitest"
import { listRepoFiles, readSources } from "../lib/repo.ts"
import { findStockStyles } from "./stock-styles.ts"

describe("no stock styles", () => {
	const files = readSources(
		listRepoFiles().filter(
			(p) => /^(src|\.storybook|index\.html)/.test(p) && /\.(tsx?|css|html|mdx)$/.test(p),
		),
	)

	it("finds nothing stock anywhere in the app, the design system or Storybook", () => {
		expect(findStockStyles(files)).toEqual([])
	})

	it("catches each banned form (guards the guard)", () => {
		const bad = [
			["src/a.css", ":root { --primary: oklch(0.2 0 0) }"],
			["src/b.css", ".dark { --background: red }"],
			["src/c.css", "@custom-variant dark (&:is(.dark *));"],
			["src/d.tsx", 'import { X } from "lucide-react"'],
			["src/e.tsx", '<div className="bg-zinc-900 text-white" />'],
			["src/f.tsx", '<div className="dark:bg-card" />'],
			["src/g.tsx", '<div className="bg-primary text-primary-foreground" />'],
			["src/h.tsx", '<div style={{ color: "#2B7C37" }} />'],
			["src/i.tsx", '<div className="bg-[#fff]" />'],
			["src/k.tsx", '<div className="bg-[color:var(--x)] text-[rgb(0_0_0)]" />'],
			["src/j.css", ".x { color: rgb(0 0 0 / 0.5) }"],
		].map(([path, text]) => ({ path: path as string, text: text as string }))
		const found = new Set(findStockStyles(bad).map((v) => v.file))
		expect([...found].sort()).toEqual(bad.map((f) => f.path).sort())
	})

	it("lets token-driven arbitrary values through", () => {
		const ok = [
			'<div className="transition-[color,background-color] duration-(--dur-color)" />',
			'<div className="bg-(--color-card) shadow-[0_0_0_1px_var(--color-separator)]" />',
		].map((text, i) => ({ path: `src/ok${i}.tsx`, text }))
		expect(findStockStyles(ok)).toEqual([])
	})
})
