// Opening the app: the b opens once its slice is there, and the first time the app is ready the opening
// grows over the page that has been drawn, holding nothing up.
import "@/design-system/styles/app.css"
import { expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { Splash } from "./Splash"

const veil = () => document.querySelector(".buna-veil")

test("the opening grows into the page, once, and leaves nothing behind", async () => {
	const { rerender } = await render(<Splash />)
	const splash = page.getByRole("main", { name: "Loading" })
	await expect.element(splash).toBeVisible()
	await expect.poll(() => document.querySelector("[data-open]")).not.toBeNull()

	await rerender(<button type="button">Plan</button>)
	expect(veil()).not.toBeNull()
	// The page is there under the veil, and can be used at once.
	await page.getByRole("button", { name: "Plan" }).click()
	await expect.poll(veil).toBeNull()

	await rerender(<Splash />)
	await expect.poll(() => document.querySelector("[data-open]")).not.toBeNull()
	await rerender(<button type="button">Plan</button>)
	expect(veil()).toBeNull()
})
