// What the photo promises: it reaches the edges it is given, the words never move, and a photo that
// can't load leaves the still life in the same box.
import "../styles/app.css"
import { expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { EmptyState } from "./EmptyState"

const screen = () =>
	render(<EmptyState photo="basil-in-leaf" art="cookbook" title="Already in your Library" />)
const title = () => page.getByText("Already in your Library").element().getBoundingClientRect().top

test("fades in once loaded, as wide as its block, and the words don't shift", async () => {
	const { container } = await screen()
	const before = title()
	const photo = container.querySelector("[data-photo-band] img") as HTMLImageElement
	await expect.poll(() => getComputedStyle(photo.parentElement as Element).opacity).toBe("1")
	expect(title()).toBe(before)
	expect(container.querySelector("[data-still-life]")).toBeNull()
	const block = container.firstElementChild as HTMLElement
	expect(photo.getBoundingClientRect().width).toBe(block.getBoundingClientRect().width)
	expect(photo.getBoundingClientRect().left).toBe(block.getBoundingClientRect().left)
})

test("a photo that can't load leaves the still life in its box", async () => {
	const { container } = await screen()
	const before = title()
	container.querySelector("img")?.dispatchEvent(new Event("error"))
	await expect.poll(() => container.querySelector("[data-still-life=cookbook]")).not.toBeNull()
	expect(title()).toBe(before)
})
