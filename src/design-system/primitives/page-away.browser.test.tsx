// The page behind a sheet: away from a screen reader while the sheet is up, without the restyle that
// `inert` costs, and back the moment it starts to leave.
import "../styles/app.css"
import { useState } from "react"
import { createPortal } from "react-dom"
import { expect, test, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { createToaster, showToast, Toaster } from "../components/Toast"
import { Button } from "./button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "./drawer"

function Sheet({ title, children, ...props }: Parameters<typeof Drawer>[0] & { title: string }) {
	return (
		<Drawer {...props}>
			<DrawerContent>
				<DrawerHeader>
					<DrawerTitle>{title}</DrawerTitle>
				</DrawerHeader>
				{children as React.ReactNode}
			</DrawerContent>
		</Drawer>
	)
}

const toaster = createToaster()

function App() {
	const [open, setOpen] = useState(false)
	const [asking, setAsking] = useState(false)
	return createPortal(
		<div id="root">
			<Button onClick={() => setOpen(true)}>Notes</Button>
			<Sheet title="Notes" open={open} onOpenChange={setOpen}>
				<Button onClick={() => setAsking(true)}>Delete</Button>
				<Sheet title="Delete notes?" open={asking} onOpenChange={setAsking} />
			</Sheet>
			<Toaster toaster={toaster} />
		</div>,
		document.body,
	)
}

const root = () => document.getElementById("root") as HTMLElement
const sheet = (name: string) => page.getByRole("dialog", { name })

for (const [frame, width] of [
	["phone", 414],
	["desktop", 1280],
] as const)
	test(`is hidden while a sheet is up, and so is a sheet under another (${frame})`, async () => {
		await page.viewport(width, 896)
		await render(<App />)
		await userEvent.click(page.getByRole("button", { name: "Notes" }))
		await vi.waitFor(() => expect(root().getAttribute("aria-hidden")).toBe("true"))
		expect(document.querySelector("[inert]")).toBeNull()
		await expect.element(sheet("Notes")).toBeVisible()

		await userEvent.click(page.getByRole("button", { name: "Delete" }))
		await expect.element(sheet("Delete notes?")).toBeVisible()
		await expect.element(sheet("Notes")).not.toBeInTheDocument()

		await userEvent.keyboard("{Escape}")
		await expect.element(sheet("Notes")).toBeVisible()
		expect(root().getAttribute("aria-hidden")).toBe("true")

		await userEvent.keyboard("{Escape}")
		await vi.waitFor(() => expect(root().hasAttribute("aria-hidden")).toBe(false))
		expect(document.documentElement.style.overflow).toBe("")
		await expect.element(page.getByRole("button", { name: "Notes" })).toHaveFocus()
	})

test("a message over a sheet is not hidden with the page, and its Undo can be found", async () => {
	await page.viewport(414, 896)
	await render(<App />)
	await userEvent.click(page.getByRole("button", { name: "Notes" }))
	await vi.waitFor(() => expect(root().getAttribute("aria-hidden")).toBe("true"))
	const undo = vi.fn()
	showToast({ message: "Added to plan", actionLabel: "Undo", onAction: undo }, toaster)
	await page.getByRole("button", { name: "Undo" }).click()
	expect(undo).toHaveBeenCalledOnce()
	await expect.element(sheet("Notes")).toBeVisible()
})
