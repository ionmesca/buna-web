// What the plate's CSS lengths come to on screen: the drawing follows the frame as native's does, is
// never under 20 px, and its line never thins below 1.4 px.
import "../styles/app.css"
import { expect, test } from "vitest"
import { render } from "vitest-browser-react"
import { PlateArt } from "./DishPlate"

async function drawn(width: number, height: number, dish: string, row = false) {
	const screen = await render(
		<div style={{ position: "relative", width, height }}>
			<PlateArt dish={dish} alt="" small row={row} />
		</div>,
	)
	const drawing = () => screen.container.querySelector<HTMLElement>(".plate-drawing")
	await expect.poll(() => drawing()?.offsetWidth ?? 0).toBeGreaterThan(0)
	const node = drawing() as HTMLElement
	const line = node.querySelector("path[stroke-width]") as SVGPathElement
	return {
		size: Number.parseFloat(getComputedStyle(node).width),
		line: Number.parseFloat(getComputedStyle(line).strokeWidth),
	}
}

test.each([
	["a square card", 300, 300, 84.3],
	["a frame wider than 2:1", 800, 300, 112.4],
	["a small card", 60, 60, 20],
])("%s", async (_, width, height, size) => {
	const plate = await drawn(width, height, "Spaghetti carbonara")
	expect(plate.size).toBeCloseTo(size, 0)
	expect(plate.line).toBeCloseTo(Math.max(1.4, (size * 3.4) / 120), 1)
})

test("a row's thumb is seen from closer, with a line that still reads", async () => {
	const plate = await drawn(56, 56, "Spaghetti carbonara", true)
	expect(plate.size).toBeCloseTo(34.7, 0)
	expect(plate.line).toBeCloseTo(1.4, 1)
})
