import "../styles/app.css"
import { describe, expect, it } from "vitest"
import { render } from "vitest-browser-react"
import { Icon } from "./Icon"

describe("<Icon>", () => {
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

	it("swaps to the Fill glyph when active, and stays Regular when native has no Fill", async () => {
		const { container } = await render(
			<p>
				<Icon name="plan" />
				<Icon name="plan" active />
				<Icon name="delete" active />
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

	it("applies the optical scale inside the viewBox", async () => {
		const { container } = await render(<Icon name="library" />)
		expect(container.querySelector("svg")?.getAttribute("viewBox")).not.toBe("0 0 256 256")
	})
})
