// Opening the app: the b opens once its slice is there, and the first time the app is ready the opening
// grows over the page that has been drawn, holding nothing up.
import "@/design-system/styles/app.css"
import { beforeEach, expect, test, vi } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"

// Once per visit is kept in the module, so each test loads its own.
let Splash: typeof import("./Splash").Splash
beforeEach(async () => {
	vi.resetModules()
	;({ Splash } = await import("./Splash"))
})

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

test("a slow page inside the app shows the b, and the app around it stays", async () => {
	const { rerender } = await render(
		<div data-shell>
			<Splash />
		</div>,
	)
	await expect.poll(() => document.querySelector("[data-open]")).not.toBeNull()
	await rerender(<div data-shell>Settings</div>)
	expect(veil()).toBeNull()
})

test("nothing grows over the picture of the last screen", async () => {
	const picture = document.createElement("div")
	picture.id = "last-screen"
	document.body.append(picture)
	const { rerender } = await render(<Splash />)
	await expect.poll(() => document.querySelector("[data-open]")).not.toBeNull()
	await rerender(<button type="button">Plan</button>)
	expect(veil()).toBeNull()
	picture.remove()
})
