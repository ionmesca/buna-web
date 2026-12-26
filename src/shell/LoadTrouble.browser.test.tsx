// The line a part leaves when it cannot open (LoadTrouble.tsx): it goes when anything opens again
// (even with Ask open beside it) and comes back if that fails too, a keyboard dismiss gives the
// focus back, and it stands clear of an acknowledgement so Reload stays reachable.
import "@/design-system/styles/app.css"
import {
	createMemoryHistory,
	createRootRoute,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router"
import type { ReactNode } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { showToast, Toaster } from "@/design-system/components/Toast"
import { clearLoadTrouble, couldNotOpen, LoadTrouble } from "./LoadTrouble"
import { shellUi } from "./ui-store"

const chunkGone = new TypeError(
	"Failed to fetch dynamically imported module: https://buna.test/assets/CommandPalette-old.js",
)
const paletteFailed = couldNotOpen(() => shellUi.close("palette"))

function appAt(path: string, children: ReactNode) {
	const root = createRootRoute({
		component: () => (
			<>
				{children}
				<LoadTrouble />
			</>
		),
	})
	return createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: [path] }) })
}

afterEach(() => {
	clearLoadTrouble()
	shellUi.reset()
})

describe("the could-not-open line", () => {
	it("goes when anything opens again, even with Ask open, and comes back if that fails too", async () => {
		const screen = await render(<RouterProvider router={appAt("/plan?ask=1", null)} />)
		const line = screen.getByRole("alert").getByText("Buna has been updated")
		shellUi.open("palette")
		paletteFailed(chunkGone)
		await expect.element(line).toBeVisible()
		shellUi.open("palette")
		await expect.element(line).not.toBeInTheDocument()
		paletteFailed(chunkGone)
		await expect.element(line).toBeVisible()
	})

	it("gives the focus back when dismissed from the keyboard", async () => {
		const screen = await render(
			<RouterProvider router={appAt("/plan", <button type="button">Search</button>)} />,
		)
		const trigger = screen.getByRole("button", { name: "Search" })
		await userEvent.click(trigger)
		paletteFailed(chunkGone)
		await expect.element(screen.getByRole("alert")).toBeVisible()
		await userEvent.tab()
		await expect.element(screen.getByRole("button", { name: "Reload" })).toHaveFocus()
		await userEvent.tab()
		await userEvent.keyboard("{Enter}")
		await expect.element(screen.getByRole("alert")).not.toBeInTheDocument()
		await expect.element(trigger).toHaveFocus()
	})

	it("says a second failure without taking the focus off its own buttons", async () => {
		const screen = await render(
			<RouterProvider router={appAt("/plan", <button type="button">Search</button>)} />,
		)
		await userEvent.click(screen.getByRole("button", { name: "Search" }))
		paletteFailed(chunkGone)
		await userEvent.tab()
		const reload = screen.getByRole("button", { name: "Reload" })
		await expect.element(reload).toHaveFocus()
		const said = screen.getByText("Buna has been updated").element()
		paletteFailed(chunkGone)
		// Said afresh (new words in the alert), while the focused button stays.
		await expect.poll(() => screen.getByText("Buna has been updated").element() !== said).toBe(true)
		await expect.element(reload).toHaveFocus()
	})

	it("stands clear of an acknowledgement, so Reload and Undo both stay reachable", async () => {
		const screen = await render(<RouterProvider router={appAt("/plan", <Toaster />)} />)
		paletteFailed(chunkGone)
		showToast({ message: "Tacos removed", actionLabel: "Undo", onAction: () => {} })
		const line = screen.getByRole("alert").filter({ hasText: "Buna has been updated" })
		const toast = screen.getByRole("button", { name: "Undo" })
		await expect.element(line).toBeVisible()
		await expect.element(toast).toBeVisible()
		const a = (line.element() as HTMLElement).getBoundingClientRect()
		const b = (toast.element() as HTMLElement).closest("[data-slot=toast]")?.getBoundingClientRect()
		if (!b) throw new Error("no toast")
		const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
		expect(overlap).toBe(false)
	})
})
