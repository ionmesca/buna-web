// The acknowledgement host loads after first paint (hosts.tsx). If its chunk cannot load, the
// acknowledgements wait for it rather than vanish: the host is asked for again when the connection
// returns, and the newest waiting acknowledgement then shows with its Undo still working.
import "@/design-system/styles/app.css"
import { afterEach, describe, expect, it, vi } from "vitest"
import { userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { type Runner, UNDO_ACTION } from "@/actions"
import { createScreenContext } from "@/context"
import { createShellHosts } from "./hosts"

const nowOnline = () => window.dispatchEvent(new Event("online"))

afterEach(() => vi.restoreAllMocks())

describe("the acknowledgement host", () => {
	it("asks for its chunk again when the connection returns; the waiting Undo still works", async () => {
		let online = false
		let loads = 0
		const shell = createShellHosts(
			() => {},
			createScreenContext(),
			async () => {
				loads++
				// Safari's words: no URL to ask for afresh, so the same loader is asked again.
				if (!online) throw new TypeError("Importing a module script failed.")
				return import("@/design-system/components/Toast")
			},
		)
		const run = vi.fn(async () => ({ ok: true }))
		shell.bindRunner({ run } as unknown as Runner)
		const screen = await render(<shell.View />)

		shell.hosts.acks.show({
			kind: "success",
			operationId: "op-remove",
			message: "Tacos removed",
			undo: { name: UNDO_ACTION, input: { runId: "op-remove" } },
		})
		await vi.waitFor(() => expect(loads).toBeGreaterThan(0))
		// Let the failed attempt settle, then come back online well before any backoff would retry.
		await new Promise((resolve) => setTimeout(resolve, 100))
		online = true
		nowOnline()
		await expect.element(screen.getByText("Tacos removed"), { timeout: 500 }).toBeVisible()

		await userEvent.click(screen.getByRole("button", { name: "Undo" }))
		expect(run).toHaveBeenCalledWith(UNDO_ACTION, { runId: "op-remove" }, { source: "pointer" })
	})

	it("stops asking once nothing waits (the run took its line down), and asks again for the next", async () => {
		let loads = 0
		const shell = createShellHosts(
			() => {},
			createScreenContext(),
			async () => {
				loads++
				throw new TypeError("Importing a module script failed.")
			},
		)
		await render(<shell.View />)
		shell.hosts.acks.show({ kind: "pending", operationId: "op-slow", message: "Saving…" })
		await vi.waitFor(() => expect(loads).toBeGreaterThan(0))
		shell.hosts.acks.dismiss?.("op-slow")
		await new Promise((resolve) => setTimeout(resolve, 500))
		const settled = loads
		// A backoff retry would have come after one second.
		await new Promise((resolve) => setTimeout(resolve, 1500))
		expect(loads).toBe(settled)

		shell.hosts.acks.show({ kind: "success", operationId: "op-next", message: "Saved" })
		await vi.waitFor(() => expect(loads).toBeGreaterThan(settled))
	})
})
