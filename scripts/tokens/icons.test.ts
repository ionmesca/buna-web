// The web icon catalogue is the native manifest: same names, Fill only where native has an active
// state, Buna's composites included, optical scales carried, and it rebuilds from inputs alone.
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { ICONS } from "../../src/design-system/icons/catalogue.gen.ts"
import { checkGenerator } from "../check-generated.ts"
import { listRepoFiles, repoRoot } from "../lib/repo.ts"
import iconsGenerator, { FIRST_PAINT, FIRST_PAINT_ICONS, pathsOf } from "./icons.generator.ts"

const manifest = JSON.parse(readFileSync(join(repoRoot, "inputs/icon-manifest.json"), "utf8")) as {
	icons: Record<string, { phosphor: string; active: boolean; scale?: number }>
}

describe("icon catalogue", () => {
	it("has exactly the native semantic names", () => {
		expect(Object.keys(ICONS).sort()).toEqual(Object.keys(manifest.icons).sort())
		expect(Object.keys(ICONS)).toHaveLength(130)
	})

	it("has a Fill glyph exactly where native has an active state", () => {
		const withFill = Object.entries(ICONS)
			.filter(([, art]) => "fill" in art)
			.map(([n]) => n)
		const active = Object.entries(manifest.icons)
			.filter(([, i]) => i.active)
			.map(([n]) => n)
		expect(withFill.sort()).toEqual(active.sort())
	})

	it("carries the optical scales and Buna's composite cart glyphs", () => {
		for (const [name, icon] of Object.entries(manifest.icons)) {
			const art = ICONS[name as keyof typeof ICONS] as {
				scale?: number
				regular: readonly string[]
			}
			expect(art.scale, name).toBe(icon.scale)
			if (icon.phosphor.startsWith("buna-")) expect(art.regular.length, name).toBeGreaterThan(1)
		}
	})

	it("refuses art it cannot draw as paths", () => {
		expect(() => pathsOf('<svg><circle r="4"/></svg>', "x")).toThrow(/circle/)
	})

	it("ships in the first chunk the art of exactly the icons the app frame names", () => {
		// The frame (src/shell) draws before the catalogue loads; an icon it names that is missing
		// here would sit as an empty box until then (docs/decisions/2026-10-04-int-bundle.md).
		const named = new Set<string>()
		for (const path of listRepoFiles().filter((p) => /^src\/shell\/.+\.tsx$/.test(p)))
			for (const match of readFileSync(join(repoRoot, path), "utf8").matchAll(
				/\b(?:name|icon)="([a-zA-Z]+)"/g,
			))
				named.add(match[1] as string)
		expect([...named].sort()).toEqual([...FIRST_PAINT_ICONS])
		// The art itself is the catalogue's own line (the byte-for-byte rebuild below holds it).
		const shipped = readFileSync(join(repoRoot, FIRST_PAINT), "utf8")
		const keys = [...shipped.matchAll(/^\t"([a-zA-Z]+)":/gm)].map((m) => m[1])
		expect(keys).toEqual([...FIRST_PAINT_ICONS])
	})

	it("rebuilds byte for byte from inputs/ and the pinned Phosphor package", async () => {
		expect(await checkGenerator(iconsGenerator)).toEqual([])
	})
})
