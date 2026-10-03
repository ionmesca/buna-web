import { mkdirSync } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"
import { expect, type Page, test } from "@playwright/test"

// Every story tagged `visual` (one overview per component, plus the foundations) in the four modes
// the app ships: phone (390, comfortable type) and desktop (1280, compact type), light and dark.
// One test per mode; each story is a soft assertion, so a run reports every changed story at once.
// Each story also runs axe in that mode, so dark and compact get the accessibility check that the
// Storybook test run (light, comfortable) cannot give them. Reduced motion is emulated and
// animations are frozen, so a shot shows the settled frame.

type Entry = { id: string; title: string; name: string; type: string; tags?: string[] }
type AxeViolation = { id: string; impact: string; nodes: Array<{ target: string[] }> }

const MODES = [
	{ width: 390, height: 844, density: "comfortable" },
	{ width: 1280, height: 800, density: "compact" },
] as const
const THEMES = ["light", "dark"] as const
const shotsDir = process.env.BUNA_SHOTS_DIR
const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js")

async function visualStories(page: Page): Promise<Entry[]> {
	const response = await page.request.get("/index.json")
	const { entries } = (await response.json()) as { entries: Record<string, Entry> }
	return Object.values(entries).filter((e) => e.type === "story" && e.tags?.includes("visual"))
}

async function settle(page: Page) {
	await page.waitForFunction(() => {
		const root = document.querySelector("#storybook-root")
		const images = [...document.images]
		return (
			!!root &&
			root.childElementCount > 0 &&
			images.every((i) => i.complete && (i.naturalWidth > 0 || !i.currentSrc))
		)
	})
	await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

/** axe over the whole document (overlays portal out of #storybook-root). Page-structure rules are off:
 * a story is a fragment, not a page, as in the Storybook a11y addon. */
const PAGE_RULES = ["region", "landmark-one-main", "page-has-heading-one"]
async function axeViolations(page: Page): Promise<string[]> {
	await page.addScriptTag({ path: axePath })
	const violations = await page.evaluate(async (pageRules) => {
		const axe = (
			window as unknown as { axe: { run: (c: unknown, o: unknown) => Promise<unknown> } }
		).axe
		const rules = Object.fromEntries(pageRules.map((id) => [id, { enabled: false }]))
		// Storybook's a11y addon runs axe after each render; wait for it rather than collide.
		for (let attempt = 0; ; attempt++) {
			try {
				const result = (await axe.run(document, { rules })) as { violations: AxeViolation[] }
				return result.violations
			} catch (error) {
				if (attempt > 50 || !String(error).includes("already running")) throw error
				await new Promise((r) => setTimeout(r, 100))
			}
		}
	}, PAGE_RULES)
	return (violations as AxeViolation[]).map(
		(v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
	)
}

const slug = (s: string) =>
	s
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")

for (const theme of THEMES)
	for (const { width, height, density } of MODES)
		test(`design system stories, ${theme}, ${width} wide, ${density}`, async ({ page }) => {
			await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme })
			await page.setViewportSize({ width, height })
			const stories = await visualStories(page)
			expect(stories.length, "no stories are tagged visual").toBeGreaterThan(0)
			const errors: string[] = []
			page.on("pageerror", (e) => errors.push(e.message))

			for (const story of stories) {
				const globals = `theme:${theme};density:${density}`
				await page.goto(`/iframe.html?id=${story.id}&viewMode=story&globals=${globals}`)
				await settle(page)
				const name = `${story.id}--${theme}-${width}.png`
				await expect.soft(page, story.id).toHaveScreenshot(name, { fullPage: true })
				expect.soft(await axeViolations(page), `axe: ${story.id}`).toEqual([])
				if (shotsDir) {
					const dir = join(shotsDir, slug(story.title))
					mkdirSync(dir, { recursive: true })
					await page.screenshot({
						path: join(dir, `${slug(story.name)}-${theme}-${width}.png`),
						fullPage: true,
						animations: "disabled",
					})
				}
			}
			expect(errors, "page errors while rendering stories").toEqual([])
		})
