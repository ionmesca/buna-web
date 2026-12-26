// An import's picture as the import goes along: a kernel while it is read, then its photo, which pops
// out of the kernel once and never again.
import "@/design-system/styles/app.css"
import { expect, test } from "vitest"
import { render } from "vitest-browser-react"
import { SourcePicture } from "./SourcePicture"

const FIRST = "/art/photo-bands/basil-in-leaf.webp"
const SECOND = "/art/plates/bowl-wave-onion-512.webp"

const tile = (imageUrl?: string, comesIn = true) => (
	<SourcePicture
		job={{ platform: "web", intake: "url", url: "https://example.com/soup", imageUrl }}
		stillLife={comesIn ? "heatingKernel" : "dudKernel"}
		comesIn={comesIn}
		marked
		className="aspect-[4/3] w-60"
	/>
)
const shows = (root: Element, src: string) =>
	expect.poll(() => root.querySelector(`img[src="${src}"]`)).not.toBeNull()
const popping = (root: Element) =>
	root.querySelector("[data-still-life], [data-sprite=popcorn]") !== null

test("a photo that comes in while its kernel is on show pops out of it, a later one doesn't", async () => {
	const { container, rerender } = await render(tile())
	expect(container.querySelector("[data-still-life=heatingKernel]")).not.toBeNull()
	await rerender(tile(FIRST))
	await shows(container, FIRST)
	expect(popping(container)).toBe(true)
	await rerender(tile(SECOND))
	await shows(container, SECOND)
	expect(popping(container)).toBe(false)
})

test("a photo that was there already is only a photo", async () => {
	const { container } = await render(tile(FIRST))
	await shows(container, FIRST)
	expect(popping(container)).toBe(false)
})

test("an import that failed doesn't pop, whatever photo it found", async () => {
	const { container, rerender } = await render(tile())
	await rerender(tile(FIRST, false))
	await shows(container, FIRST)
	expect(popping(container)).toBe(false)
})
