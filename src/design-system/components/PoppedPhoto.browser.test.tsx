// What the popped photo promises: the kernel stays until the photo is here, the photo then covers
// its frame, and one that can't load is told to the caller, who puts something else there.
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

afterEach(() => void vi.restoreAllMocks())

test("the kernel stays until the photo is here, then the photo opens out of it", async () => {
	let arrive = () => {}
	const decode = HTMLImageElement.prototype.decode
	vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(function (
		this: HTMLImageElement,
	) {
		if (!this.src.endsWith(PHOTO)) return decode.call(this)
		return new Promise<void>((resolve) => {
			arrive = () => resolve(decode.call(this))
		})
	})
	const { container } = await render(tile(PHOTO))
	const kernel = () => container.querySelector("[data-still-life=heatingKernel]")
	expect(kernel()).not.toBeNull()
	expect(container.querySelector("img[alt=Basil]")).toBeNull()
	arrive()
	await expect.poll(() => container.querySelector("img[alt=Basil]")).not.toBeNull()
	expect(kernel()).toBeNull()
	const opening = container
		.getAnimations({ subtree: true })
		.filter((one) => !(one instanceof CSSTransition))
	expect(opening.length).toBeGreaterThan(1)
	for (const one of opening) one.finish()
	const photo = container.querySelector("img[alt=Basil]") as Element
	expect(photo.getBoundingClientRect().width).toBe(240)
	expect(getComputedStyle(photo.closest("span") as Element).clipPath).toBe("none")
})

test("a photo that can't load says so once, and the kernel is still there", async () => {
	const failed = vi.fn()
	const { container } = await render(tile("/art/no-such-photo.webp", failed))
	await expect.poll(() => failed.mock.calls.length).toBe(1)
	expect(container.querySelector("[data-still-life=heatingKernel]")).not.toBeNull()
})
