/**
 * Screenshots for review (B1 runner; each package owns `e2e/shots/<domain>.shots.ts`).
 *
 *   bun run shots <domain>     e.g. `bun run shots plan` (a --grep on the domain; no `--`)
 *   bun run shots .            every domain
 *
 * Writes `shots/<domain>/<name>-<w>x<h>-<scheme>.png` for 390x844 and 1440x900, light and dark,
 * on the seeded lane, signed in as the owner, with reduced motion so frames are settled.
 */
import { readdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { expect, type Page, test } from "@playwright/test"

export type Shot = {
	/** File-name part, kebab-case: `plan-list`, `plus-open`. */
	name: string
	/** App path to open, e.g. `/plan` or `/recipes/lemon-rice?cook=1`. */
	path: string
	/** Optional steps after load (open a sheet, type in a field). */
	setup?: (page: Page) => Promise<void>
	/** Optional: only one frame size. */
	only?: "phone" | "desktop"
}

const VIEWPORTS = {
	phone: { width: 390, height: 844 },
	desktop: { width: 1440, height: 900 },
} as const
const SCHEMES = ["light", "dark"] as const

const here = dirname(fileURLToPath(import.meta.url))
const shotsDir = join(here, "shots")
const outDir = join(here, "..", "shots")

const domainFiles = readdirSync(shotsDir)
	.filter((file) => file.endsWith(".shots.ts"))
	.sort()

for (const file of domainFiles) {
	const domain = file.replace(/\.shots\.ts$/, "")
	test.describe(domain, () => {
		test(`${domain} shots`, async ({ page }) => {
			const module = (await import(pathToFileURL(join(shotsDir, file)).href)) as { shots?: Shot[] }
			expect(module.shots, `${file} exports \`shots\``).toBeDefined()
			// One test per domain, so its time grows with its frames: a few seconds each, never under 30 s.
			const frames = (module.shots ?? []).reduce(
				(sum, shot) => sum + (shot.only ? 1 : Object.keys(VIEWPORTS).length) * SCHEMES.length,
				0,
			)
			test.setTimeout(Math.max(30_000, frames * 5_000))
			for (const shot of module.shots ?? []) {
				for (const [frame, viewport] of Object.entries(VIEWPORTS)) {
					if (shot.only && shot.only !== frame) continue
					for (const scheme of SCHEMES) {
						await page.setViewportSize(viewport)
						await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
						await page.goto(shot.path)
						await page.evaluate(() => document.fonts.ready)
						await shot.setup?.(page)
						await page.waitForLoadState("networkidle")
						await page.screenshot({
							path: join(
								outDir,
								domain,
								`${shot.name}-${viewport.width}x${viewport.height}-${scheme}.png`,
							),
							animations: "disabled",
						})
					}
				}
			}
		})
	})
}
