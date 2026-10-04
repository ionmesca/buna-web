import "../styles/app.css"
import { beforeAll, describe, expect, it } from "vitest"
import { render } from "vitest-browser-react"
import { Icon, iconsReady } from "./Icon"

describe("<Icon>", () => {
	// Only the frame's icons ship in the first chunk; these tests read art from the catalogue too.
	beforeAll(() => iconsReady())

	it("is decorative unless labelled", async () => {
		const { container } = await render(
			<p>
				<Icon name="plan" />
				<Icon name="plan" label="Plan" />
			</p>,
		)
		const [hidden, named] = container.querySelectorAll("svg")
		expect(hidden?.getAttribute("aria-hidden")).toBe("true")
		expect(named?.getAttribute("role")).toBe("img")
		expect(named?.getAttribute("aria-label")).toBe("Plan")
	})

	it("swaps to the Fill glyph when active, and stays Regular when the icon has no Fill", async () => {
		const { container } = await render(
			<p>
				<Icon name="plan" />
				<Icon name="plan" active />
				<Icon name="copy" active />
			</p>,
		)
		const [rest, active, noFill] = container.querySelectorAll("svg")
		expect(rest?.innerHTML).not.toBe(active?.innerHTML)
		expect(active?.hasAttribute("data-active")).toBe(true)
		expect(noFill?.hasAttribute("data-active")).toBe(false)
	})

	it("sizes to 1.3 × the text it sits in, or to a token", async () => {
		const { container } = await render(
			<p style={{ fontSize: 20 }}>
				<Icon name="plan" />
				<Icon name="plan" size="chrome" />
			</p>,
		)
		const [text, chrome] = container.querySelectorAll("svg")
		expect(text?.getBoundingClientRect().width).toBeCloseTo(26, 0)
		expect(chrome?.getBoundingClientRect().width).toBe(28)
	})

	it("draws icons from the loaded catalogue, not only the frame's own", async () => {
		const { container } = await render(<Icon name="delete" size="chrome" />)
		const svg = container.querySelector("svg")
		expect(svg?.getBoundingClientRect().width).toBe(28)
		expect(svg?.querySelectorAll("path").length).toBeGreaterThan(0)
	})

	it("applies the optical scale inside the viewBox", async () => {
		const { container } = await render(<Icon name="library" />)
		expect(container.querySelector("svg")?.getAttribute("viewBox")).not.toBe("0 0 256 256")
	})
})
