// The clear-space rule (owner, 2026-10-03), measured off the rendered pixels like native
// BunaIconTests: inside any container the ink, stroke included, is 56% of the side tall, and its
// area centroid sits on the vertical centre line at 49% of the height.
import "../styles/app.css"
import { describe, expect, it } from "vitest"
import { render } from "vitest-browser-react"
import { BeetMarkTile } from "./BeetMark"

/** Rasterises the tile's mark alone (ground removed, ink black) and measures its alpha. */
async function measureInk(svg: SVGSVGElement, side: number) {
	const clone = svg.cloneNode(true) as SVGSVGElement
	clone.setAttribute("width", String(side))
	clone.setAttribute("height", String(side))
	for (const ground of clone.querySelectorAll("[data-ground]")) ground.remove()
	for (const ink of clone.querySelectorAll("path")) ink.setAttribute("stroke", "#000")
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
	let mass = 0
	let sumX = 0
	let sumY = 0
	let top = side
	let bottom = 0
	for (let y = 0; y < side; y++)
		for (let x = 0; x < side; x++) {
			const alpha = (data[(y * side + x) * 4 + 3] ?? 0) / 255
			if (alpha === 0) continue
			mass += alpha
			sumX += (x + 0.5) * alpha
			sumY += (y + 0.5) * alpha
			if (alpha > 0.5) {
				top = Math.min(top, y)
				bottom = Math.max(bottom, y + 1)
			}
		}
	return { height: (bottom - top) / side, x: sumX / mass / side, y: sumY / mass / side }
}

describe("<BeetMarkTile>", () => {
	for (const side of [64, 256, 512])
		it(`keeps the B at 56% tall, centroid (50%, 49%), in a ${side}px tile`, async () => {
			const { container } = await render(<BeetMarkTile side={side} tone="logo" />)
			const svg = container.querySelector("svg")
			if (!svg) throw new Error("the tile renders no svg")
			const ink = await measureInk(svg, side)
			expect(ink.height).toBeGreaterThan(0.55)
			expect(ink.height).toBeLessThan(0.57)
			expect(Math.abs(ink.x - 0.5)).toBeLessThan(0.01)
			expect(Math.abs(ink.y - 0.49)).toBeLessThan(0.01)
		})

	it("is decorative unless labelled", async () => {
		const { container } = await render(
			<p>
				<BeetMarkTile side={64} tone="brand" />
				<BeetMarkTile side={64} tone="logo" label="Buna" />
			</p>,
		)
		const [hidden, named] = container.querySelectorAll("svg")
		expect(hidden?.getAttribute("aria-hidden")).toBe("true")
		expect(named?.getAttribute("role")).toBe("img")
		expect(named?.getAttribute("aria-label")).toBe("Buna")
	})
})
