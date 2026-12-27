import "../styles/app.css"
import { Activity, useState } from "react"
import { expect, test, vi } from "vitest"
import { render } from "vitest-browser-react"
import { plateFor, plateSrc } from "../art/plates"
import { FadeImage, ImageFrame } from "./FadeImage"

const photo = plateSrc(plateFor(undefined), true)
const shimmer = () => document.querySelector("[data-shimmer]")
const frame = (src: string) =>
	render(
		<ImageFrame className="size-16">
			<FadeImage src={src} alt="Soup" />
		</ImageFrame>,
	)

test("a photo still on its way shimmers after the grace, then the shimmer goes", async () => {
	const screen = await frame(`${photo}?late=${Date.now()}`)
	const sheen = shimmer()
	// Held back at first: a picture that comes quickly never flashes a loading state.
	if (sheen) expect(Number(getComputedStyle(sheen).opacity)).toBeLessThan(0.1)
	await vi.waitFor(() => expect(shimmer()).toBeNull())
	await expect.element(screen.getByRole("img", { name: "Soup" })).toBeVisible()
})

test("a photo that has not come yet keeps shimmering", async () => {
	await render(
		<ImageFrame className="mt-[6000px] size-16">
			<FadeImage src={`${photo}?far=${Date.now()}`} alt="Soup" loading="lazy" />
		</ImageFrame>,
	)
	await vi.waitFor(() =>
		expect(Number(getComputedStyle(shimmer() as Element).opacity)).toBeGreaterThan(0.9),
	)
})

test("a photo that fails stops shimmering and leaves the plain ground", async () => {
	const screen = await frame("data:image/png;base64,")
	await vi.waitFor(() => expect(shimmer()).toBeNull())
	expect(document.getAnimations()).toHaveLength(0)
	await expect.element(screen.getByRole("img", { name: "Soup" })).toBeInTheDocument()
})

test("a photo that fails keeps the glyph that stood in for it", async () => {
	const screen = await render(
		<ImageFrame className="size-16">
			<FadeImage src="data:image/png;base64," alt="" waiting={<span>S</span>} />
		</ImageFrame>,
	)
	await vi.waitFor(() => expect(document.images[0]?.complete).toBe(true))
	await expect.element(screen.getByText("S")).toBeVisible()
})

test("a photo missed while its page waits hidden is asked for again as the page shows", async () => {
	function Card() {
		const [failed, setFailed] = useState(false)
		if (failed) return <p>No photo</p>
		return <FadeImage src="data:image/png;base64," alt="" onError={() => setFailed(true)} />
	}
	const page = (mode: "hidden" | "visible") => (
		<Activity mode={mode}>
			<Card />
		</Activity>
	)
	const screen = await render(page("hidden"))
	await vi.waitFor(() => expect(document.images[0]?.complete).toBe(true))
	await new Promise(requestAnimationFrame)
	expect(screen.getByText("No photo").elements()).toHaveLength(0)
	await screen.rerender(page("visible"))
	await expect.element(screen.getByText("No photo")).toBeVisible()
})

test("a cached photo is there at once, with no shimmer and no fade", async () => {
	const warm = new Image()
	warm.src = photo
	await warm.decode()
	const screen = await frame(photo)
	expect(shimmer()).toBeNull()
	const image = screen.getByRole("img", { name: "Soup" }).element()
	expect(getComputedStyle(image.parentElement as Element).opacity).toBe("1")
})
