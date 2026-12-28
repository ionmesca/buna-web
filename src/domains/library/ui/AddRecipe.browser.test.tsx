// Add a recipe on the fake backend: links, one or a list, what the backend refuses, a recipe in words and
// its questions, and the list under them with what each import needs. Photos and PDFs are in
// import-files.browser.test.tsx.
import "@/design-system/styles/app.css"
import { type ReactNode, useState } from "react"
import { describe, expect, test, vi } from "vitest"
import { type Locator, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { api } from "@/backend"
import { fakeDomainError } from "@/backend/fake"
import { seedSecondHousehold } from "../../../../fixtures/household/library"
import {
	createLibraryApp,
	type LibraryApp,
	type LibraryAppOptions,
} from "../../../../fixtures/household/library-app"
import { AddRecipe, type AddRecipeProps } from "./AddRecipe"
import { WriteSheet } from "./WriteSheet"

type Rendered = Awaited<ReturnType<typeof render>>

async function open(
	options: LibraryAppOptions = {},
	more: Partial<AddRecipeProps> = {},
	arrange?: (app: LibraryApp) => void,
) {
	const app = createLibraryApp(options)
	arrange?.(app)
	const calls = { reviews: [] as string[], closed: 0 }
	const screen = await render(
		<app.Providers>
			<AddRecipe
				open
				onClose={() => {
					calls.closed += 1
				}}
				onReview={(jobId) => calls.reviews.push(jobId)}
				{...more}
			/>
		</app.Providers>,
	)
	return { app, screen, calls }
}

const linkField = (screen: Rendered) => screen.getByRole("textbox", { name: "Paste a link" })
const onTheWay = (screen: Rendered) => screen.getByRole("region", { name: "On the way" })

async function pasteInto(field: Locator, text: string) {
	await field.click()
	const clipboardData = new DataTransfer()
	clipboardData.setData("text/plain", text)
	field
		.element()
		.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }))
}

test("a recipe told for one household is not imported after another tab switches; the words stay", async () => {
	const { app, screen } = await open()
	await screen.getByRole("button", { name: "Write it" }).click()
	const told = screen.getByLabelText("Recipe", { exact: true })
	await userEvent.type(told, "Buttered toast. 2 slices bread. Toast and butter.")
	const jobs = app.fake.db.all("importJobs").length
	const cabin = seedSecondHousehold(app.fake.db, app.household)
	await app.fake.client.mutation(api.householdMembers.setDefaultHousehold, { householdId: cabin })
	await screen.getByRole("button", { name: "Add", exact: true }).click()
	await expect
		.element(
			screen.getByText(
				"You switched to The cabin in another tab, so nothing was added. Reopen this to add to The cabin.",
			),
		)
		.toBeVisible()
	await expect.element(told).toHaveValue("Buttered toast. 2 slices bread. Toast and butter.")
	expect(app.fake.db.all("importJobs")).toHaveLength(jobs)
})

test("closing a recipe half told asks first, and Cancel keeps the words", async () => {
	const { screen } = await open()
	await screen.getByRole("button", { name: "Write it" }).click()
	const told = screen.getByLabelText("Recipe", { exact: true })
	await userEvent.type(told, "Buttered toast.")
	await userEvent.keyboard("{Escape}")
	await expect.element(screen.getByText("Discard changes?")).toBeVisible()
	await screen.getByRole("button", { name: "Cancel" }).click()
	await expect.element(screen.getByText("Discard changes?")).not.toBeInTheDocument()
	await expect.element(told).toHaveValue("Buttered toast.")
	await screen.getByRole("button", { name: "Close" }).click()
	await screen.getByRole("button", { name: "Discard changes" }).click()
	await expect.element(told).not.toBeInTheDocument()
})

test("a told recipe on its way holds the sheet open, so a refusal finds the words still there", async () => {
	const { app, screen } = await open()
	await screen.getByRole("button", { name: "Write it" }).click()
	const told = screen.getByLabelText("Recipe", { exact: true })
	await userEvent.type(told, "Buttered toast.")
	app.fake.failNext("importJobs:createJob", new Error("Server Error"))
	const release = app.fake.hold()
	const send = screen.getByRole("button", { name: "Add", exact: true })
	await send.click()
	await expect.element(send).toBeDisabled()
	await userEvent.keyboard("{Escape}")
	await screen.getByRole("button", { name: "Close" }).click()
	await expect.element(screen.getByText("Discard changes?")).not.toBeInTheDocument()
	release()
	await expect.element(send).toBeEnabled()
	await expect.element(told).toHaveValue("Buttered toast.")
})

test("the sheet imports nothing until it knows its household, then imports there", async () => {
	const app = createLibraryApp()
	const { householdId, userIds } = app.household
	// The moment before the backend answers whose household this is.
	const membership = app.fake.db
		.all("householdMembers")
		.find((m) => m.userId === userIds.ana && m.householdId === householdId)
	if (!membership) throw new Error("Ana is a member")
	app.fake.db.delete(membership._id)
	const screen = await render(
		<app.Providers>
			<WriteSheet writing={{ mode: "text" }} onClose={() => {}} />
		</app.Providers>,
	)
	await userEvent.type(screen.getByLabelText("Recipe", { exact: true }), "Toast. Butter it.")
	const addButton = screen.getByRole("button", { name: "Add", exact: true })
	await expect.element(addButton).toBeDisabled()
	app.fake.db.insert("householdMembers", { householdId, userId: userIds.ana, role: "owner" })
	await app.fake.client.mutation(api.householdMembers.setDefaultHousehold, { householdId })
	await expect.element(addButton).toBeEnabled()
	await addButton.click()
	await expect
		.poll(() =>
			app.fake.db.all("importJobs").filter((job) => job.preExtractedText === "Toast. Butter it."),
		)
		.toHaveLength(1)
	const job = app.fake.db
		.all("importJobs")
		.find((row) => row.preExtractedText === "Toast. Butter it.")
	expect(job?.householdId).toBe(householdId)
})

test("when the household can't be read, the sheet says so, and Retry lets it import", async () => {
	const app = createLibraryApp()
	app.fake.failQuery("households:getHousehold", new Error("offline"))
	const screen = await render(
		<app.Providers>
			<WriteSheet writing={{ mode: "text" }} onClose={() => {}} />
		</app.Providers>,
	)
	await userEvent.type(screen.getByLabelText("Recipe", { exact: true }), "Toast. Butter it.")
	const addButton = screen.getByRole("button", { name: "Add", exact: true })
	await expect
		.element(screen.getByRole("alert").filter({ hasText: "Lost connection" }))
		.toBeVisible()
	await expect.element(addButton).toBeDisabled()
	app.fake.failQuery("households:getHousehold", undefined)
	await screen.getByRole("button", { name: "Retry" }).click()
	await expect.element(addButton).toBeEnabled()
})

test("a list of links pasted at once: refused ones stay with why, a lost answer says where to look, the rest go", async () => {
	const { app, screen } = await open()
	const links = linkField(screen)
	await pasteInto(
		links,
		"https://www.example.com/recipes/green-curry\nhttps://www.example.com/limit/pho\nhttps://www.example.com/recipes/ramen",
	)
	const jobs = app.fake.db.all("importJobs").length
	// The green curry's import lands, and its answer is lost on the way back.
	app.fake.dropNextAnswer("importJobs:createJob")
	await screen.getByRole("button", { name: "Add 3" }).click()
	await expect.element(screen.getByText("Couldn't add 1 link. It's still here.")).toBeVisible()
	const notice = screen.getByRole("alert")
	await expect
		.element(notice.getByText("You've reached today's import limit. Try again tomorrow."))
		.toBeVisible()
	// Only the refusal waits to be tried again; the lost one may be in, so it says where to look.
	await expect.element(links).toHaveValue("https://www.example.com/limit/pho")
	await expect
		.element(
			notice.getByText(
				"Lost connection, so 1 link may be in already. Look under On the way before you try again.",
			),
		)
		.toBeVisible()
	await expect.element(notice.getByText("example.com/recipes/green-curry")).toBeVisible()
	expect(app.fake.db.all("importJobs")).toHaveLength(jobs + 2)
	// And there it is.
	await expect.element(onTheWay(screen).getByRole("button", { name: /^Green curry/ })).toBeVisible()
})

test("a link added stands under the field, which is ready for the next one", async () => {
	const { screen, calls } = await open({ noImports: true })
	const links = linkField(screen)
	await expect.element(screen.getByRole("button", { name: /^Add/ })).not.toBeInTheDocument()
	await userEvent.type(links, "not a link{Enter}")
	await expect
		.element(screen.getByText("That doesn't look like a link. Paste a recipe URL."))
		.toBeVisible()
	await userEvent.fill(links, "https://www.example.com/recipes/ramen")
	await userEvent.keyboard("{Enter}")
	await expect.element(links).toHaveValue("")
	await screen.getByRole("button", { name: "Look, Ramen" }).click()
	expect(calls.reviews).toHaveLength(1)
	expect(calls.closed).toBe(0)
})

test("a month's imports used up: the backend's sentence, and the way to Plan", async () => {
	const { app, screen } = await open()
	const said =
		"You've used all 10 Buna Cloud Free imports this month. Buna Cloud Plus includes 100 a month."
	app.fake.failNext("importJobs:createJob", fakeDomainError("quota_exceeded", said))
	await userEvent.type(linkField(screen), "https://example.com/pho")
	await screen.getByRole("button", { name: "Add", exact: true }).click()
	await expect.element(screen.getByText(said)).toBeVisible()
	await expect
		.element(screen.getByRole("link", { name: "Open Settings" }))
		.toHaveAttribute("href", "/settings/plan?limit=imports")
})

test("a full library: the backend's sentence, and the way to what helps", async () => {
	const { app, screen } = await open()
	const said =
		"This household has reached its limit of 100 saved recipes. Archiving some makes room. Buna Cloud Plus holds 2,000."
	app.fake.failNext(
		"importJobs:createJob",
		fakeDomainError("quota_exceeded", said, { resource: "recipes.active" }),
	)
	await userEvent.type(linkField(screen), "https://example.com/pho")
	await screen.getByRole("button", { name: "Add", exact: true }).click()
	await expect.element(screen.getByText(said)).toBeVisible()
	await expect
		.element(screen.getByRole("link", { name: "Open Settings" }))
		.toHaveAttribute("href", "/settings/plan?limit=recipes")
})

/** The shell's card, as far as this needs one. */
function Beside({
	title,
	onClose,
	children,
}: {
	title: string
	onClose?(): void
	children: ReactNode
}) {
	return (
		<aside aria-label={title}>
			<button type="button" onClick={onClose}>
				Close
			</button>
			{children}
		</aside>
	)
}

test("the card beside the page takes the focus and gives it back; a window made narrow keeps the link", async () => {
	function Room() {
		const [adding, setAdding] = useState(false)
		const [narrow, setNarrow] = useState(false)
		return (
			<>
				<button type="button" onClick={() => setAdding(true)}>
					New
				</button>
				<button type="button" onClick={() => setNarrow(true)}>
					Narrow
				</button>
				<AddRecipe
					open={adding}
					{...(narrow ? {} : { Card: Beside })}
					onClose={() => setAdding(false)}
					onReview={() => {}}
				/>
			</>
		)
	}
	const app = createLibraryApp()
	const screen = await render(
		<app.Providers>
			<Room />
		</app.Providers>,
	)
	const opener = screen.getByRole("button", { name: "New" })
	await opener.click()
	const card = screen.getByRole("complementary", { name: "Add a recipe" })
	await expect.element(linkField(screen)).toHaveFocus()
	await card.getByRole("button", { name: "Close" }).click()
	await expect.element(card).not.toBeInTheDocument()
	await expect.element(opener).toHaveFocus()
	await opener.click()
	await userEvent.fill(linkField(screen), "https://example.com/pho")
	await screen.getByRole("button", { name: "Narrow" }).click()
	const sheet = screen.getByRole("dialog", { name: "Add a recipe" })
	await expect.element(sheet.getByRole("textbox")).toHaveValue("https://example.com/pho")
})

describe("what is on its way", () => {
	test("each says what it needs: stop one, try a failed one again, remove one", async () => {
		const { app, screen } = await open()
		const list = onTheWay(screen)
		const slow = list.getByRole("button", { name: /slow-roast/ })
		await slow.click()
		await screen.getByRole("button", { name: "Stop", exact: true }).click()
		await expect.element(slow).not.toBeInTheDocument()

		await list.getByRole("button", { name: /^Retry, .*our-holiday/ }).click()
		await expect.element(list.getByRole("button", { name: /^Retry,/ })).not.toBeInTheDocument()
		await expect.element(list.getByRole("button", { name: /^[^,]*our-holiday/ })).toHaveFocus()

		const reel = list.getByRole("button", { name: /^Instagram reel/ })
		await reel.click()
		await screen.getByRole("button", { name: "Remove", exact: true }).click()
		await expect.element(reel).not.toBeInTheDocument()
		expect(app.navigations).toEqual([])
	})

	test("the text a post kept to itself is asked for, and goes in with its link", async () => {
		const { app, screen } = await open()
		await screen.getByRole("button", { name: "Add the text, Instagram reel" }).click()
		const caption = screen.getByRole("textbox", { name: "Caption" })
		await userEvent.fill(caption, "Lentil soup. 200 g lentils. Boil them.")
		await screen.getByRole("button", { name: "Add", exact: true }).click()
		await expect
			.poll(() => app.fake.db.all("importJobs").at(-1))
			.toMatchObject({
				preExtractedText: "Lentil soup. 200 g lentils. Boil them.",
				url: expect.stringContaining("instagram.com/reel/"),
			})
		// The words are in: the list is back.
		await expect.element(caption).not.toBeInTheDocument()
		await expect.element(onTheWay(screen)).toBeVisible()
	})

	test("a ready recipe leaves from a right-click, once asked, without opening its review", async () => {
		const { app, screen, calls } = await open()
		const ready = screen.getByRole("button", { name: /^Lentil curry/ })
		await ready.click({ button: "right" })
		await screen.getByRole("menuitem", { name: "Remove" }).click()
		const question = screen.getByRole("alertdialog", { name: "Remove this import?" })
		await question.getByRole("button", { name: "Close" }).click()
		await expect.element(ready).toBeVisible()
		await ready.click({ button: "right" })
		await screen.getByRole("menuitem", { name: "Remove" }).click()
		await question.getByRole("button", { name: "Remove" }).click()
		await expect.element(ready).not.toBeInTheDocument()
		// Off the list for good.
		const job = () => app.fake.db.get(String(app.library?.imports.ready))
		await expect.poll(() => job()?.dismissedAt).toBeTruthy()
		await expect.element(ready).not.toBeInTheDocument()
		expect(calls.reviews).toEqual([])
	})

	test("a saved one stands under Saved this week with where it came from, and opens its recipe", async () => {
		const onRead = vi.fn()
		const { app, screen } = await open({}, { onRead }, ({ fake, library }) =>
			fake.db.patch(String(library?.imports.ready), {
				status: "saved",
				settledAt: Date.now(),
				recipeId: fake.db.all("recipes")[0]?._id,
			}),
		)
		const saved = screen
			.getByRole("region", { name: "Saved this week" })
			.getByRole("button", { name: /saved to library/i })
		await saved.click()
		expect(onRead).toHaveBeenCalledWith(app.fake.db.all("recipes")[0]?._id)
	})
})
