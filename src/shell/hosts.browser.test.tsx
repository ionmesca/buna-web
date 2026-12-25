// The acknowledgement host loads after first paint (hosts.tsx). If its chunk cannot load, the
// acknowledgements wait for it rather than vanish: the host is asked for again when the connection
// returns, and the newest waiting acknowledgement then shows with its Undo still working.
import "@/design-system/styles/app.css"
import {
	createMemoryHistory,
	createRootRoute,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router"
import { afterEach, describe, expect, it, vi } from "vitest"
import { userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { type Runner, UNDO_ACTION } from "@/actions"
import { createScreenContext } from "@/context"
import { createShellHosts } from "./hosts"
import { clearLoadTrouble, LoadTrouble } from "./LoadTrouble"

const nowOnline = () => window.dispatchEvent(new Event("online"))

afterEach(() => {
	vi.restoreAllMocks()
	clearLoadTrouble()
})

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
		// The idle preload asks once, up to two seconds in (later on a busy machine): let it, so it
		// isn't counted as a retry below.
		await vi.waitFor(() => expect(loads).toBe(1), { timeout: 3000 })
		shell.hosts.acks.show({ kind: "pending", operationId: "op-slow", message: "Saving…" })
		await vi.waitFor(() => expect(loads).toBeGreaterThan(1))
		shell.hosts.acks.dismiss?.("op-slow")
		// The idle preload asks once too, up to two seconds late on a busy machine. Ours is behind it.
		await new Promise((resolve) => requestIdleCallback(resolve, { timeout: 2000 }))
		await new Promise((resolve) => setTimeout(resolve, 500))
		const settled = loads
		// A backoff retry would have come after one second.
		await new Promise((resolve) => setTimeout(resolve, 1500))
		expect(loads).toBe(settled)

		shell.hosts.acks.show({ kind: "success", operationId: "op-next", message: "Saved" })
		await vi.waitFor(() => expect(loads).toBeGreaterThan(settled))
	})

	it("one only a reload can mend says so, again for a later acknowledgement after a dismiss", async () => {
		// A production toast chunk is shared with the screens: Chromium's fresh copy of it holds
		// build names, not `Toaster` (any module without it stands in here).
		const url = new URL("./rooms.ts", import.meta.url).href
		const shell = createShellHosts(
			() => {},
			createScreenContext(),
			async () => {
				throw new TypeError(`Failed to fetch dynamically imported module: ${url}`)
			},
		)
		const root = createRootRoute({
			component: () => (
				<>
					<shell.View />
					<LoadTrouble />
				</>
			),
		})
		const router = createRouter({
			routeTree: root,
			history: createMemoryHistory({ initialEntries: ["/plan"] }),
		})
		const screen = await render(<RouterProvider router={router} />)
		const line = screen.getByRole("alert").getByText("Buna has been updated")

		shell.hosts.acks.show({ kind: "success", operationId: "op-1", message: "Tacos removed" })
		await expect.element(line, { timeout: 4000 }).toBeVisible()
		await userEvent.click(screen.getByRole("button", { name: "Dismiss" }))
		await expect.element(line).not.toBeInTheDocument()

		shell.hosts.acks.show({ kind: "success", operationId: "op-2", message: "Soup removed" })
		await expect.element(line).toBeVisible()
	})
})
