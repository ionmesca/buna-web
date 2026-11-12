// The installable app's art and manifest, built from the one B mark (src/design-system/art/
// beet-mark.ts) and the design tokens, so the home-screen icon cannot drift from the sidebar logo.
// Pure: no disk, no browser. pwa.generator.ts writes the text files; render-icons.ts rasterises
// the PNGs in Chromium; pwa.test.ts checks what shipped.
import { createHash } from "node:crypto"
import { BEET_MARK, BEET_MARK_CONTAINER } from "../../src/design-system/art/beet-mark.ts"
import { colors } from "../../src/design-system/tokens/tokens.gen.ts"

/**
 * rounded   the logo square (25% corners, transparent outside): tabs, desktop installs.
 * square    full bleed and opaque: iOS masks the home-screen icon itself, and a squircle inside
 *           Apple's squircle reads as a mistake; transparency there turns black.
 * maskable  full bleed; the launcher crops to its own shape, so the visible container is the
 *           80% safe circle and the clear-space rule applies inside it (owner ruling 2026-10-03).
 */
export type IconShape = "rounded" | "square" | "maskable"

export const LOGO = colors.logo.light.hex
export const INK = colors["ink-on-solid"].light.hex
/** The page ground in each scheme: the browser chrome (theme-color) and the launch splash. */
export const GROUND = { light: colors.background.light.hex, dark: colors.background.dark.hex }

/** The container the mark is placed in, as fractions of the canvas side. */
export function containerOf(shape: IconShape): { inset: number; side: number } {
	return shape === "maskable" ? { inset: 0.1, side: 0.8 } : { inset: 0, side: 1 }
}

const num = (value: number) => String(Number(value.toFixed(4)))

/** The icon as a 100-unit SVG: the logo square, the mark in ink-on-solid by the clear-space rule. */
export function iconSvg(shape: IconShape): string {
	const { boxHeight, centreX, centreY, radius } = BEET_MARK_CONTAINER
	const { inset, side } = containerOf(shape)
	const unit = (boxHeight * side * 100) / BEET_MARK.height
	const x = (inset + centreX * side) * 100 - (BEET_MARK.width / 2) * unit
	const y = (inset + centreY * side) * 100 - (BEET_MARK.height / 2) * unit
	const rx = shape === "rounded" ? radius * 100 : 0
	return [
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">`,
		"<title>Buna</title>",
		`<rect width="100" height="100" rx="${num(rx)}" fill="${LOGO}"/>`,
		`<path transform="translate(${num(x)} ${num(y)}) scale(${num(unit)})" d="${BEET_MARK.path}" fill="none" stroke="${INK}" stroke-width="${BEET_MARK.stroke}" stroke-linecap="round" stroke-linejoin="round"/>`,
		"</svg>",
		"",
	].join("\n")
}

export interface PngIcon {
	/** Repo-relative path under public/. */
	file: string
	size: number
	shape: IconShape
	/** Listed in the manifest with this purpose; omitted for icons only index.html links. */
	purpose?: "any" | "maskable"
}

export const PNG_ICONS: readonly PngIcon[] = [
	{ file: "public/icons/icon-192.png", size: 192, shape: "rounded", purpose: "any" },
	{ file: "public/icons/icon-512.png", size: 512, shape: "rounded", purpose: "any" },
	{ file: "public/icons/icon-maskable-512.png", size: 512, shape: "maskable", purpose: "maskable" },
	{ file: "public/icons/apple-touch-icon.png", size: 180, shape: "square" },
	{ file: "public/icons/favicon-32.png", size: 32, shape: "rounded" },
]

export const SVG_ICON = "public/icons/buna.svg"
export const MANIFEST = "public/manifest.webmanifest"
/** Each PNG's hash and the SVG it was rendered from (render-icons.ts writes it; pwa.test.ts
 * flags a PNG that is stale, or a receipt committed without its PNG). */
export const RENDERED_FROM = "scripts/pwa/rendered-from.json"
export const sha256 = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex")

/** The public URL of a file under public/. */
export const urlOf = (file: string) => file.replace(/^public/, "")

export function webManifest() {
	return {
		id: "/",
		name: "Buna",
		short_name: "Buna",
		description: "Plan meals with your agent, then shop and cook.",
		lang: "en",
		dir: "ltr",
		start_url: "/plan",
		scope: "/",
		display: "standalone",
		background_color: GROUND.light,
		// Chrome on Android paints the system navigation bar of an installed app from this one
		// colour and ignores the per-scheme metas, so a light value showed a cream strip under the
		// dark app (12 Nov 2026). Dark under a light page reads as the phone's own bar; the reverse
		// glared. docs/decisions/2026-10-04-int-pwa.md, decision 1.
		theme_color: GROUND.dark,
		categories: ["food", "lifestyle"],
		icons: [
			...PNG_ICONS.filter((icon) => icon.purpose).map((icon) => ({
				src: urlOf(icon.file),
				sizes: `${icon.size}x${icon.size}`,
				type: "image/png",
				purpose: icon.purpose,
			})),
			{ src: urlOf(SVG_ICON), sizes: "any", type: "image/svg+xml", purpose: "any" },
		],
	}
}
