// The toast on a phone: long copy truncates inside the toast lane instead of running off the
// screen (POL: the onboarding failure toast ran past the right edge at 390).
import "../styles/app.css"
import { expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { createToastManager, showToast, Toaster } from "./Toast"

test("on a phone a long toast stays inside its lane and truncates", async () => {
	await page.viewport(390, 844)
	const manager = createToastManager()
	await render(<Toaster toastManager={manager} />)
	// The toast and its lane render in a portal; a toast added before the host subscribes is dropped.
	await expect.poll(() => document.querySelector("[data-slot='toast-viewport']")).toBeTruthy()
	showToast({ message: "Something failed on our side, so try again in a minute." }, manager)
	const toast = page.getByText("Something failed on our side, so try again in a minute.")
	await expect.element(toast).toBeVisible()
	const lane = document.querySelector("[data-slot='toast-viewport']") as Element
	const face = toast.element().closest("[data-slot='toast']") as Element
	const box = face.getBoundingClientRect()
	expect(box.left).toBeGreaterThanOrEqual(lane.getBoundingClientRect().left)
	expect(box.right).toBeLessThanOrEqual(lane.getBoundingClientRect().right)
	expect(box.right).toBeLessThanOrEqual(390)
})
