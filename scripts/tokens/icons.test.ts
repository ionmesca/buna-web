// The web icon catalogue is the native manifest: same names, Fill only where native has an active
// state, Buna's composites included, optical scales carried, and it rebuilds from inputs alone.
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { ICONS } from "../../src/design-system/icons/catalogue.gen.ts"
import { checkGenerator } from "../check-generated.ts"
import { repoRoot } from "../lib/repo.ts"
import iconsGenerator, { pathsOf } from "./icons.generator.ts"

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

	it("rebuilds byte for byte from inputs/ and the pinned Phosphor package", async () => {
		expect(await checkGenerator(iconsGenerator)).toEqual([])
	})
})
