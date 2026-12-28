// Photos and PDFs in Add a recipe, on the fake backend: a place held while a photo is prepared, every tile
// working while they are sent, paste, drop, what is sent and refused, and a photo for a stuck import.
import "@/design-system/styles/app.css"
import { afterEach, expect, test, vi } from "vitest"
import { userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { createLibraryApp } from "../../../../fixtures/household/library-app"
import { AddRecipe } from "./AddRecipe"

afterEach(() => vi.restoreAllMocks())

/** A small page-shaped photo, as a camera or the library hands one over. */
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
			<AddRecipe open onClose={() => {}} onReview={() => {}} />
		</app.Providers>,
	)
	await expect.element(screen.getByRole("button", { name: "Photo" })).toBeVisible()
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
	await expect.element(screen.getByRole("button", { name: "Add", exact: true })).toBeDisabled()
	develop()
	await expect.element(screen.getByRole("button", { name: "Add", exact: true })).toBeEnabled()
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
	await screen.getByRole("button", { name: "Add", exact: true }).click()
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
	const pick = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {})
	const { app, screen } = await openSheet()
	await screen.getByRole("button", { name: /^Instagram reel/ }).click()
	await screen.getByRole("button", { name: "Attach a photo" }).click()
	const link = screen.getByRole("textbox", { name: "Paste a link" })
	await expect.element(link).toHaveValue(expect.stringContaining("instagram.com/reel/"))
	expect(pick).toHaveBeenCalledTimes(1)

	// In their own words instead, the recipe is no longer that post's.
	await screen.getByRole("button", { name: "Write it" }).click()
	await userEvent.fill(screen.getByLabelText("Recipe", { exact: true }), "Toast. Butter it.")
	await screen.getByRole("button", { name: "Add", exact: true }).click()
	await expect
		.poll(() => app.fake.db.all("importJobs").at(-1))
		.toMatchObject({ preExtractedText: "Toast. Butter it.", url: undefined })
})

const pdf = (name: string) => new File(["%PDF-1.4"], name, { type: "application/pdf" })

/** The hidden file field (the browser's picker opens from it). */
function filePicker() {
	const field = document.querySelector<HTMLInputElement>("input[type=file]")
	if (!field) throw new Error("Add a recipe has a file field")
	return field
}

test("photos or a PDF go up first, then become one import that names them", async () => {
	const { app, screen } = await openSheet()
	const field = filePicker()
	await userEvent.upload(field, [await pagePhoto("page-1.png"), await pagePhoto("page-2.png")])
	await expect.element(screen.getByRole("img", { name: "Photo 2 of 2" })).toBeVisible()
	// A PDF can't join photos; the line says so, and removing a photo answers it.
	await userEvent.upload(field, pdf("Soup.pdf"))
	await expect
		.element(screen.getByText("One PDF or a few photos, not both in the same import."))
		.toBeVisible()
	await screen.getByRole("button", { name: "Remove photo 2 of 2" }).click()
	await expect
		.element(screen.getByText("One PDF or a few photos, not both in the same import."))
		.not.toBeInTheDocument()
	const jobs = app.fake.db.all("importJobs").length
	await screen.getByRole("button", { name: "Add", exact: true }).click()
	await expect.poll(() => app.fake.db.all("importJobs").length).toBe(jobs + 1)
	const job = app.fake.db.all("importJobs").at(-1)
	expect(job?.intakeContext).toBe("attachment")
	expect(app.fake.db.all("importUploadSessions").map((slot) => slot.status)).toEqual(["consumed"])
})

test("photos go up side by side, and the import still names them in the pages' order", async () => {
	const { app, screen } = await openSheet()
	const upload = app.files.upload.bind(app.files)
	const landed: (string | undefined)[] = []
	const started: string[] = []
	let everyoneStarted = () => {}
	const all = new Promise<void>((resolve) => {
		everyoneStarted = resolve
	})
	// The first page is held until both have started, and lands last.
	app.files.upload = async (file, scope) => {
		const place = started.push("page")
		if (place === 2) everyoneStarted()
		await all
		if (place === 1) await new Promise((resolve) => setTimeout(resolve, 60))
		const sent = await upload(file, scope)
		landed[place - 1] = sent.ok ? sent.sessionId : undefined
		return sent
	}
	await userEvent.upload(filePicker(), [
		await pagePhoto("page-1.png"),
		await pagePhoto("page-2.png"),
	])
	await expect.element(screen.getByRole("img", { name: "Photo 2 of 2" })).toBeVisible()
	const createJob = vi.spyOn(app.fake.client, "mutation")
	await screen.getByRole("button", { name: "Add", exact: true }).click()
	await expect.poll(() => landed.length).toBe(2)
	await expect
		.poll(() =>
			createJob.mock.calls.flatMap(
				([, args]) =>
					(args as { attachmentSessionIds?: string[] } | undefined)?.attachmentSessionIds ?? [],
			),
		)
		.toEqual(landed)
})

test("a file the route refused keeps the sheet open with the route's own sentence", async () => {
	const { app, screen } = await openSheet()
	await userEvent.upload(filePicker(), pdf("Long.pdf"))
	await expect.element(screen.getByRole("img", { name: "Long.pdf" })).toBeVisible()
	app.files.failNext("refused", "Buna reads up to 12 pages at a time. Send fewer pages.")
	const jobs = app.fake.db.all("importJobs").length
	await screen.getByRole("button", { name: "Add", exact: true }).click()
	await expect
		.element(screen.getByText("Buna reads up to 12 pages at a time. Send fewer pages."))
		.toBeVisible()
	await expect.element(screen.getByRole("img", { name: "Long.pdf" })).toBeVisible()
	expect(app.fake.db.all("importJobs")).toHaveLength(jobs)
})

test("one refused photo stops the others at once, makes no import and keeps them all", async () => {
	const { app, screen } = await openSheet()
	await userEvent.upload(filePicker(), [
		await pagePhoto("page-1.png"),
		await pagePhoto("page-2.png"),
	])
	await expect.element(screen.getByRole("img", { name: "Photo 2 of 2" })).toBeVisible()
	let calls = 0
	// The second never answers until it is told to stop.
	app.files.upload = (_file, { signal }) => {
		calls += 1
		if (calls === 1) return Promise.resolve({ ok: false, trouble: "refused", message: "No." })
		return new Promise((resolve) => {
			const stopped = () => resolve({ ok: false, trouble: "unavailable" })
			if (signal?.aborted) stopped()
			signal?.addEventListener("abort", stopped)
		})
	}
	const jobs = app.fake.db.all("importJobs").length
	await screen.getByRole("button", { name: "Add", exact: true }).click()
	await expect.element(screen.getByText("No.", { exact: true })).toBeVisible()
	await expect.element(screen.getByRole("img", { name: "Photo 2 of 2" })).toBeVisible()
	expect(calls).toBe(2)
	expect(app.fake.db.all("importJobs")).toHaveLength(jobs)
})

test("a lost answer for the job lets the files go, so the same pages are never read twice", async () => {
	const { app, screen } = await openSheet()
	await userEvent.upload(filePicker(), await pagePhoto("page-1.png"))
	await expect.element(screen.getByRole("img", { name: "Photo 1 of 1" })).toBeVisible()
	app.fake.dropNextAnswer("importJobs:createJob")
	await screen.getByRole("button", { name: "Add", exact: true }).click()
	await expect
		.element(
			screen.getByText(
				"Buna sent your files but lost the connection. Look under On the way before you try again.",
			),
		)
		.toBeVisible()
	await expect.element(screen.getByRole("img", { name: "Photo 1 of 1" })).not.toBeInTheDocument()
	// Nothing left to send.
	await expect
		.element(screen.getByRole("button", { name: "Add", exact: true }))
		.not.toBeInTheDocument()
})
