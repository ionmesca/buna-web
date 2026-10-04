// A shell part loaded after first paint (deferred.tsx): a failed chunk is reported to whoever asked,
// with the failure, and asked for again while still wanted; and a placeholder that draws the
// trigger keeps it (and the focus on it) until the part is first wanted, however early the idle
// preload lands.
import { useState } from "react"
import { describe, expect, it } from "vitest"
import { render } from "vitest-browser-react"
import { deferred } from "./deferred"

describe("deferred", () => {
	it("tells the asker a load failed, and asks again while the part is still wanted", async () => {
		let online = false
		const Sheet = deferred(
			async () => {
				if (!online) throw new Error("offline")
				return {
					Sheet: function Loaded() {
						return <p>The sheet</p>
					},
				}
			},
			(module) => module.Sheet,
		)
		function Asker() {
			const [note, setNote] = useState("")
			return (
				<>
					<Sheet when onLoadError={(error) => setNote(`No sheet yet: ${String(error)}`)} />
					<p>{note}</p>
				</>
			)
		}
		const screen = await render(<Asker />)
		await expect.element(screen.getByText("No sheet yet: Error: offline")).toBeVisible()
		online = true
		await expect.element(screen.getByText("The sheet"), { timeout: 3000 }).toBeVisible()
	})

	it("keeps a trigger placeholder and its focus until the part is first wanted", async () => {
		const Plus = deferred(
			async () => ({
				Plus: function Loaded() {
					return <button type="button">Loaded +</button>
				},
			}),
			(module) => module.Plus,
			function Placeholder() {
				return <button type="button">Early +</button>
			},
			{ holdUntilWanted: true },
		)
		const screen = await render(<Plus />)
		const early = screen.getByRole("button", { name: "Early +" })
		;(early.element() as HTMLButtonElement).focus()
		await Plus.preload()
		await new Promise((resolve) => setTimeout(resolve, 50))
		await expect.element(early).toHaveFocus()

		await screen.rerender(<Plus when />)
		await expect.element(screen.getByRole("button", { name: "Loaded +" })).toBeVisible()
	})
})
