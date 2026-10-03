import { mkdirSync } from "node:fs"
import { join } from "node:path"
import { expect, type Page, test } from "@playwright/test"

// Every story tagged `visual` (one overview per component, plus the foundations), at phone and
// desktop width, in light and dark. One test per mode; each story is a soft assertion so a run
// reports every changed story at once. Reduced motion is emulated and animations are frozen, so a
// shot shows the settled frame.

type Entry = { id: string; title: string; name: string; type: string; tags?: string[] }

const WIDTHS = [390, 1280] as const
const THEMES = ["light", "dark"] as const
const shotsDir = process.env.BUNA_SHOTS_DIR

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

const slug = (s: string) =>
	s
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")

for (const theme of THEMES)
	for (const width of WIDTHS)
		test(`design system stories, ${theme}, ${width} wide`, async ({ page }) => {
			await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme })
			await page.setViewportSize({ width, height: width < 700 ? 844 : 800 })
			const stories = await visualStories(page)
			expect(stories.length, "no stories are tagged visual").toBeGreaterThan(0)
			const errors: string[] = []
			page.on("pageerror", (e) => errors.push(e.message))

			for (const story of stories) {
				await page.goto(`/iframe.html?id=${story.id}&viewMode=story&globals=theme:${theme}`)
				await settle(page)
				const name = `${story.id}--${theme}-${width}.png`
				await expect.soft(page, story.id).toHaveScreenshot(name, { fullPage: true })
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
