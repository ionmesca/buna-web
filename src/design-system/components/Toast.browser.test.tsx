// The toast on a phone: long copy truncates inside the toast lane instead of running off the
// screen (POL: the onboarding failure toast ran past the right edge at 390).
import "../styles/app.css"
import { expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { createToaster, showToast, Toaster } from "./Toast"

test("on a phone a long toast stays inside its lane and truncates", async () => {
	await page.viewport(390, 844)
	const manager = createToaster()
	await render(<Toaster toaster={manager} />)
	// The toast and its lane render in a portal; a toast added before the host subscribes is dropped.
	await expect.poll(() => document.querySelector("[data-slot='toast-region']")).toBeTruthy()
	showToast({ message: "Something failed on our side, so try again in a minute." }, manager)
	const toast = page.getByRole("listitem", {
		name: "Something failed on our side, so try again in a minute.",
	})
	await expect.element(toast).toBeVisible()
	const lane = document.querySelector("[data-slot='toast-region']") as Element
	const face = toast.element()
	const box = face.getBoundingClientRect()
	expect(box.left).toBeGreaterThanOrEqual(lane.getBoundingClientRect().left)
	expect(box.right).toBeLessThanOrEqual(lane.getBoundingClientRect().right)
	expect(box.right).toBeLessThanOrEqual(390)
})

test("the toast's lane is there only with a toast in it, and what it says is still announced", async () => {
	const manager = createToaster()
	await render(<Toaster toaster={manager} />)
	const lane = () => document.querySelector("[data-slot='toast-region']") as HTMLElement
	await expect.poll(lane).toBeTruthy()
	expect(getComputedStyle(lane()).display).toBe("none")
	const id = showToast({ message: "Recipe archived" }, manager)
	await expect.element(page.getByRole("listitem", { name: "Recipe archived" })).toBeVisible()
	const said = () =>
		[...document.querySelectorAll("[aria-live]")].map((node) => node.textContent).join()
	await expect.poll(said).toContain("Recipe archived")
	manager.dismiss(id)
	await expect.poll(() => getComputedStyle(lane()).display).toBe("none")
})

test.each([
	["a phone's sheet", { "data-shape": "drawer" }, 390, "top"],
	["a phone's sheet, the phone turned on its side", { "data-shape": "drawer" }, 874, "top"],
	["the phone's + panel", { "data-shell": "plus" }, 390, "top"],
	["the computer's + panel", { "data-shell": "plus" }, 1280, "foot"],
] as const)("over %s a message stands at the page's right end", async (_, panel, width, end) => {
	await page.viewport(width, 700)
	const manager = createToaster()
	await render(
		<>
			<div {...panel} data-open="" />
			<Toaster toaster={manager} />
		</>,
	)
	await expect.poll(() => document.querySelector("[data-slot='toast-region']")).toBeTruthy()
	showToast({ message: "Recipe archived" }, manager)
	const said = page.getByRole("listitem", { name: "Recipe archived" })
	await expect.element(said).toBeVisible()
	const { top } = said.element().getBoundingClientRect()
	expect(top < 350 ? "top" : "foot").toBe(end)
})
