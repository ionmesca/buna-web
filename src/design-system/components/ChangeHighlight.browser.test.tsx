// A row's wash lights once per change. Shown again after being hidden (a kept screen), it does not
// light for a change it already showed; a new change still lights it.
import "@/design-system/styles/app.css"
import { Activity, useState } from "react"
import { expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ChangeHighlight } from "./ChangeHighlight"

function Row() {
	const [shown, setShown] = useState(true)
	const [changedAt, setChangedAt] = useState(1)
	return (
		<>
			<button type="button" onClick={() => setShown((now) => !now)}>
				Toggle
			</button>
			<button type="button" onClick={() => setChangedAt((n) => n + 1)}>
				Change
			</button>
			<Activity mode={shown ? "visible" : "hidden"}>
				<ChangeHighlight changedAt={changedAt}>
					<p>Lentil soup</p>
				</ChangeHighlight>
			</Activity>
		</>
	)
}

const wash = () => document.querySelector("[data-change-highlight]")?.getAttribute("data-state")

test("a row shown again does not light for a change it already showed", async () => {
	render(<Row />)
	await expect.poll(wash).toBe("on")
	await expect.poll(wash, { timeout: 5000 }).toBe("off")
	await page.getByRole("button", { name: "Toggle" }).click()
	await page.getByRole("button", { name: "Toggle" }).click()
	await expect.element(page.getByText("Lentil soup")).toBeVisible()
	await new Promise((done) => setTimeout(done, 100))
	expect(wash()).toBe("off")
	await page.getByRole("button", { name: "Change" }).click()
	await expect.poll(wash).toBe("on")
})
