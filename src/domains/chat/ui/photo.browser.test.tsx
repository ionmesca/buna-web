// A photo in Chat's composer, in real Chromium on the fake backend: the + offers Ask about a photo
// beside Import a recipe; a chosen photo sits above the field with its ✕ and goes with the words;
// the person's bubble shows it, then the saved one; a file Chat can't read gets one line saying
// why; and Check receipt arms the strip with a door to the picker. With VITE_S8_SHOTS=<dir> it also
// writes the shots for review.
import "@/design-system/styles/app.css"
import { afterEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { chatWorld } from "../../../../fixtures/household/chat-world"
import { STAGING_COPY } from "../photo"
import { sharedPhotoTray } from "../photo-tray"
import { enterChatScope } from "../status"
import { ChatSurface } from "./ChatSurface"

const SHOTS = import.meta.env.VITE_S8_SHOTS as string | undefined

async function mount() {
	enterChatScope(null)
	sharedPhotoTray().rescope(null, false)
	localStorage.clear()
	const world = chatWorld({ replies: [{ reply: "That receipt has milk, eggs and lemons." }] })
	await render(
		world.wrap(
			<div className="flex h-[760px] w-[390px] flex-col bg-background text-label-primary">
				<ChatSurface frame="panel" />
			</div>,
		),
	)
	await world.settle()
	return world
}

afterEach(() => {
	document.documentElement.dataset.theme = "light"
})

async function shot(name: string) {
	if (!SHOTS) return
	for (const theme of ["light", "dark"] as const) {
		document.documentElement.dataset.theme = theme
		await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined)))
		await page.screenshot({ path: `${SHOTS}/component-photo-${name}-${theme}.png` })
	}
}

/** A real image the browser can decode: a small striped PNG. */
async function photoFile(name = "receipt.png"): Promise<File> {
	const canvas = new OffscreenCanvas(300, 400)
	const context = canvas.getContext("2d")
	if (!context) throw new Error("no canvas")
	for (let y = 0; y < 400; y += 40) {
		context.fillStyle = y % 80 === 0 ? "#f4efe6" : "#d9cbb3"
		context.fillRect(0, y, 300, 40)
	}
	const blob = await canvas.convertToBlob({ type: "image/png" })
	return new File([blob], name, { type: "image/png" })
}

const picker = () => {
	const input = document.querySelector<HTMLInputElement>('input[type="file"]')
	if (!input) throw new Error("no file field")
	return page.elementLocator(input)
}

test("the + offers Ask about a photo and Import a recipe", async () => {
	await mount()
	await userEvent.click(page.getByRole("button", { name: "Attach" }))
	await expect.element(page.getByRole("menuitem", { name: "Ask about a photo" })).toBeVisible()
	await expect.element(page.getByRole("menuitem", { name: "Import a recipe" })).toBeVisible()
	await shot("menu")
	await userEvent.keyboard("{Escape}")
})

test("a chosen photo goes with the words, and the bubble shows it", async () => {
	const world = await mount()
	await userEvent.upload(picker(), await photoFile())
	await expect.element(page.getByRole("img", { name: "Photo 1 of 1" })).toBeVisible()
	const field = page.getByRole("textbox", { name: "Ask Buna" })
	await expect.element(field).toHaveAttribute("placeholder", "Ask about the photo")
	await userEvent.fill(field, "What did I buy?")
	await shot("staged")

	await userEvent.keyboard("{Enter}")
	const conversation = page.getByRole("list", { name: "Conversation" })
	await expect
		.element(conversation.getByText(/That receipt has milk, eggs and lemons/))
		.toBeVisible()
	await world.settle()
	// The saved photo, loaded through the private route, replaces the page's own preview.
	await expect.element(conversation.getByRole("img", { name: "Attached photo" })).toBeVisible()
	await expect.element(page.getByRole("list", { name: "Attached" })).not.toBeInTheDocument()
	expect(world.photos.reserved).toBe(1)
	await shot("sent")
})

test("the ✕ takes the photo off, and a file Chat can't read gets one line saying why", async () => {
	await mount()
	await userEvent.upload(picker(), await photoFile())
	await userEvent.click(page.getByRole("button", { name: "Remove photo 1 of 1" }))
	await expect.element(page.getByRole("list", { name: "Attached" })).not.toBeInTheDocument()

	const pdf = new File(["%PDF-1.4"], "menu.pdf", { type: "application/pdf" })
	await userEvent.upload(picker(), pdf)
	await expect.element(page.getByRole("status")).toHaveTextContent(STAGING_COPY.not_a_photo)
	await shot("refused")
})

test("Check receipt arms the strip with a door to the picker until a photo is chosen", async () => {
	const world = await mount()
	const asked = await world.runner.run("ask_about_photo", {}, { source: "plus" })
	expect(asked).toMatchObject({ ok: true })
	expect(sharedPhotoTray().read().armed).toBe(true)
	await expect.element(page.getByRole("button", { name: "Choose a photo" })).toBeVisible()
	await shot("armed")

	await userEvent.upload(picker(), await photoFile())
	await expect.element(page.getByRole("img", { name: "Photo 1 of 1" })).toBeVisible()
	await expect.element(page.getByRole("button", { name: "Choose a photo" })).not.toBeInTheDocument()
})
