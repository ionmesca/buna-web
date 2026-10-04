// Renders the PNG icons from art.ts in headless Chromium (Playwright, already a dev dependency), then
// records each PNG's hash and the SVG it came from, so pwa.test.ts can tell when they fall behind.
//
//   bun scripts/pwa/render-icons.ts      after a change to the B mark, the logo colour or art.ts
//
// Run `bun run gen` first if art.ts changed (the manifest and SVG icon are generated there).
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { chromium } from "playwright"
import { repoRoot } from "../lib/repo.ts"
import { iconSvg, PNG_ICONS, RENDERED_FROM, sha256 } from "./art.ts"

const browser = await chromium.launch()
try {
	const page = await browser.newPage({ deviceScaleFactor: 1 })
	const receipt: Record<string, { svg: string; png: string }> = {}
	for (const icon of PNG_ICONS) {
		const svg = iconSvg(icon.shape)
		await page.setViewportSize({ width: icon.size, height: icon.size })
		await page.setContent(
			`<style>html,body{margin:0;background:transparent}svg{display:block;width:${icon.size}px;height:${icon.size}px}</style>${svg}`,
		)
		const path = join(repoRoot, icon.file)
		await page.locator("svg").screenshot({
			path,
			// The rounded square's corners stay transparent; full-bleed icons are opaque anyway.
			omitBackground: icon.shape === "rounded",
		})
		receipt[icon.file] = { svg: sha256(svg), png: sha256(readFileSync(path)) }
		console.log(`${icon.file}  ${icon.size}px ${icon.shape}`)
	}
	writeFileSync(join(repoRoot, RENDERED_FROM), `${JSON.stringify(receipt, null, 2)}\n`)
} finally {
	await browser.close()
}
