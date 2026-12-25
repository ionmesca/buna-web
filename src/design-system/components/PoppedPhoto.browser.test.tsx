// What the popped photo promises: the kernel stays until the photo is here, the photo then covers
// its frame, one that takes too long is not waited for, and one that can't load is told to the caller,
// who puts something else there.
import "../styles/app.css"
import { afterEach, expect, test, vi } from "vitest"
import { render } from "vitest-browser-react"
import { PoppedPhoto } from "./PoppedPhoto"

const PHOTO = "/art/photo-bands/basil-in-leaf.webp"
const tile = (src: string, onError?: () => void) => (
	<div className="relative h-45 w-60">
		<PoppedPhoto src={src} alt="Basil" onError={onError} />
	</div>
)
const kernel = (root: Element) => root.querySelector("[data-still-life=heatingKernel]")
const photo = (root: Element) => root.querySelector("img[alt=Basil]")

/** Decoding the photo ahead of time ends as told; its cut-outs' decoding is left alone. */
function decoding(ends: () => Promise<void>) {
	const { decode } = HTMLImageElement.prototype
	vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(function (
		this: HTMLImageElement,
	) {
		return this.src.endsWith(PHOTO) ? ends() : decode.call(this)
	})
}

afterEach(() => {
	vi.useRealTimers()
	vi.restoreAllMocks()
})

test("the kernel stays until the photo is here, then the photo opens out of it", async () => {
	let arrive = () => {}
	const arrived = new Promise<void>((resolve) => {
		arrive = resolve
	})
	decoding(() => arrived)
	const { container } = await render(tile(PHOTO))
	expect(kernel(container)).not.toBeNull()
	expect(photo(container)).toBeNull()
	arrive()
	await expect.poll(() => photo(container)).not.toBeNull()
	expect(kernel(container)).toBeNull()
	const opening = container
		.getAnimations({ subtree: true })
		.filter((one) => !(one instanceof CSSTransition))
	expect(opening.length).toBeGreaterThan(1)
	for (const one of opening) one.finish()
	expect(photo(container)?.getBoundingClientRect().width).toBe(240)
	expect(getComputedStyle(photo(container)?.closest("span") as Element).clipPath).toBe("none")
})

test("a photo that can't be decoded ahead of time still opens", async () => {
	const failed = vi.fn()
	vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
	decoding(() => Promise.reject(new Error("too big")))
	const { container } = await render(tile(PHOTO, failed))
	await vi.waitFor(() => expect(photo(container)).not.toBeNull())
	const shown = photo(container)
	// It is here for good: nothing swaps it once the wait would have been over.
	await vi.advanceTimersByTimeAsync(6000)
	expect(photo(container)).toBe(shown)
	expect(failed).not.toHaveBeenCalled()
})

test("a photo that takes too long is no longer waited for: the kernel goes", async () => {
	vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
	decoding(() => new Promise(() => {}))
	const { container } = await render(tile(PHOTO))
	expect(kernel(container)).not.toBeNull()
	await vi.advanceTimersByTimeAsync(5000)
	vi.useRealTimers()
	await expect.poll(() => kernel(container)).toBeNull()
	expect(photo(container)).not.toBeNull()
})

test("a photo that can't load says so once, and the kernel is still there", async () => {
	const failed = vi.fn()
	const { container } = await render(tile("/art/no-such-photo.webp", failed))
	await expect.poll(() => failed.mock.calls.length).toBe(1)
	expect(kernel(container)).not.toBeNull()
})
