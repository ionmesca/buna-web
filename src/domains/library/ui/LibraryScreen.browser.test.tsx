// The Library on the fake backend: shelves and Everything, search past the first page, filters,
// a new collection with Undo, filing from a card's menu (the one recipe menu, a drawer at this
// width), archive with its question and Undo, and the empty doors.
import "@/design-system/styles/app.css"
import { type ReactNode, useState } from "react"
import { afterEach, describe, expect, test, vi } from "vitest"
import { cdp, page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { type AuthPort, api, type Id } from "@/backend"
import { fakeDomainError } from "@/backend/fake"
import { presumeFirst } from "@/backend/fake/fakeAuth"
import { seedSecondHousehold } from "../../../../fixtures/household/library"
import {
	createLibraryApp,
	type LibraryApp,
	type LibraryAppOptions,
} from "../../../../fixtures/household/library-app"
import { ImportSheet } from "./ImportSheet"
import { LibraryScreen, type LibrarySearch } from "./LibraryScreen"

function Screen({ initial = {} }: { initial?: LibrarySearch }) {
	const [search, setSearch] = useState<LibrarySearch>(initial)
	return (
		<div className="mx-auto max-w-5xl">
			<LibraryScreen search={search} onSearch={setSearch} />
		</div>
	)
}

/** A row of the one recipe menu: a drawer at the phone width these tests run at. */
const menuRow = (screen: Awaited<ReturnType<typeof render>>, name: string) =>
	screen
		.getByRole("dialog", { name: /^Recipe actions, / })
		.getByRole("button", { name, exact: true })

async function open(options: LibraryAppOptions = {}, initial: LibrarySearch = {}) {
	const app = createLibraryApp(options)
	const screen = await render(
		<app.Providers>
			<Screen initial={initial} />
		</app.Providers>,
	)
	return { app, screen }
}

/** The sheet's hidden file field (the browser's picker opens from it). */
async function filePicker(screen: Awaited<ReturnType<typeof render>>) {
	await expect.element(screen.getByRole("button", { name: "Snap or attach" })).toBeVisible()
	const field = screen.container.ownerDocument.querySelector<HTMLInputElement>("input[type=file]")
	if (!field) throw new Error("the sheet has a file field")
	return field
}

/** A small page-shaped photo, as a camera or the library hands one over. */
async function pagePhoto(name: string) {
	const canvas = new OffscreenCanvas(60, 80)
	const context = canvas.getContext("2d")
	if (context) context.fillRect(10, 10, 40, 4)
	return new File([await canvas.convertToBlob({ type: "image/png" })], name, { type: "image/png" })
}

const pdf = (name: string) => new File(["%PDF-1.4"], name, { type: "application/pdf" })

/** A frame like the shell's: the title and the screen's own controls in one bar. */
function Bar(props: { title: string; actions?: ReactNode; children: ReactNode }) {
	return (
		<>
			<header className="flex items-center gap-sm">
				<h1 className="flex-1">{props.title}</h1>
				{props.actions}
			</header>
			<main>{props.children}</main>
		</>
	)
}

function Framed() {
	const [search, setSearch] = useState<LibrarySearch>({})
	return <LibraryScreen search={search} onSearch={setSearch} Frame={Bar} />
}

afterEach(() => page.viewport(414, 896))

test("search and filters sit in the header on the desktop, and under the title on a phone", async () => {
	await page.viewport(1280, 900)
	const app = createLibraryApp({})
	const screen = await render(
		<app.Providers>
			<Framed />
		</app.Providers>,
	)
	const header = screen.getByRole("banner")
	const body = screen.getByRole("main")
	await userEvent.type(header.getByRole("searchbox", { name: "Search recipes" }), "greek salad")
	await expect.element(body.getByText(/^Everything · 1$/)).toBeVisible()
	await header.getByRole("button", { name: "Clear search" }).click()
	await header.getByRole("button", { name: /^Filters/ }).click()
	await screen.getByRole("button", { name: "Under 30 min" }).click()
	// What applies is said over the recipes, where it can be taken off again.
	await expect
		.element(body.getByRole("button", { name: "Remove filter Under 30 min" }))
		.toBeInTheDocument()
	await userEvent.keyboard("{Escape}")
	await page.viewport(414, 896)
	await expect.element(body.getByRole("searchbox", { name: "Search recipes" })).toBeVisible()
	expect(header.getByRole("searchbox").elements()).toHaveLength(0)
})

test("the search field keeps every letter, however late the address answers", async () => {
	function Late() {
		const [search, setSearch] = useState<LibrarySearch>({})
		const answer = (next: LibrarySearch) => void setTimeout(() => setSearch(next), 120)
		return <LibraryScreen search={search} onSearch={answer} />
	}
	const app = createLibraryApp({})
	const screen = await render(
		<app.Providers>
			<Late />
		</app.Providers>,
	)
	const field = screen.getByRole("searchbox", { name: "Search recipes" })
	await userEvent.type(field, "greek salad", { delay: 25 } as never)
	expect((field.element() as HTMLInputElement).value).toBe("greek salad")
	await expect.element(screen.getByText(/^Everything · 1$/)).toBeVisible()
	await expect.element(field).toHaveValue("greek salad")
	await screen.getByRole("button", { name: "Clear search" }).click()
	await expect.element(field).toHaveValue("")
	await new Promise((resolve) => setTimeout(resolve, 200))
	await expect.element(field).toHaveValue("")
})

/** A tap as a finger makes it: the browser's own touch, then the click it sends after. */
async function tap(control: Element) {
	const frame = window.frameElement?.getBoundingClientRect()
	const box = control.getBoundingClientRect()
	const x = box.x + box.width / 2 + (frame?.x ?? 0)
	const y = box.y + box.height / 2 + (frame?.y ?? 0)
	const send = (type: string, touchPoints: { x: number; y: number }[]) =>
		(cdp() as { send(method: string, params: object): Promise<unknown> }).send(
			"Input.dispatchTouchEvent",
			{ type, touchPoints },
		)
	await send("touchStart", [{ x, y }])
	await send("touchEnd", [])
}

test("on a tablet, tapping an open card's ⋯ again puts its menu away", async () => {
	await page.viewport(1000, 800)
	const { screen } = await open()
	const more = screen.getByRole("button", { name: "Recipe actions, Greek salad" })
	await expect.element(more).toBeInTheDocument()
	more.element().scrollIntoView({ block: "center" })
	await tap(more.element())
	await expect.element(screen.getByRole("menu")).toBeVisible()
	await expect.poll(() => screen.getByRole("menu").element().getAnimations().length).toBe(0)
	await tap(more.element())
	await expect.element(screen.getByRole("menu")).not.toBeInTheDocument()
	await new Promise((resolve) => setTimeout(resolve, 200))
	expect(screen.getByRole("menu").elements()).toHaveLength(0)
})

describe("Library", () => {
	test("drawn before the session answers, it writes nothing until the person is signed in", async () => {
		const unanswered = (signedIn: boolean) => {
			let answer = () => {}
			const session = (auth: AuthPort) => {
				if (!signedIn) void auth.signOut()
				const first = presumeFirst(auth, "users_1")
				answer = first.answer
				return first.port
			}
			return { session, answer: () => answer() }
		}
		const trials = (app: LibraryApp) => app.fake.db.all("recipeCollections").length
		const ended = unanswered(false)
		const { app, screen } = await open({ seed: false, session: ended.session })
		ended.answer()
		await new Promise((resolve) => setTimeout(resolve, 300))
		expect(trials(app)).toBe(0)
		await screen.unmount()
		const back = unanswered(true)
		const again = await open({ seed: false, session: back.session })
		back.answer()
		await expect.poll(() => trials(again.app)).toBe(1)
	})

	test("opened again, the shelves are there with the recipes, before the backend answers", async () => {
		localStorage.clear()
		const first = await open()
		await expect.element(first.screen.getByText("1 needs you")).toBeVisible()
		await expect
			.poll(() => Object.keys(localStorage).some((key) => key.includes("getVisibleJobs")))
			.toBe(true)
		await first.screen.unmount()
		const { screen } = await open({ latencyMs: 60_000 })
		await expect.element(screen.getByRole("link", { name: /Tomato and bread soup/ })).toBeVisible()
		await expect
			.element(screen.getByRole("region", { name: "Collections" }).getByText("1 needs you"))
			.toBeVisible()
	})

	test("shelves, then Everything newest first with imports at its head", async () => {
		const { screen } = await open()
		await expect.element(screen.getByText("Everything · 13")).toBeVisible()
		const shelves = screen.getByRole("region", { name: "Collections" })
		await expect.element(shelves.getByText("Want to Try")).toBeVisible()
		await expect.element(shelves.getByText("Weeknight favourites")).toBeVisible()
		await expect.element(shelves.getByText("Cooked")).toBeVisible()
		await expect.element(shelves.getByText("Archived")).toBeVisible()
		await expect.element(shelves.getByText("1 needs you")).toBeVisible()
		await expect.element(screen.getByRole("link", { name: /Tomato and bread soup/ })).toBeVisible()
		await expect
			.element(screen.getByRole("button", { name: /^Review\. Lentil curry/ }))
			.toBeVisible()
	})

	test("search reaches recipes past the first page and hides the rail", async () => {
		const { screen } = await open({ extra: 60 })
		await expect.element(screen.getByText("Everything · 73")).toBeVisible()
		await userEvent.type(screen.getByPlaceholder("Search recipes"), "family recipe 3")
		await expect.element(screen.getByText(/^Everything · 11$/)).toBeVisible()
		await expect
			.element(screen.getByRole("region", { name: "Collections" }))
			.not.toBeInTheDocument()
		await userEvent.fill(screen.getByPlaceholder("Search recipes"), "zzz")
		await expect.element(screen.getByText("No matches")).toBeVisible()
		await screen.getByRole("button", { name: "Clear search" }).click()
		await expect.element(screen.getByRole("region", { name: "Collections" })).toBeVisible()
	})

	test("the first photos are there before the Library is shown", async () => {
		const app = createLibraryApp({})
		// Its own addresses: a photo another test showed is in the cache.
		for (const recipe of app.fake.db.all("recipes"))
			if (recipe.imageUrl)
				app.fake.db.patch(recipe._id, { imageUrl: `${recipe.imageUrl}?ahead=${Date.now()}` })
		const { container } = await render(
			<app.Providers>
				<div hidden>
					<Screen />
				</div>
			</app.Providers>,
		)
		// The list is behind another screen: nothing of it has a place on the page yet.
		const photos = () => [...container.querySelectorAll<HTMLImageElement>("[data-menu-for] img")]
		await expect.poll(() => photos().length).toBeGreaterThan(0)
		await expect.poll(() => photos().every((photo) => photo.naturalWidth > 0)).toBe(true)
	})

	test("cards show a photo's small copy, and draw a page at a time as the end comes near", async () => {
		// Before the page asks: a change made straight in the store is not announced to it.
		const app = createLibraryApp({ extra: 60 })
		const miso = app.library?.recipes["Miso salmon"] as string
		app.fake.db.patch(miso, { thumbUrl: "/art/plates/bowl-wave-onion-512.webp" })
		const screen = await render(
			<app.Providers>
				<Screen />
			</app.Providers>,
		)
		await expect.element(screen.getByText("Everything · 73")).toBeVisible()
		const misoCard = screen.getByRole("link", { name: /Miso salmon/ })
		await expect
			.poll(() => misoCard.element().querySelector("img")?.getAttribute("src"))
			.toBe("/art/plates/bowl-wave-onion-512.webp")
		const everything = screen.getByRole("region", { name: /Everything/ })
		const drawn = () => everything.getByRole("link").elements().length
		expect(drawn()).toBeLessThan(73)
		// The oldest recipe is drawn once the grid's end is scrolled near.
		const oldest = screen.getByRole("link", { name: /^Family recipe 1\b/ })
		await expect
			.poll(async () => {
				window.scrollTo(0, document.documentElement.scrollHeight)
				return oldest.elements().length
			})
			.toBe(1)
		expect(drawn()).toBe(73)
	})

	test("the first screenful is drawn first, over places no shorter than the cards to come", async () => {
		// Every change to the grid: how many recipes it had, and how tall its last place was.
		const seen: Array<{ cards: number; last: number }> = []
		const places = () => [...document.querySelectorAll("li:has(a[href*='/recipes/'])")]
		const look = () => {
			const cards = places()
			const last = cards[0]?.parentElement?.lastElementChild?.clientHeight ?? 0
			if (cards.length > 0 && seen.at(-1)?.cards !== cards.length)
				seen.push({ cards: cards.length, last })
		}
		const watch = new MutationObserver(look)
		watch.observe(document.body, { childList: true, subtree: true })
		const { app, screen } = await open({ extra: 60 })
		await expect.poll(() => seen.at(-1)?.cards).toBe(48)
		watch.disconnect()
		expect(seen[0]?.cards).toBe(12)
		const long = "Slow roasted shoulder of lamb with preserved lemons and olives"
		const miso = app.library?.recipes["Miso salmon"] as Id<"recipes">
		await app.fake.client.mutation(api.recipes.update, { id: miso, title: long })
		await expect
			.element(screen.getByRole("link", { name: new RegExp(`^${long}`) }))
			.toBeInTheDocument()
		const tallest = Math.max(...places().map((card) => card.clientHeight))
		expect(seen[0]?.last).toBeGreaterThanOrEqual(tallest)
	})

	test("a drawn card follows its recipe: a new title, and Want to Try filed from its menu", async () => {
		const { app, screen } = await open()
		await screen.getByRole("button", { name: "Recipe actions, Greek salad" }).click()
		await menuRow(screen, "Add to Want to Try").click()
		await userEvent.keyboard("{Escape}")
		await screen.getByRole("button", { name: "Recipe actions, Greek salad" }).click()
		await expect.element(menuRow(screen, "In Want to Try")).toBeVisible()
		await userEvent.keyboard("{Escape}")
		const salad = app.library?.recipes["Greek salad"] as string
		await app.fake.client.mutation(api.recipes.update, {
			id: salad as Id<"recipes">,
			title: "Village salad",
		})
		await expect.element(screen.getByRole("link", { name: /Village salad/ })).toBeVisible()
		await expect
			.element(screen.getByRole("button", { name: "Recipe actions, Village salad" }))
			.toBeVisible()
	})

	test("a filter narrows Everything; Clear brings it all back", async () => {
		const { screen } = await open()
		await screen.getByRole("button", { name: "Filters" }).click()
		const moved: Element[] = []
		const animate = Element.prototype.animate
		Element.prototype.animate = function (...args) {
			if (this.matches("[data-list-item], [data-list-leaving] *")) moved.push(this)
			return animate.apply(this, args)
		}
		try {
			await screen.getByRole("button", { name: "Japanese" }).click()
			await expect.element(screen.getByText("Everything · 1")).toBeVisible()
			// Another question is another list: no card slides to its new place.
			expect(moved).toEqual([])
		} finally {
			Element.prototype.animate = animate
		}
		await userEvent.keyboard("{Escape}")
		await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument()
		await screen.getByRole("button", { name: "Clear", exact: true }).click()
		await expect.element(screen.getByText("Everything · 13")).toBeVisible()
	})

	test("a new collection appears on the rail, and Undo takes it away", async () => {
		const { screen } = await open()
		await screen.getByRole("button", { name: "New collection" }).click()
		await userEvent.type(screen.getByLabelText("Name"), "Soups")
		await screen.getByRole("button", { name: "Create" }).click()
		const shelves = screen.getByRole("region", { name: "Collections" })
		await expect.element(shelves.getByText("Soups")).toBeVisible()
		await expect.element(screen.getByRole("listitem", { name: "Created Soups" })).toBeVisible()
		await screen.getByRole("button", { name: "Undo" }).click()
		await expect.element(shelves.getByText("Soups")).not.toBeInTheDocument()
	})

	test("a card's menu files it into a collection and archives it, with Undo", async () => {
		const { screen } = await open()
		await screen.getByRole("button", { name: "Recipe actions, Greek salad" }).click()
		// The sheet covers the card, so it names the recipe it acts on.
		await expect
			.element(screen.getByRole("dialog", { name: "Recipe actions, Greek salad" }))
			.toBeVisible()
		await menuRow(screen, "Add to collection").click()
		await screen.getByRole("button", { name: /^Weeknight favourites/ }).click()
		await expect
			.element(screen.getByRole("listitem", { name: "Added to Weeknight favourites" }))
			.toBeVisible()
		await expect
			.element(screen.getByRole("button", { name: /^Weeknight favourites/ }))
			.toHaveAttribute("aria-pressed", "true")
		await userEvent.keyboard("{Escape}")
		await screen.getByRole("button", { name: "Recipe actions, Greek salad" }).click()
		await menuRow(screen, "Archive").click()
		await screen
			.getByRole("alertdialog", { name: "Archive this recipe?" })
			.getByRole("button", { name: "Archive" })
			.click()
		await expect.element(screen.getByText("Everything · 12")).toBeVisible()
		// The message before this one leaves for a moment with an Undo of its own.
		await screen
			.getByRole("listitem", { name: "Archived" })
			.getByRole("button", { name: "Undo" })
			.click()
		await expect.element(screen.getByText("Everything · 13")).toBeVisible()
	})

	test("a right-click on a card opens the same menu there, for that recipe", async () => {
		const { screen } = await open()
		await screen.getByRole("link", { name: /Greek salad/ }).click({ button: "right" })
		await screen.getByRole("menuitem", { name: "Archive" }).click()
		await screen
			.getByRole("alertdialog", { name: "Archive this recipe?" })
			.getByRole("button", { name: "Archive" })
			.click()
		await expect.element(screen.getByText("Everything · 12")).toBeVisible()
		await expect.element(screen.getByRole("link", { name: /Greek salad/ })).not.toBeInTheDocument()
	})

	test("an empty Library shows its doors; a told recipe becomes an import card", async () => {
		const { screen } = await open({ seed: false })
		await expect.element(screen.getByText("Bring a recipe you love")).toBeVisible()
		await screen.getByRole("button", { name: "No link? Tell it to me" }).click()
		await userEvent.type(
			screen.getByLabelText("Recipe"),
			"Buttered toast. 2 slices bread, butter. Toast and butter.",
		)
		await screen.getByRole("button", { name: "Import" }).click()
		await expect.element(screen.getByRole("button", { name: /^Review\./ })).toBeVisible()
	})

	test("a recipe told for one household is not imported after another tab switches; the words stay", async () => {
		const { app, screen } = await open({}, { sheet: "import" })
		await screen.getByRole("button", { name: "No link? Tell it to me" }).click()
		const told = screen.getByLabelText("Recipe", { exact: true })
		await userEvent.type(told, "Buttered toast. 2 slices bread. Toast and butter.")
		const jobs = app.fake.db.all("importJobs").length
		const cabin = seedSecondHousehold(app.fake.db, app.household)
		await app.fake.client.mutation(api.householdMembers.setDefaultHousehold, { householdId: cabin })
		await screen.getByRole("button", { name: "Import", exact: true }).click()
		await expect
			.element(
				screen.getByText(
					"You switched to The cabin in another tab, so nothing was imported. Reopen this to import into The cabin.",
				),
			)
			.toBeVisible()
		await expect.element(told).toHaveValue("Buttered toast. 2 slices bread. Toast and butter.")
		expect(app.fake.db.all("importJobs")).toHaveLength(jobs)
	})

	test("closing a recipe half told asks first, and Cancel keeps the words", async () => {
		const { screen } = await open({}, { sheet: "import" })
		await screen.getByRole("button", { name: "No link? Tell it to me" }).click()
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
		const { app, screen } = await open({}, { sheet: "import" })
		await screen.getByRole("button", { name: "No link? Tell it to me" }).click()
		const told = screen.getByLabelText("Recipe", { exact: true })
		await userEvent.type(told, "Buttered toast.")
		app.fake.failNext("importJobs:createJob", new Error("Server Error"))
		const release = app.fake.hold()
		const send = screen.getByRole("button", { name: "Import", exact: true })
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
				<ImportSheet open mode="text" onOpenChange={() => {}} />
			</app.Providers>,
		)
		await userEvent.type(screen.getByLabelText("Recipe", { exact: true }), "Toast. Butter it.")
		const importButton = screen.getByRole("button", { name: "Import", exact: true })
		await expect.element(importButton).toBeDisabled()
		app.fake.db.insert("householdMembers", { householdId, userId: userIds.ana, role: "owner" })
		await app.fake.client.mutation(api.householdMembers.setDefaultHousehold, { householdId })
		await expect.element(importButton).toBeEnabled()
		await importButton.click()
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
				<ImportSheet open mode="text" onOpenChange={() => {}} />
			</app.Providers>,
		)
		await userEvent.type(screen.getByLabelText("Recipe", { exact: true }), "Toast. Butter it.")
		const importButton = screen.getByRole("button", { name: "Import", exact: true })
		await expect
			.element(screen.getByRole("alert").filter({ hasText: "Lost connection" }))
			.toBeVisible()
		await expect.element(importButton).toBeDisabled()
		app.fake.failQuery("households:getHousehold", undefined)
		await screen.getByRole("button", { name: "Retry" }).click()
		await expect.element(importButton).toBeEnabled()
	})

	test("many links: refused ones stay with why, a lost answer says check Imports, the rest import", async () => {
		const { app, screen } = await open({}, { sheet: "import" })
		await screen.getByRole("button", { name: "Paste many at once" }).click()
		const links = screen.getByLabelText("Links", { exact: true })
		await userEvent.type(
			links,
			"https://www.example.com/recipes/green-curry\nhttps://www.example.com/limit/pho\nhttps://www.example.com/recipes/ramen",
		)
		const jobs = app.fake.db.all("importJobs").length
		// The green curry's import lands, and its answer is lost on the way back.
		app.fake.dropNextAnswer("importJobs:createJob")
		await screen.getByRole("button", { name: "Import 3" }).click()
		await expect.element(screen.getByText("Couldn't import 1 link. It's still here.")).toBeVisible()
		const refused = screen.getByRole("listitem").filter({ hasText: "example.com/limit/pho" })
		await expect
			.element(refused.getByText("You've reached today's import limit. Try again tomorrow."))
			.toBeVisible()
		// Only the refusal waits to be tried again; the lost one may be in, so it says where to look.
		await expect.element(links).toHaveValue("https://www.example.com/limit/pho")
		await expect
			.element(
				screen.getByText(
					"Lost connection, so 1 link may have been imported. Check Imports before you try again.",
				),
			)
			.toBeVisible()
		const lost = screen.getByRole("listitem").filter({ hasText: "example.com/recipes/green-curry" })
		await expect.element(lost).toBeVisible()
		expect(app.fake.db.all("importJobs")).toHaveLength(jobs + 2)
		// No way off the sheet while a refused link waits in the field: leaving would drop it.
		expect(screen.getByRole("link", { name: "Open Imports" }).query()).toBeNull()

		// With nothing left to try again, a lost answer points straight to Imports.
		await userEvent.clear(links)
		await userEvent.type(links, "https://www.example.com/recipes/laksa")
		app.fake.dropNextAnswer("importJobs:createJob")
		await screen.getByRole("button", { name: "Import", exact: true }).click()
		await expect.element(links).toHaveValue("")
		await screen.getByRole("link", { name: "Open Imports" }).click()
		expect(app.navigations).toEqual(["/library/imports"])
	})

	test("the link sheet says when a paste is not a link, and opens many links at once", async () => {
		const { screen } = await open({}, { sheet: "import" })
		await userEvent.type(screen.getByLabelText("Link", { exact: true }), "not a link")
		await screen.getByRole("button", { name: "Import", exact: true }).click()
		await expect
			.element(screen.getByText("That doesn't look like a link. Paste a recipe URL."))
			.toBeVisible()
		await screen.getByRole("button", { name: "Paste many at once" }).click()
		await expect.element(screen.getByLabelText("Links", { exact: true })).toBeVisible()
	})

	test("a month's imports used up: the backend's sentence, and the way to Plan", async () => {
		const { app, screen } = await open({}, { sheet: "import" })
		const said =
			"You've used all 10 Buna Cloud Free imports this month. Buna Cloud Plus includes 100 a month."
		app.fake.failNext("importJobs:createJob", fakeDomainError("quota_exceeded", said))
		await userEvent.type(screen.getByLabelText("Link", { exact: true }), "https://example.com/pho")
		await screen.getByRole("button", { name: "Import", exact: true }).click()
		await expect.element(screen.getByText(said)).toBeVisible()
		await expect
			.element(screen.getByRole("link", { name: "Open Settings" }))
			.toHaveAttribute("href", "/settings/plan?limit=imports")
	})

	test("a full library: the backend's sentence, and the way to what helps", async () => {
		const { app, screen } = await open({}, { sheet: "import" })
		const said =
			"This household has reached its limit of 100 saved recipes. Archiving some makes room. Buna Cloud Plus holds 2,000."
		app.fake.failNext(
			"importJobs:createJob",
			fakeDomainError("quota_exceeded", said, { resource: "recipes.active" }),
		)
		await userEvent.type(screen.getByLabelText("Link", { exact: true }), "https://example.com/pho")
		await screen.getByRole("button", { name: "Import", exact: true }).click()
		await expect.element(screen.getByText(said)).toBeVisible()
		await expect
			.element(screen.getByRole("link", { name: "Open Settings" }))
			.toHaveAttribute("href", "/settings/plan?limit=recipes")
	})

	test("photos or a PDF go up first, then become one import that names them", async () => {
		const { app, screen } = await open({}, { sheet: "import" })
		const field = await filePicker(screen)
		await userEvent.upload(field, [await pagePhoto("page-1.png"), await pagePhoto("page-2.png")])
		await expect.element(screen.getByRole("img", { name: "Photo 2 of 2" })).toBeVisible()
		await expect
			.element(screen.getByText("Buna reads what you attached. Add the link too if you have one."))
			.toBeVisible()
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
		await screen.getByRole("button", { name: "Import from photo", exact: true }).click()
		await expect.poll(() => app.fake.db.all("importJobs").length).toBe(jobs + 1)
		const job = app.fake.db.all("importJobs").at(-1)
		expect(job?.intakeContext).toBe("attachment")
		expect(app.fake.db.all("importUploadSessions").map((slot) => slot.status)).toEqual(["consumed"])
	})

	test("photos go up side by side, and the import still names them in the pages' order", async () => {
		const { app, screen } = await open({}, { sheet: "import" })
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
		await userEvent.upload(await filePicker(screen), [
			await pagePhoto("page-1.png"),
			await pagePhoto("page-2.png"),
		])
		await expect.element(screen.getByRole("img", { name: "Photo 2 of 2" })).toBeVisible()
		const createJob = vi.spyOn(app.fake.client, "mutation")
		await screen.getByRole("button", { name: "Import from photos", exact: true }).click()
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
		const { app, screen } = await open({}, { sheet: "import" })
		await userEvent.upload(await filePicker(screen), pdf("Long.pdf"))
		await expect.element(screen.getByRole("img", { name: "Long.pdf" })).toBeVisible()
		app.files.failNext("refused", "Buna reads up to 12 pages at a time. Send fewer pages.")
		const jobs = app.fake.db.all("importJobs").length
		await screen.getByRole("button", { name: "Import from PDF", exact: true }).click()
		await expect
			.element(screen.getByText("Buna reads up to 12 pages at a time. Send fewer pages."))
			.toBeVisible()
		await expect.element(screen.getByRole("img", { name: "Long.pdf" })).toBeVisible()
		expect(app.fake.db.all("importJobs")).toHaveLength(jobs)
	})

	test("one refused photo stops the others at once, makes no import and keeps them all", async () => {
		const { app, screen } = await open({}, { sheet: "import" })
		await userEvent.upload(await filePicker(screen), [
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
		await screen.getByRole("button", { name: "Import from photos", exact: true }).click()
		await expect.element(screen.getByText("No.", { exact: true })).toBeVisible()
		await expect.element(screen.getByRole("img", { name: "Photo 2 of 2" })).toBeVisible()
		expect(calls).toBe(2)
		expect(app.fake.db.all("importJobs")).toHaveLength(jobs)
	})

	test("a lost answer for the job lets the files go, so the same pages are never read twice", async () => {
		const { app, screen } = await open({}, { sheet: "import" })
		await userEvent.upload(await filePicker(screen), await pagePhoto("page-1.png"))
		await expect.element(screen.getByRole("img", { name: "Photo 1 of 1" })).toBeVisible()
		app.fake.dropNextAnswer("importJobs:createJob")
		await screen.getByRole("button", { name: "Import from photo", exact: true }).click()
		await expect
			.element(
				screen.getByText(
					"Buna sent your files but couldn't confirm the import started. Check Imports in a moment before trying again.",
				),
			)
			.toBeVisible()
		await expect.element(screen.getByRole("img", { name: "Photo 1 of 1" })).not.toBeInTheDocument()
		await expect.element(screen.getByRole("button", { name: "Import", exact: true })).toBeDisabled()
	})

	test("with every recipe archived the rail stays, so Archived can still restore them", async () => {
		const { app, screen } = await open({ noImports: true })
		for (const id of Object.values(app.library?.recipes ?? {}))
			await app.runner.run("delete_recipe", { id }, { source: "test" })
		await expect.element(screen.getByText("Bring a recipe you love")).toBeVisible()
		const shelves = screen.getByRole("region", { name: "Collections" })
		await expect.element(shelves.getByText("Archived")).toBeVisible()
	})
})
