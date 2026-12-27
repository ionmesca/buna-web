// The clear space, measured off the rendered pixels like native BunaIconTests: on its square the b
// is 63% of the side tall and stands in the middle, measured by its edges.
import "../styles/app.css"
import { describe, expect, it } from "vitest"
import { render } from "vitest-browser-react"
import { BunaTile } from "./BunaMark"

/** Rasterises the tile's mark alone (ground removed, ink black) and measures its alpha. */
async function measureInk(svg: SVGSVGElement, side: number) {
	const clone = svg.cloneNode(true) as SVGSVGElement
	clone.setAttribute("width", String(side))
	clone.setAttribute("height", String(side))
	for (const ground of clone.querySelectorAll("[data-ground]")) ground.remove()
	const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" })
	const image = new Image()
	image.src = URL.createObjectURL(blob)
	await image.decode()
	const canvas = document.createElement("canvas")
	canvas.width = side
	canvas.height = side
	const context = canvas.getContext("2d")
	if (!context) throw new Error("no 2d context")
	context.drawImage(image, 0, 0, side, side)
	const { data } = context.getImageData(0, 0, side, side)
	let [left, right, top, bottom] = [side, 0, side, 0]
	for (let y = 0; y < side; y++)
		for (let x = 0; x < side; x++) {
			if ((data[(y * side + x) * 4 + 3] ?? 0) <= 127) continue
			left = Math.min(left, x)
			right = Math.max(right, x + 1)
			top = Math.min(top, y)
			bottom = Math.max(bottom, y + 1)
		}
	return {
		height: (bottom - top) / side,
		x: (left + right) / 2 / side,
		y: (top + bottom) / 2 / side,
	}
}

describe("<BunaTile>", () => {
	for (const side of [64, 256, 512])
		it(`keeps the b 63% tall and in the middle of a ${side}px tile`, async () => {
			const { container } = await render(<BunaTile side={side} />)
			const svg = container.querySelector("svg")
			if (!svg) throw new Error("the tile renders no svg")
			const ink = await measureInk(svg, side)
			expect(Math.abs(ink.height - 0.63)).toBeLessThan(1 / side + 0.002)
			expect(Math.abs(ink.x - 0.5)).toBeLessThan(1 / side)
			expect(Math.abs(ink.y - 0.5)).toBeLessThan(1 / side)
		})

	it("is decorative unless labelled", async () => {
		const { container } = await render(
			<p>
				<BunaTile side={64} />
				<BunaTile side={64} label="Buna" />
			</p>,
		)
		const [hidden, named] = container.querySelectorAll("svg")
		expect(hidden?.getAttribute("aria-hidden")).toBe("true")
		expect(named?.getAttribute("role")).toBe("img")
		expect(named?.getAttribute("aria-label")).toBe("Buna")
	})
})
