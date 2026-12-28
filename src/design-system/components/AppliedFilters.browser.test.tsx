// A chip goes with the filter it stands for, and so would the keyboard's place on the page.
import "../styles/app.css"
import { useState } from "react"
import { expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { AppliedFilters } from "./AppliedFilters"
import { SegmentedTabs } from "./SegmentedTabs"

const ALL = ["Breakfast", "Dinner", "Planned"].map((label) => ({ id: label, label }))

function List() {
	const [on, setOn] = useState(ALL)
	return (
		<div>
			<SegmentedTabs
				aria-label="Views"
				value="upcoming"
				onValueChange={() => {}}
				items={[
					{ value: "upcoming", label: "Upcoming" },
					{ value: "history", label: "History" },
				]}
			/>
			<AppliedFilters
				filters={on}
				onRemove={(id) => setOn((now) => now.filter((filter) => filter.id !== id))}
				onClear={() => setOn([])}
			/>
		</div>
	)
}

const chip = (name: string) => page.getByRole("button", { name: `Remove filter ${name}` })

test("focus goes to the chip that takes the place of the one removed, then to the switch", async () => {
	await render(<List />)
	await chip("Dinner").click()
	await expect.element(chip("Planned")).toHaveFocus()
	await chip("Planned").click()
	await expect.element(chip("Breakfast")).toHaveFocus()
	await chip("Breakfast").click()
	await expect.element(page.getByRole("tab", { name: "Upcoming" })).toHaveFocus()
})

test("Clear takes all of them, and focus goes to the switch", async () => {
	await render(<List />)
	await page.getByRole("button", { name: "Clear" }).click()
	await expect.element(chip("Dinner")).not.toBeInTheDocument()
	await expect.element(page.getByRole("tab", { name: "Upcoming" })).toHaveFocus()
})
