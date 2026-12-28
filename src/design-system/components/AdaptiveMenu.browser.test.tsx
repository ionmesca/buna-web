// The one menu, on both frames: rows as a titled sheet on the phone and as a real menu on the
// desktop, a choice that says which one is current, a row that hands over to a question, and focus
// that always ends back on the control.
import "../styles/app.css"
import { useState } from "react"
import { afterEach, expect, test, vi } from "vitest"
import { cdp, page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { Button } from "../primitives/button"
import { AdaptiveMenu, type MenuRow } from "./AdaptiveMenu"
import { ConfirmDialog } from "./ConfirmDialog"

afterEach(() => page.viewport(414, 896))

const PHONE: [number, number] = [390, 844]
const DESKTOP: [number, number] = [1280, 900]

function CollectionMenu({ onRename = () => {} }: { onRename?: () => void }) {
	const [asking, setAsking] = useState(false)
	return (
		<>
			<AdaptiveMenu
				label="Collection actions"
				title="Soups"
				trigger={<Button>Open</Button>}
				sections={[
					{
						rows: [
							{
								label: "Delete",
								icon: "delete",
								destructive: true,
								onSelect: () => setAsking(true),
							},
							{ label: "Rename", icon: "edit", onSelect: onRename },
							{ label: "Share", icon: "share", onSelect: () => {} },
						],
					},
				]}
			/>
			<ConfirmDialog
				open={asking}
				onOpenChange={setAsking}
				title="Delete Soups?"
				confirmLabel="Delete collection"
				onConfirm={() => {}}
			/>
		</>
	)
}

const opener = (options?: { includeHidden: boolean }) =>
	page.getByRole("button", { name: "Open", ...options })

test("on the phone the rows are a sheet named after the thing, the destructive one last", async () => {
	await page.viewport(...PHONE)
	const onRename = vi.fn()
	await render(<CollectionMenu onRename={onRename} />)
	await opener().click()
	const sheet = page.getByRole("dialog", { name: "Collection actions, Soups" })
	await expect.element(sheet).toBeVisible()
	const rows = [...sheet.element().querySelectorAll("button")].map((row) => row.textContent)
	expect(rows.filter(Boolean)).toEqual(["Rename", "Share", "Delete"])
	await sheet.getByRole("button", { name: "Rename" }).click()
	expect(onRename).toHaveBeenCalledTimes(1)
	await expect.element(sheet).not.toBeInTheDocument()
	await expect.element(opener()).toHaveFocus()
})

test("on the phone a tap on the page's edge under the floating sheet closes it", async () => {
	await page.viewport(...PHONE)
	await render(<CollectionMenu />)
	await opener().click()
	const sheet = page.getByRole("dialog", { name: "Collection actions, Soups" })
	await expect.element(sheet).toBeVisible()
	await vi.waitFor(() =>
		expect(Math.round(sheet.element().getBoundingClientRect().bottom)).toBe(PHONE[1]),
	)
	await userEvent.click(page.elementLocator(document.body), {
		position: { x: PHONE[0] / 2, y: PHONE[1] - 3 },
		force: true,
	})
	await expect.element(sheet).not.toBeInTheDocument()
})

test("on the desktop it is a menu: arrows, a typed letter, Enter, Esc", async () => {
	await page.viewport(...DESKTOP)
	const onRename = vi.fn()
	await render(<CollectionMenu onRename={onRename} />)
	;(opener().element() as HTMLElement).focus()
	await userEvent.keyboard("{Enter}")
	const item = (name: string) => page.getByRole("menuitem", { name })
	await expect.element(item("Rename")).toHaveFocus()
	await userEvent.keyboard("{ArrowDown}")
	await expect.element(item("Share")).toHaveFocus()
	await userEvent.keyboard("d")
	await expect.element(item("Delete")).toHaveFocus()
	await userEvent.keyboard("{Escape}")
	await expect.element(page.getByRole("menu")).not.toBeInTheDocument()
	await expect.element(opener()).toHaveFocus()
	await userEvent.keyboard("{Enter}")
	await expect.element(item("Rename")).toHaveFocus()
	await userEvent.keyboard("{Enter}")
	expect(onRename).toHaveBeenCalledTimes(1)
})

test("on the desktop a mouse draws no focus ring, on the menu or on what its row opens", async () => {
	await page.viewport(...DESKTOP)
	await render(<CollectionMenu />)
	await userEvent.click(opener())
	const ringed = () => document.querySelector(":focus-visible")
	const menu = page.getByRole("menu")
	await expect.poll(() => menu.element().contains(document.activeElement)).toBe(true)
	expect(ringed()).toBeNull()
	await userEvent.click(page.getByRole("menuitem", { name: "Delete" }))
	const question = page.getByRole("alertdialog")
	await expect.poll(() => question.element().contains(document.activeElement)).toBe(true)
	expect(ringed()).toBeNull()
})

test.each([
	["phone", PHONE, "button"],
	["desktop", DESKTOP, "menuitem"],
] as const)(
	"%s: a row that asks a question hands focus to it, then back to the control",
	async (_, size, role) => {
		await page.viewport(...size)
		await render(<CollectionMenu />)
		await opener().click()
		await page.getByRole(role, { name: "Delete", exact: true }).click()
		const question = page.getByRole("alertdialog", { name: "Delete Soups?" })
		await expect.element(question).toBeVisible()
		await expect.poll(() => question.element().contains(document.activeElement)).toBe(true)
		await userEvent.keyboard("{Escape}")
		await expect.element(question).not.toBeInTheDocument()
		await expect.element(opener()).toHaveFocus()
	},
)

test.each([
	["phone", PHONE, "button", "aria-pressed"],
	["desktop", DESKTOP, "menuitemradio", "aria-checked"],
] as const)(
	"%s: a choice marks the current one, and choosing it again changes nothing",
	async (_, size, role, mark) => {
		await page.viewport(...size)
		const chosen = vi.fn()
		const rows: MenuRow[] = ["As written", "Metric"].map((label, index) => ({
			label,
			selected: index === 0,
			onSelect: () => chosen(label),
		}))
		await render(
			<AdaptiveMenu label="Units" trigger={<Button>Open</Button>} sections={[{ rows }]} />,
		)
		await opener().click()
		await expect.element(page.getByRole(role, { name: "As written" })).toHaveAttribute(mark, "true")
		await page.getByRole(role, { name: "As written" }).click()
		await expect.element(page.getByRole(role, { name: "As written" })).not.toBeInTheDocument()
		expect(chosen).not.toHaveBeenCalled()
		await opener().click()
		await page.getByRole(role, { name: "Metric" }).click()
		expect(chosen.mock.calls).toEqual([["Metric"]])
	},
)

/** A menu its caller opens from a row, as a shopping section does. */
function SectionMenu() {
	const [open, setOpen] = useState(false)
	const [asking, setAsking] = useState(false)
	return (
		<>
			<Button onClick={() => setOpen(true)}>Open</Button>
			<AdaptiveMenu
				label="Produce"
				open={open}
				onOpenChange={setOpen}
				sections={[{ rows: [{ label: "Remove all items", onSelect: () => setAsking(true) }] }]}
			/>
			<ConfirmDialog
				open={asking}
				onOpenChange={setAsking}
				title="Remove all items?"
				confirmLabel="Remove 8 items"
				onConfirm={() => {}}
			/>
		</>
	)
}

test.each([
	["phone", PHONE, "button"],
	["desktop", DESKTOP, "menuitem"],
] as const)(
	"%s: a menu its caller opened leaves focus with the question, then gives it back",
	async (_, size, role) => {
		await page.viewport(...size)
		await render(<SectionMenu />)
		await opener().click()
		await page.getByRole(role, { name: "Remove all items" }).click()
		const question = page.getByRole("alertdialog", { name: "Remove all items?" })
		await expect.element(question).toBeVisible()
		// The menu is off the page by now, and has not called focus back behind the question.
		await expect
			.poll(() => document.querySelectorAll("[role=menu], [role=dialog]").length, { timeout: 3000 })
			.toBe(0)
		await expect.poll(() => question.element().contains(document.activeElement)).toBe(true)
		await userEvent.keyboard("{Escape}")
		await expect.element(question).not.toBeInTheDocument()
		await expect.element(opener()).toHaveFocus()
	},
)

test("a menu opened from the keyboard just after a click whose element is gone hangs from its control", async () => {
	await page.viewport(...DESKTOP)
	const screen = await render(
		<div style={{ padding: 200 }}>
			<SectionMenu />
		</div>,
	)
	const gone = document.body.appendChild(document.createElement("button"))
	gone.textContent = "Gone"
	await page.getByRole("button", { name: "Gone" }).click()
	gone.remove()
	;(opener().element() as HTMLElement).focus()
	await userEvent.keyboard("{Enter}")
	const menu = page.getByRole("menu", { name: "Produce" })
	await expect.element(menu).toBeVisible()
	const control = screen.container.querySelector("button") as HTMLElement
	await expect
		.poll(() =>
			Math.round(
				menu.element().getBoundingClientRect().top - control.getBoundingClientRect().bottom,
			),
		)
		.toBe(6)
	await userEvent.keyboard("{Escape}")
	await expect.element(menu).not.toBeInTheDocument()
	await expect.element(opener()).toHaveFocus()
})

/** A real click at a point of the page, on whatever is on top there. */
async function clickAt(x: number, y: number) {
	const frame = window.frameElement?.getBoundingClientRect() ?? new DOMRect(0, 0, innerWidth, 0)
	const scale = frame.width / innerWidth
	const at = { x: frame.x + x * scale, y: frame.y + y * scale, button: "left", clickCount: 1 }
	const devtools = cdp() as unknown as { send(method: string, params: object): Promise<unknown> }
	await devtools.send("Input.dispatchMouseEvent", { type: "mousePressed", ...at })
	await devtools.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...at })
}

test("a second click on the control of an open menu closes it, also in a pinned band", async () => {
	await page.viewport(...DESKTOP)
	const container = document.body.appendChild(document.createElement("div"))
	// The app's own root (index.html): what is pinned in it must not rise over an open menu.
	container.id = "root"
	try {
		await render(
			<div className="sticky top-0 z-20 p-xl">
				<SectionMenu />
			</div>,
			{ container },
		)
		const box = opener().element().getBoundingClientRect()
		await opener().click()
		await expect.element(page.getByRole("menu")).toBeVisible()
		await clickAt(box.x + 10, box.y + 10)
		await expect.element(page.getByRole("menu")).not.toBeInTheDocument()
		await new Promise((resolve) => setTimeout(resolve, 200))
		expect(document.querySelector("[role=menu]")).toBeNull()
	} finally {
		container.remove()
	}
})

/** Lists have one of these on every row, so a closed one costs its button and nothing else. */
test.each([
	["phone", PHONE, "dialog", "button"],
	["desktop", DESKTOP, "menu", "menuitem"],
] as const)(
	"%s: a control says it opens a menu before there is one, and opens it from the keyboard or by code",
	async (_, size, popup, role) => {
		await page.viewport(...size)
		await render(<CollectionMenu />)
		await expect.element(opener()).toHaveAttribute("aria-haspopup", popup)
		await expect.element(opener()).toHaveAttribute("aria-expanded", "false")
		;(opener().element() as HTMLElement).focus()
		await userEvent.keyboard("{Enter}")
		await expect.element(page.getByRole(role, { name: "Rename" })).toBeVisible()
		expect(opener({ includeHidden: true }).element().getAttribute("aria-expanded")).toBe("true")
		await userEvent.keyboard("{Escape}")
		await expect.element(page.getByRole(role, { name: "Rename" })).not.toBeInTheDocument()
		await expect.element(opener()).toHaveFocus()
	},
)

test("the first press of all, with no pointer and no focus before it, opens the menu and it moves in", async () => {
	await page.viewport(...PHONE)
	await render(<CollectionMenu />)
	;(opener().element() as HTMLElement).click()
	await expect
		.poll(() => document.querySelector("[role=dialog]")?.getAnimations().length ?? 0)
		.toBeGreaterThan(0)
	await expect.element(page.getByRole("button", { name: "Rename" })).toBeVisible()
})

test("press, drag to a row and let go runs it; a quick press only opens the menu", async () => {
	await page.viewport(...DESKTOP)
	const onRename = vi.fn()
	await render(<CollectionMenu onRename={onRename} />)
	const mouse = (type: string, on: Element) => {
		const box = on.getBoundingClientRect()
		on.dispatchEvent(
			new MouseEvent(type, {
				bubbles: true,
				cancelable: true,
				clientX: box.x + 5,
				clientY: box.y + 5,
			}),
		)
	}
	const rename = page.getByRole("menuitem", { name: "Rename" })
	mouse("mousedown", opener().element())
	await expect.element(rename).toBeVisible()
	mouse("mouseup", rename.element())
	expect(onRename).not.toHaveBeenCalled()
	await userEvent.keyboard("{Escape}")
	await expect.element(rename).not.toBeInTheDocument()

	mouse("mousedown", opener().element())
	await expect.element(rename).toBeVisible()
	await new Promise((resolve) => setTimeout(resolve, 300))
	mouse("mouseup", rename.element())
	expect(onRename).toHaveBeenCalledTimes(1)
	await expect.element(rename).not.toBeInTheDocument()
})
