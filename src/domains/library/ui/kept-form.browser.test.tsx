// What stands in Add a recipe stays until it has gone in: the next link while the first is on its way, a
// form left for a review or for another page, and photos staged when it was closed.
import "@/design-system/styles/app.css"
import { type ReactNode, useState } from "react"
import { afterEach, expect, test, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import {
	createLibraryApp,
	type LibraryApp,
	type LibraryAppOptions,
} from "../../../../fixtures/household/library-app"
import { AddRecipe } from "./AddRecipe"

afterEach(() => vi.restoreAllMocks())

const SOUP = "https://www.example.com/recipes/soup"
const RAMEN = "https://www.example.com/recipes/ramen"
const REFUSED = "https://www.example.com/limit/pho"

const field = () => page.getByRole("textbox", { name: "Paste a link" })
const add = (name = "Add") => page.getByRole("button", { name, exact: true })
const photo = () => page.getByRole("img", { name: "Photo 1 of 1" })

async function stagePhoto(name = "page.png") {
	const canvas = new OffscreenCanvas(60, 80)
	canvas.getContext("2d")?.fillRect(10, 10, 40, 4)
	const input = document.querySelector<HTMLInputElement>("input[type=file]")
	if (!input) throw new Error("Add a recipe has a file field")
	await userEvent.upload(
		input,
		new File([await canvas.convertToBlob()], name, { type: "image/png" }),
	)
}

const Beside = ({ title, children }: { title: string; children: ReactNode }) => (
	<aside aria-label={title}>{children}</aside>
)

/** Its page as far as this needs one: what is open over it, whether there is room for the card, and gone. */
function Room({ start = true }: { start?: boolean }) {
	const [open, setOpen] = useState(start)
	const [review, setReview] = useState(false)
	const [wide, setWide] = useState(false)
	const [here, setHere] = useState(true)
	const press = { open: setOpen, review: setReview, wide: setWide, here: setHere }
	Object.assign(window, { press })
	return here ? (
		<AddRecipe
			open={open}
			aside={review}
			{...(wide ? { Card: Beside } : {})}
			onClose={() => setOpen(false)}
			onReview={() => setReview(true)}
		/>
	) : null
}
const press = (what: "open" | "review" | "wide" | "here", on: boolean) =>
	(window as unknown as { press: Record<string, (on: boolean) => void> }).press[what]?.(on)

async function openRoom(options: LibraryAppOptions = {}, arrange?: (app: LibraryApp) => void) {
	const app = createLibraryApp(options)
	arrange?.(app)
	await render(
		<app.Providers>
			<Room />
		</app.Providers>,
	)
	await expect.element(page.getByRole("button", { name: "Photo" })).toBeVisible()
	return app
}

test("the next link, pasted while the first is on its way, waits in the field; so does a photo", async () => {
	const app = await openRoom({ latencyMs: 400 })
	const jobs = () => app.fake.db.all("importJobs").length
	const before = jobs()
	await userEvent.fill(field(), SOUP)
	await add().click()
	await userEvent.fill(field(), RAMEN)
	await stagePhoto()
	await expect.element(photo()).toBeVisible()
	await expect.element(add()).toBeEnabled()
	expect(jobs()).toBe(before + 1)
	await expect.element(field()).toHaveValue(RAMEN)
	await expect.element(photo()).toBeVisible()
})

test("a refused link comes back before what was pasted behind it, a space between them", async () => {
	await openRoom({ latencyMs: 400 })
	await userEvent.fill(field(), REFUSED)
	await add().click()
	await userEvent.fill(field(), `${REFUSED}${RAMEN}`)
	await expect.element(page.getByText("Couldn't add 1 link. It's still here.")).toBeVisible()
	await expect.element(field()).toHaveValue(`${REFUSED} ${RAMEN}`)
	await expect.element(add("Add 2")).toBeEnabled()
})

test("photos go with one link; the others stay for the next time", async () => {
	const app = await openRoom()
	await userEvent.fill(field(), `${SOUP} ${RAMEN}`)
	await stagePhoto()
	await expect.element(photo()).toBeVisible()
	await add().click()
	await expect.element(photo()).not.toBeInTheDocument()
	expect(app.fake.db.all("importJobs").at(-1)?.url).toBe(SOUP)
	await expect.element(field()).toHaveValue(RAMEN)
})

test("a review in its place, or another page, and it comes back as it was", async () => {
	await openRoom()
	await userEvent.fill(field(), SOUP)
	await stagePhoto()
	await expect.element(photo()).toBeVisible()
	press("review", true)
	await expect.element(page.getByRole("dialog")).not.toBeInTheDocument()
	press("review", false)
	await expect.element(field()).toHaveValue(SOUP)
	await expect.element(photo()).toBeVisible()
	press("here", false)
	await expect.element(page.getByRole("dialog")).not.toBeInTheDocument()
	press("here", true)
	await expect.element(field()).toHaveValue(SOUP)
	await expect.element(photo()).toBeVisible()
	await expect.poll(() => (photo().element() as HTMLImageElement).naturalWidth).toBeGreaterThan(0)
	// Nothing of it is left once it has gone in.
	await add().click()
	await expect.element(photo()).not.toBeInTheDocument()
	press("here", false)
	await expect.element(page.getByRole("dialog")).not.toBeInTheDocument()
	press("here", true)
	await expect.element(field()).toHaveValue("")
})

const jobsOf = (app: LibraryApp) => app.fake.db.all("importJobs").length
const goAndReturn = async () => {
	press("here", false)
	await expect.element(page.getByRole("dialog")).not.toBeInTheDocument()
	press("here", true)
	await expect.element(field()).toBeVisible()
}
const shutAndOpen = async () => {
	await userEvent.keyboard("{Escape}")
	await expect.element(page.getByRole("dialog")).not.toBeInTheDocument()
	press("open", true)
	await expect.element(field()).toBeVisible()
}

test("photos closed over before the import's answer have gone, and are never sent twice", async () => {
	const app = await openRoom()
	const before = jobsOf(app)
	await userEvent.fill(field(), SOUP)
	await stagePhoto()
	await expect.element(photo()).toBeVisible()
	const answer = app.fake.hold()
	await add().click()
	await expect.poll(() => app.files.sent).toBe(1)
	await shutAndOpen()
	// Still on its way: it stands there as it was sent, and can't go again.
	await expect.element(photo()).toBeVisible()
	await expect.element(add()).toBeDisabled()
	answer()
	await expect.element(photo()).not.toBeInTheDocument()
	await expect.element(field()).toHaveValue("")
	expect(jobsOf(app)).toBe(before + 1)
	expect(app.files.sent).toBe(1)
})

test("photos closed over while they go up make no import, and go when asked again", async () => {
	const app = await openRoom()
	const before = jobsOf(app)
	const upload = vi.spyOn(app.files, "upload").mockImplementationOnce(
		(_, { signal }) =>
			new Promise((_done, fail) => {
				signal?.addEventListener("abort", () => fail(new Error("stopped")))
			}),
	)
	await stagePhoto()
	await expect.element(photo()).toBeVisible()
	await add().click()
	await expect.poll(() => upload.mock.calls.length).toBe(1)
	await shutAndOpen()
	await expect.element(photo()).toBeVisible()
	expect(jobsOf(app)).toBe(before)
	await add().click()
	await expect.element(photo()).not.toBeInTheDocument()
	expect(jobsOf(app)).toBe(before + 1)
})

test("opened again while it is still closing, its photos are there", async () => {
	await openRoom()
	await stagePhoto()
	await expect.element(page.getByRole("button", { name: "Remove photo 1 of 1" })).toBeVisible()
	const leaving = page.getByRole("dialog").element()
	press("open", false)
	await expect.poll(() => leaving.hasAttribute("data-ending-style")).toBe(true)
	press("open", true)
	await expect.poll(() => leaving.isConnected).toBe(false)
	await expect.element(photo()).toBeVisible()
})

test("a link sent before the page was left is gone on the way back; a refused one says why", async () => {
	const app = await openRoom()
	const before = jobsOf(app)
	/** Sends what is in the field, and has the answer wait until the page is back. */
	const sendAndReturn = async () => {
		const answer = app.fake.hold()
		await add().click()
		await goAndReturn()
		// Still on its way, as before the page was left.
		await expect.element(add()).toBeDisabled()
		answer()
	}
	await userEvent.fill(field(), SOUP)
	await sendAndReturn()
	await expect.poll(() => jobsOf(app)).toBe(before + 1)
	await expect.element(field()).toHaveValue("")
	await userEvent.fill(field(), REFUSED)
	await sendAndReturn()
	await expect.element(page.getByText("Couldn't add 1 link. It's still here.")).toBeVisible()
	await expect.element(field()).toHaveValue(REFUSED)
	// Said once: the next time it is only the link.
	await goAndReturn()
	await expect.element(field()).toHaveValue(REFUSED)
	await expect
		.element(page.getByText("Couldn't add 1 link. It's still here."))
		.not.toBeInTheDocument()
})

test("a longer link pasted over the one on its way stays whole", async () => {
	const app = await openRoom({ latencyMs: 400 })
	const before = jobsOf(app)
	await userEvent.fill(field(), SOUP)
	await add().click()
	await userEvent.fill(field(), `${SOUP}/with-bread`)
	await expect.element(add()).toBeEnabled()
	expect(jobsOf(app)).toBe(before + 1)
	await expect.element(field()).toHaveValue(`${SOUP}/with-bread`)
})

test("closed with a link it opens empty; closed with photos they are still there", async () => {
	await openRoom()
	await userEvent.fill(field(), SOUP)
	await shutAndOpen()
	await expect.element(field()).toHaveValue("")
	await userEvent.fill(field(), SOUP)
	await stagePhoto()
	await expect.element(photo()).toBeVisible()
	await shutAndOpen()
	await expect.element(photo()).toBeVisible()
	await expect.element(field()).toHaveValue(SOUP)
	await page.getByRole("button", { name: "Remove photo 1 of 1" }).click()
	await userEvent.fill(field(), "")
	await shutAndOpen()
	await expect.element(photo()).not.toBeInTheDocument()
})

test("a window made wide again leaves the focus in the words being written", async () => {
	await page.viewport(1440, 900)
	await openRoom()
	press("wide", true)
	await page.getByRole("button", { name: "Write it" }).click()
	const told = page.getByLabelText("Recipe", { exact: true })
	await userEvent.type(told, "Toast.")
	press("wide", false)
	await expect.element(page.getByRole("complementary")).not.toBeInTheDocument()
	press("wide", true)
	await expect.element(page.getByRole("complementary")).toBeInTheDocument()
	await userEvent.keyboard(" Butter it.")
	await expect.element(told).toHaveValue("Toast. Butter it.")
	expect((document.querySelector("aside input:not([type=file])") as HTMLInputElement).value).toBe(
		"",
	)
})
