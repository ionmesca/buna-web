import "../styles/app.css"
import { composeStories } from "@storybook/react-vite"
import { afterEach, expect, test } from "vitest"
import { cdp, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import * as stories from "./input.stories"

const { Typing } = composeStories(stories)

afterEach(async () => {
	await cdp().send("Emulation.setEmulatedMedia", { features: [] })
})

test("a focused Input keeps a visible outline under forced colors", async () => {
	await cdp().send("Emulation.setEmulatedMedia", {
		features: [{ name: "forced-colors", value: "active" }],
	})
	expect(window.matchMedia("(forced-colors: active)").matches).toBe(true)
	const view = await render(<Typing />)
	const field = view.getByRole("textbox", { name: "Item" })
	await userEvent.keyboard("{Tab}")
	await expect.element(field).toHaveFocus()
	expect(getComputedStyle(field.element()).outlineStyle).not.toBe("none")
})
