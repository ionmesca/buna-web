// The web icon catalogue is the native manifest: same names, Fill only where native has an active
// state, Buna's composites included, optical scales carried, and it rebuilds from inputs alone. The
// web's own additions (an icon native has no use for, Fill for a row only the web selects) are
// named in the generator, apart from the native snapshot.
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { ICONS } from "../../src/design-system/icons/catalogue.gen.ts"
import { checkGenerator } from "../check-generated.ts"
import { listRepoFiles, repoRoot } from "../lib/repo.ts"
import iconsGenerator, {
	FIRST_PAINT,
	FIRST_PAINT_ICONS,
	pathsOf,
	WEB_ACTIVE,
	WEB_ICONS,
	withWebIcons,
} from "./icons.generator.ts"

const manifest = JSON.parse(readFileSync(join(repoRoot, "inputs/icon-manifest.json"), "utf8")) as {
	icons: Record<string, { phosphor: string; active: boolean; scale?: number }>
}

/** The files of the slots the frame draws at once: what src/app/slots.ts takes from a domain's
 *  index that the index re-exports straight from a file. */
function eagerSlotFiles(): string[] {
	const read = (path: string) => readFileSync(join(repoRoot, path), "utf8")
	const files: string[] = []
	for (const [, names, domain] of read("src/app/slots.ts").matchAll(
		/import \{([^}]+)\} from "@\/domains\/([a-z-]+)"/g,
	)) {
		const index = listRepoFiles().find((p) =>
			new RegExp(`^src/domains/${domain}/index\\.tsx?$`).test(p),
		)
		if (!index) continue
		for (const name of (names as string).split(",").map((n) => n.trim()))
			for (const [, exported, from] of read(index).matchAll(
				/export \{([^}]+)\} from "\.\/([^"]+)"/g,
			))
				if ((exported as string).split(",").some((e) => e.trim() === name))
					files.push(`src/domains/${domain}/${from}.tsx`)
	}
	return files.filter((path) => listRepoFiles().includes(path))
}

describe("icon catalogue", () => {
	it("has exactly the native semantic names, plus the web's own", () => {
		expect(Object.keys(ICONS).sort()).toEqual(
			[...Object.keys(manifest.icons), ...Object.keys(WEB_ICONS)].sort(),
		)
		expect(Object.keys(ICONS)).toHaveLength(135)
	})

	it("has a Fill glyph exactly where native, or a row only the web selects, has an active state", () => {
		const withFill = Object.entries(ICONS)
			.filter(([, art]) => "fill" in art)
			.map(([n]) => n)
		const active = [
			...Object.entries(manifest.icons)
				.filter(([, i]) => i.active)
				.map(([n]) => n),
			...WEB_ACTIVE,
			...Object.entries(WEB_ICONS)
				.filter(([, i]) => i.active)
				.map(([n]) => n),
		]
		expect(withFill.sort()).toEqual(active.sort())
	})

	it("refuses a web addition that has gone stale against the native manifest", () => {
		const native = manifest.icons as Parameters<typeof withWebIcons>[0]
		expect(() =>
			withWebIcons({ ...native, email: { phosphor: "x", active: false, label: "x" } }),
		).toThrow(/is native now/)
		const { settings: _gone, ...withoutSettings } = native
		expect(() => withWebIcons(withoutSettings)).toThrow(/no longer has/)
		expect(() =>
			withWebIcons({
				...native,
				key: { ...(native.key as (typeof native)[string]), active: true },
			}),
		).toThrow(/active now/)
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
		// The frame draws before the catalogue loads; an icon it names that is missing here would sit
		// as an empty box until then (docs/decisions/2026-10-04-int-bundle.md). The frame is src/shell
		// plus the slots src/app/slots.ts fills eagerly (`export { X } from "./ui/X"` in a domain's
		// index); lazy slots load with their own chunk, after the catalogue. The account button's face is
		// the shared Avatar's, drawn until the person's name is known.
		const named = new Set<string>()
		for (const path of [
			...listRepoFiles().filter((p) => /^src\/shell\/.+\.tsx$/.test(p)),
			...eagerSlotFiles(),
			"src/design-system/components/Avatar.tsx",
		])
			for (const match of readFileSync(join(repoRoot, path), "utf8").matchAll(
				/\b(?:name|icon)="([a-zA-Z]+)"/g,
			))
				named.add(match[1] as string)
		expect(eagerSlotFiles()).toContain("src/domains/library/ui/SidebarCollections.tsx")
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
