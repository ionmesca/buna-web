// How photos get into the import sheet and what it shows meanwhile, on the fake backend: a place held
// while a photo is prepared, every tile working while they are sent, paste, drop, and the sheet a
// stuck import opens. What is sent and refused is in LibraryScreen.browser.test.tsx.
import "@/design-system/styles/app.css"
import { afterEach, expect, test, vi } from "vitest"
import { userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { createLibraryApp } from "../../../../fixtures/household/library-app"
import { ImportSheet } from "./ImportSheet"
import { ImportsScreen } from "./ImportsScreen"

afterEach(() => vi.restoreAllMocks())

async function pagePhoto(name = "page.png") {
	const canvas = new OffscreenCanvas(60, 80)
	canvas.getContext("2d")?.fillRect(10, 10, 40, 4)
	return new File([await canvas.convertToBlob({ type: "image/png" })], name, { type: "image/png" })
}

function carrying(files: File[], text = "") {
	const data = new DataTransfer()
	for (const file of files) data.items.add(file)
	if (text) data.setData("text/plain", text)
	return data
}

const paste = (data: DataTransfer) =>
	new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true })
const drag = (type: "dragstart" | "dragover" | "drop", data: DataTransfer) =>
	new DragEvent(type, { dataTransfer: data, bubbles: true, cancelable: true })

async function openSheet() {
	const app = createLibraryApp({})
	const screen = await render(
		<app.Providers>
			<ImportSheet open mode="link" onOpenChange={() => {}} />
		</app.Providers>,
	)
	await expect.element(screen.getByRole("button", { name: "Snap or attach" })).toBeVisible()
	return { app, screen }
}

test("a pasted photo holds its place while it is prepared, then joins; copied text stays text", async () => {
	const { screen } = await openSheet()
	const copied = paste(carrying([await pagePhoto()], "https://example.com/soup"))
	document.dispatchEvent(copied)
	expect(copied.defaultPrevented).toBe(false)

	const decode = globalThis.createImageBitmap.bind(globalThis)
	let develop = () => {}
	const developed = new Promise<void>((resolve) => {
		develop = resolve
	})
	vi.spyOn(globalThis, "createImageBitmap").mockImplementation(
		async (source: ImageBitmapSource) => {
			await developed
			return decode(source)
		},
	)
	document.dispatchEvent(paste(carrying([await pagePhoto()])))
	const strip = screen.getByRole("list", { name: "Attached" })
	await expect.element(strip).toHaveAttribute("aria-busy", "true")
	await expect
		.element(screen.getByRole("button", { name: "Import from photo", exact: true }))
		.toBeDisabled()
	develop()
	await expect
		.element(screen.getByRole("button", { name: "Import from photo", exact: true }))
		.toBeEnabled()
	await expect.element(strip).toHaveAttribute("aria-busy", "false")
	expect(strip.getByRole("img").elements()).toHaveLength(1)
})

test("a file copied in Finder joins, and the line about a bad photo outlives the good one after it", async () => {
	const { screen } = await openSheet()
	const bad = new File(["not a photo"], "IMG_0412.HEIC", { type: "" })
	const names = "IMG_0412.HEIC\rpage.png"
	document.dispatchEvent(paste(carrying([bad, await pagePhoto()], names)))
	await expect.element(screen.getByRole("button", { name: "Remove photo 1 of 1" })).toBeVisible()
	await expect
		.element(screen.getByText("That photo wouldn't open. Try a screenshot of it."))
		.toBeVisible()
})

test("a photo dropped anywhere on the page joins, and nothing joins or leaves while they are sent", async () => {
	const { app, screen } = await openSheet()
	const over = drag("dragover", carrying([await pagePhoto()]))
	document.body.dispatchEvent(over)
	// Taken by the sheet: the browser would otherwise leave the app to show the file.
	expect(over.defaultPrevented).toBe(true)
	document.body.dispatchEvent(drag("drop", carrying([await pagePhoto()])))
	await expect.element(screen.getByRole("button", { name: "Remove photo 1 of 1" })).toBeVisible()

	// Its own tile can't be dragged back in as another photo.
	const own = drag("dragstart", carrying([]))
	screen.getByRole("img", { name: "Photo 1 of 1" }).element().dispatchEvent(own)
	expect(own.defaultPrevented).toBe(true)

	app.files.upload = () => new Promise(() => {})
	await screen.getByRole("button", { name: "Import from photo", exact: true }).click()
	const strip = screen.getByRole("list", { name: "Attached" })
	await expect.element(strip).toHaveAttribute("aria-busy", "true")
	await expect.element(screen.getByRole("button", { name: /^Remove/ })).not.toBeInTheDocument()
	const prepared = vi.spyOn(globalThis, "createImageBitmap")
	const late = drag("drop", carrying([await pagePhoto("late.png")]))
	document.body.dispatchEvent(late)
	expect(late.defaultPrevented).toBe(true)
	await new Promise((resolve) => setTimeout(resolve, 100))
	expect(prepared).not.toHaveBeenCalled()
	expect(strip.getByRole("img").elements()).toHaveLength(1)
})

test("a post that hid its caption takes a photo instead, with its link kept and the picker open", async () => {
	const app = createLibraryApp({})
	const pick = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {})
	const screen = await render(
		<app.Providers>
			<ImportsScreen onReview={() => {}} />
		</app.Providers>,
	)
	await screen.getByRole("button", { name: /Instagram hid the caption/ }).click()
	await screen.getByRole("button", { name: "Attach a photo" }).click()
	await expect
		.element(screen.getByLabelText("Link", { exact: true }))
		.toHaveValue(expect.stringContaining("instagram.com/reel/"))
	await expect.poll(() => pick.mock.calls.length).toBe(1)
	await expect.element(screen.getByRole("button", { name: "Snap or attach" })).toBeVisible()

	// Told in their own words instead, the recipe is no longer that post's.
	await screen.getByRole("button", { name: "No link? Tell it to me" }).click()
	await userEvent.fill(screen.getByLabelText("Recipe", { exact: true }), "Toast. Butter it.")
	await screen.getByRole("button", { name: "Import", exact: true }).click()
	await expect
		.poll(() => app.fake.db.all("importJobs").at(-1))
		.toMatchObject({ preExtractedText: "Toast. Butter it.", url: undefined })
})
