// src/design-system/icons/catalogue.gen.ts from the native icon manifest (inputs/icon-manifest.json)
// and the pinned Phosphor art (@phosphor-icons/core, the exact version native pins), plus Buna's own
// composites in inputs/icons/custom. One icon source with native: same names, same glyphs, same
// optical scale. No @phosphor-icons/react catalogue (its art is not pinned to core).
//
// Two outputs: the whole catalogue, which <Icon> loads after the first chunk, and the art of the
// few icons the app frame draws at first paint, which ships in it (docs/decisions/
// 2026-10-04-int-bundle.md).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { defineGenerator } from "../lib/generator.ts"
import { repoRoot } from "../lib/repo.ts"

export const CATALOGUE = "src/design-system/icons/catalogue.gen.ts"
export const FIRST_PAINT = "src/design-system/icons/first-paint.gen.ts"

/** The icons the frame draws before anything else loads: src/shell (the sidebar, the tab capsule,
 *  the +) and the slots it draws at once (Library's sidebar collections). icons.test.ts keeps this
 *  list equal to the names those files spell out. */
export const FIRST_PAINT_ICONS = [
	"add",
	"avatar",
	"chat",
	"chevronLeft",
	"chevronUp",
	"close",
	"keyboard",
	"library",
	"plan",
	"search",
	"settings",
	"shopping",
	"stack",
] as const

interface ManifestIcon {
	phosphor: string
	active: boolean
	label: string
	scale?: number
}

/**
 * The web's own additions to the native manifest. The native refresh copies the manifest verbatim,
 * so they live here, and the generator refuses one that has gone stale.
 *
 * WEB_ICONS: icons native has no use for. WEB_ACTIVE: native icons the web shows selected, with Fill
 * art (owner ruling: Phosphor Regular, Fill when active), where native draws them Regular only. The
 * Settings section nav and the sidebar's Settings row select these; native's settings rows never do.
 */
export const WEB_ICONS: Readonly<Record<string, ManifestIcon>> = {
	email: { phosphor: "envelope-simple", active: true, label: "Email" },
	energy: { phosphor: "flame", active: false, label: "Calories" },
	tip: { phosphor: "lightbulb", active: true, label: "Tip" },
}
export const WEB_ACTIVE = [
	"account",
	"apps",
	"delete",
	"household",
	"key",
	"keyboard",
	"listNumbers",
	"preferences",
	"settings",
] as const

/** The native manifest with the web's additions applied (and checked). */
export function withWebIcons(native: Record<string, ManifestIcon>): Record<string, ManifestIcon> {
	const icons = { ...native }
	for (const [name, icon] of Object.entries(WEB_ICONS)) {
		if (name in native) throw new Error(`web icon ${name} is native now: drop it from WEB_ICONS`)
		icons[name] = icon
	}
	for (const name of WEB_ACTIVE) {
		const icon = native[name]
		if (!icon) throw new Error(`WEB_ACTIVE names ${name}, which the native manifest no longer has`)
		if (icon.active) throw new Error(`native draws ${name} active now: drop it from WEB_ACTIVE`)
		icons[name] = { ...icon, active: true }
	}
	return icons
}

/** The installed package (a pinned devDependency; its exports map hides package.json). */
const phosphorRoot = () => join(repoRoot, "node_modules/@phosphor-icons/core")

/** Every `d` of an SVG that holds only <path> elements (anything else fails loudly). */
export function pathsOf(svg: string, where: string): string[] {
	const shapes = svg.match(/<(rect|circle|ellipse|line|polyline|polygon|g)\b/)
	if (shapes) throw new Error(`${where}: <${shapes[1]}> is not supported, only <path>`)
	const paths = [...svg.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)].map((m) => m[1] as string)
	if (paths.length === 0) throw new Error(`${where}: no paths`)
	return paths
}

export default defineGenerator({
	name: "icon catalogue",
	inputs: ["inputs/icon-manifest.json", "inputs/icons"],
	outputs: [CATALOGUE, FIRST_PAINT],
	async generate(root) {
		const manifest = JSON.parse(readFileSync(join(root, "inputs/icon-manifest.json"), "utf8")) as {
			phosphor: string
			icons: Record<string, ManifestIcon>
		}
		const pkg = JSON.parse(readFileSync(join(phosphorRoot(), "package.json"), "utf8"))
		if (`@phosphor-icons/core@${pkg.version}` !== manifest.phosphor)
			throw new Error(
				`installed @phosphor-icons/core@${pkg.version}, native pins ${manifest.phosphor}`,
			)
		const art = (weight: "regular" | "fill", glyph: string) => {
			const custom = join(root, "inputs/icons/custom", weight, `${glyph}.svg`)
			const file = existsSync(custom)
				? custom
				: join(
						phosphorRoot(),
						"assets",
						weight,
						weight === "fill" ? `${glyph}-fill.svg` : `${glyph}.svg`,
					)
			return pathsOf(readFileSync(file, "utf8"), `${weight}/${glyph}`)
		}
		const icons = withWebIcons(manifest.icons)
		const entries = Object.entries(icons).sort(([a], [b]) => a.localeCompare(b))
		const line = ([name, icon]: [string, ManifestIcon]) => {
			const fields = [
				`label: ${JSON.stringify(icon.label)}`,
				`regular: ${JSON.stringify(art("regular", icon.phosphor))}`,
				icon.active ? `fill: ${JSON.stringify(art("fill", icon.phosphor))}` : "",
				icon.scale ? `scale: ${icon.scale}` : "",
			].filter(Boolean)
			return `\t${JSON.stringify(name)}: { ${fields.join(", ")} },`
		}
		const missing = FIRST_PAINT_ICONS.filter((name) => !(name in icons))
		if (missing.length > 0) throw new Error(`first-paint icons not in the manifest: ${missing}`)
		const header = [
			"// GENERATED by scripts/tokens/icons.generator.ts from inputs/icon-manifest.json (plus the",
			`// web's own additions there) and ${manifest.phosphor} (Phosphor, MIT). Do not edit.`,
			"",
		]
		const firstPaint = [
			...header,
			"// The art of the icons the app frame draws at first paint; the rest load with catalogue.gen.ts.",
			'import type { IconArt, IconName } from "./catalogue.gen"',
			"",
			"export const FIRST_PAINT_ICONS: Partial<Record<IconName, IconArt>> = {",
			...entries
				.filter(([name]) => (FIRST_PAINT_ICONS as readonly string[]).includes(name))
				.map(line),
			"}",
			"",
		]
		const out = [
			...header,
			"export interface IconArt {",
			"\treadonly label: string",
			"\treadonly regular: readonly string[]",
			"\treadonly fill?: readonly string[]",
			"\treadonly scale?: number",
			"}",
			"",
			"export const ICONS = {",
			...entries.map(line),
			"} as const satisfies Record<string, IconArt>",
			"",
			"export type IconName = keyof typeof ICONS",
			"",
		]
		mkdirSync(dirname(join(root, CATALOGUE)), { recursive: true })
		writeFileSync(join(root, CATALOGUE), out.join("\n"))
		writeFileSync(join(root, FIRST_PAINT), firstPaint.join("\n"))
	},
})
