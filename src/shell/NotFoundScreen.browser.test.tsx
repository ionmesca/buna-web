// The not-found page at the narrowest phone width: the picture and the words stay inside the
// screen, so the page never scrolls sideways. At wider widths the picture keeps its 320 px width
// and stays centred.
import "@/design-system/styles/app.css"
import { afterEach, expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ActionsProvider, createRegistry, createRunner } from "@/actions"
import { createFakeBackend } from "@/backend/fake"
import { createScreenContext } from "@/context"
import { shellActions } from "./actions"
import { NotFoundScreen } from "./NotFoundScreen"

afterEach(() => page.viewport(414, 896))

async function atWidth(width: number) {
	await page.viewport(width, 844)
	const fake = createFakeBackend()
	const runner = createRunner({
		registry: createRegistry([...shellActions]),
		client: fake.client,
		screen: createScreenContext(),
	})
	const screen = await render(
		<ActionsProvider runner={runner}>
			<NotFoundScreen />
		</ActionsProvider>,
	)
	await expect.element(screen.getByRole("heading", { name: "Nothing here" })).toBeVisible()
	const picture = screen.container.querySelector("main [aria-hidden]") as HTMLElement | null
	expect(picture).not.toBeNull()
	return { screen, picture: picture as HTMLElement }
}

test("at 320 px the page stays within the screen's width", async () => {
	const { screen, picture } = await atWidth(320)
	const scroller = document.scrollingElement as HTMLElement
	expect(scroller.scrollWidth).toBe(320)
	const box = picture.getBoundingClientRect()
	expect(box.left).toBeGreaterThanOrEqual(0)
	expect(box.right).toBeLessThanOrEqual(320)
	expect(box.width).toBeGreaterThan(0)
	screen.unmount()
})

test("at 390 px and 1440 px the picture keeps its 320 px width and stays centred", async () => {
	for (const width of [390, 1440]) {
		const { screen, picture } = await atWidth(width)
		const scroller = document.scrollingElement as HTMLElement
		expect(scroller.scrollWidth).toBe(width)
		const box = picture.getBoundingClientRect()
		expect(box.width).toBe(320)
		expect(Math.abs((box.left + box.right) / 2 - width / 2)).toBeLessThanOrEqual(1)
		screen.unmount()
	}
})
