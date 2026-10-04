// What makes Buna installable, checked on the files that ship: the manifest, every icon's pixels
// (the B's clear space, measured like BeetMark.browser.test.tsx), index.html's head, and the
// Vercel rewrite that must never answer an icon or the manifest with the SPA shell.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { colors } from "../../src/design-system/tokens/tokens.gen.ts"
import { repoRoot } from "../lib/repo.ts"
import {
	containerOf,
	type IconShape,
	iconSvg,
	MANIFEST,
	PNG_ICONS,
	RENDERED_FROM,
	sha256,
} from "./art.ts"
import { type Png, pngSize, readPng } from "./png.ts"

const read = (file: string) => readFileSync(join(repoRoot, file))
const publicFile = (url: string) => `public${url}`

/** The white B's ink inside the icon's visible container (the whole square, or the maskable
 * safe circle), from the red channel: logo green is 0x3F, the ink 0xFF. */
function measureInk({ width, rgba }: Png, shape: IconShape) {
	const { inset, side } = containerOf(shape)
	let mass = 0
	let sumX = 0
	let sumY = 0
	let top = width
	let bottom = 0
	for (let y = 0; y < width; y++)
		for (let x = 0; x < width; x++) {
			const at = (y * width + x) * 4
			if (rgba[at + 3] !== 255) continue // the rounded square's clear corners carry no ink
			const ink = Math.min(1, Math.max(0, ((rgba[at] ?? 0) - 0x3f) / (0xff - 0x3f)))
			if (ink === 0) continue
			mass += ink
			sumX += (x + 0.5) * ink
			sumY += (y + 0.5) * ink
			if (ink > 0.5) {
				top = Math.min(top, y)
				bottom = Math.max(bottom, y + 1)
			}
		}
	const box = side * width
	const origin = inset * width
	return {
		height: (bottom - top) / box,
		x: (sumX / mass - origin) / box,
		y: (sumY / mass - origin) / box,
	}
}

const alphaAt = ({ width, rgba }: Png, x: number, y: number) => rgba[(y * width + x) * 4 + 3]

describe("the web app manifest", () => {
	const manifest = JSON.parse(read(MANIFEST).toString("utf8"))

	it("installs as Buna, standalone, opening on the Plan", () => {
		expect(manifest).toMatchObject({
			id: "/",
			name: "Buna",
			short_name: "Buna",
			start_url: "/plan",
			scope: "/",
			display: "standalone",
		})
		expect(existsSync(join(repoRoot, "src/routes/plan.tsx"))).toBe(true)
	})

	it("launches on the light page ground", () => {
		expect(manifest.background_color).toBe(colors.background.light.hex)
		expect(manifest.theme_color).toBe(colors.background.light.hex)
	})

	it("lists 192 and 512 PNGs for any purpose, a 512 maskable PNG and the vector icon", () => {
		const listed = manifest.icons.map(
			(icon: { sizes: string; type: string; purpose: string }) =>
				`${icon.sizes} ${icon.type} ${icon.purpose}`,
		)
		expect(listed).toEqual([
			"192x192 image/png any",
			"512x512 image/png any",
			"512x512 image/png maskable",
			"any image/svg+xml any",
		])
	})

	it("points every icon at a file of the size it claims", () => {
		for (const icon of manifest.icons as { src: string; sizes: string; type: string }[]) {
			const bytes = read(publicFile(icon.src))
			if (icon.type === "image/svg+xml") {
				expect(bytes.toString("utf8")).toContain("<svg")
				continue
			}
			const { width, height } = pngSize(bytes)
			expect(`${width}x${height}`).toBe(icon.sizes)
		}
	})
})

describe("the PNG icons", () => {
	const rendered = JSON.parse(read(RENDERED_FROM).toString("utf8")) as Record<
		string,
		{ svg: string; png: string }
	>

	for (const icon of PNG_ICONS)
		it(`${icon.file} is ${icon.size}px, rendered from today's mark`, () => {
			const bytes = read(icon.file)
			expect(pngSize(bytes)).toEqual({ width: icon.size, height: icon.size })
			// Stale: run `bun scripts/pwa/render-icons.ts` after changing the mark or the logo colour,
			// and commit the PNGs with the receipt.
			expect(rendered[icon.file]).toEqual({ svg: sha256(iconSvg(icon.shape)), png: sha256(bytes) })
		})

	// Below 180px a pixel is more than the tolerance; the 32px tab icon shares the 192's art.
	for (const icon of PNG_ICONS.filter(({ size }) => size >= 180))
		it(`${icon.file} keeps the B at 56% of its container, centroid (50%, 49%)`, () => {
			const ink = measureInk(readPng(read(icon.file)), icon.shape)
			expect(ink.height).toBeGreaterThan(0.55)
			expect(ink.height).toBeLessThan(0.57)
			expect(Math.abs(ink.x - 0.5)).toBeLessThan(0.01)
			expect(Math.abs(ink.y - 0.49)).toBeLessThan(0.01)
		})

	it("keeps the touch and maskable icons opaque to the edge, the logo square's corners clear", () => {
		for (const icon of PNG_ICONS) {
			const png = readPng(read(icon.file))
			const corner = alphaAt(png, 0, 0)
			if (icon.shape === "rounded") expect(corner, icon.file).toBe(0)
			else
				expect(
					png.rgba.every((value, i) => i % 4 !== 3 || value === 255),
					icon.file,
				).toBe(true)
		}
	})
})

describe("index.html", () => {
	const html = read("index.html").toString("utf8")
	const tags = (name: string) =>
		[...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "g"))].map(String)
	const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1]
	const links = tags("link").map((tag) => ({
		rel: attr(tag, "rel"),
		href: attr(tag, "href") ?? "",
		type: attr(tag, "type"),
	}))
	const meta = (name: string) => tags("meta").filter((tag) => attr(tag, "name") === name)

	it("links the manifest, the vector and 32px tab icons and the touch icon, all present", () => {
		expect(
			links.filter((l) => l.rel !== "stylesheet").map((l) => `${l.rel} ${l.type ?? ""}`),
		).toEqual(
			expect.arrayContaining([
				"manifest ",
				"icon image/svg+xml",
				"icon image/png",
				"apple-touch-icon ",
			]),
		)
		for (const { href } of links)
			expect(existsSync(join(repoRoot, publicFile(href))), href).toBe(true)
		const touch = links.find((l) => l.rel === "apple-touch-icon")?.href ?? ""
		expect(pngSize(read(publicFile(touch)))).toEqual({ width: 180, height: 180 })
	})

	it("tints the browser chrome with the page ground in each scheme", () => {
		const tint = Object.fromEntries(
			meta("theme-color").map((tag) => [attr(tag, "media"), attr(tag, "content")]),
		)
		expect(tint).toEqual({
			"(prefers-color-scheme: light)": colors.background.light.hex,
			"(prefers-color-scheme: dark)": colors.background.dark.hex,
		})
	})

	it("runs standalone on iOS under an opaque status bar that takes the theme colour", () => {
		expect(attr(meta("apple-mobile-web-app-capable")[0] ?? "", "content")).toBe("yes")
		expect(attr(meta("mobile-web-app-capable")[0] ?? "", "content")).toBe("yes")
		expect(attr(meta("apple-mobile-web-app-title")[0] ?? "", "content")).toBe("Buna")
		// black-translucent would draw white status text over the light ground.
		expect(attr(meta("apple-mobile-web-app-status-bar-style")[0] ?? "", "content")).toBe("default")
	})
})

describe("vercel.json", () => {
	const { rewrites } = JSON.parse(read("vercel.json").toString("utf8")) as {
		rewrites: { source: string; destination: string }[]
	}
	const shell = rewrites.filter((r) => r.destination === "/index.html")
	// The source has no named parameters, so path-to-regexp reads it as this plain pattern.
	const toShell = (path: string) => shell.some((r) => new RegExp(`^${r.source}$`).test(path))

	it("never answers a public file (or a missing one under a public folder) with the app shell", () => {
		for (const entry of readdirSync(join(repoRoot, "public"))) {
			const folder = statSync(join(repoRoot, "public", entry)).isDirectory()
			const path = folder ? `/${entry}/missing.png` : `/${entry}`
			expect(toShell(path), path).toBe(false)
		}
	})

	it("sends app routes to the shell", () => {
		for (const path of [
			"/",
			"/plan",
			"/recipes/r1/cook",
			"/settings/general",
			"/icons-of-the-plan",
		])
			expect(toShell(path), path).toBe(true)
	})
})
