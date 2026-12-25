// A shell part loaded after first paint (deferred.tsx): a failed chunk is reported to whoever asked,
// with the failure, and asked for again while still wanted; and a placeholder that draws the
// trigger keeps it (and the focus on it) until the part is first wanted, however early the idle
// preload lands.
import { type ComponentType, useState } from "react"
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

	it("asks Chromium for the module afresh, by the URL its failure named", async () => {
		// Chromium remembers the failed fetch: asking `load` again would fail at once.
		const url = new URL("./route-error-copy.ts", import.meta.url).href
		const Sheet = deferred(
			async (): Promise<Record<string, unknown>> => {
				throw new TypeError(`Failed to fetch dynamically imported module: ${url}`)
			},
			(module) =>
				module.isChunkLoadError
					? function Loaded() {
							return <p>Loaded afresh</p>
						}
					: undefined,
		)
		const screen = await render(<Sheet when />)
		// Generous: the fresh import is transformed on demand, which takes seconds on a busy machine.
		await expect.element(screen.getByText("Loaded afresh"), { timeout: 10_000 }).toBeVisible()
	})

	it("gives up on a fresh copy that holds other exports (a chunk shared under build names)", async () => {
		const url = new URL("./ask-state.ts", import.meta.url).href
		let loads = 0
		const Sheet = deferred(
			async (): Promise<Record<string, unknown>> => {
				loads++
				throw new TypeError(`Failed to fetch dynamically imported module: ${url}`)
			},
			(module) => module.Sheet as ComponentType<object> | undefined,
		)
		const fetchedAfresh = () =>
			performance
				.getEntriesByType("resource")
				.filter((entry) => entry.name.startsWith(`${url}?retry=`)).length
		await expect(Sheet.preload()).rejects.toThrow()
		// The fresh copy loads, but the part is not in it: that is a failure, said like one.
		await expect(Sheet.preload()).rejects.toThrow(/dynamically imported module/)
		expect(fetchedAfresh()).toBe(1)
		// Only a reload can mend it now, so nothing is fetched again.
		await expect(Sheet.preload()).rejects.toThrow(/dynamically imported module/)
		expect(fetchedAfresh()).toBe(1)
		expect(loads).toBe(1)
	})
})
