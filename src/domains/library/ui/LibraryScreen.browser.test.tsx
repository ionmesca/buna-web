// The Library on the fake backend: the rows and Everything, search past the first page, the sentence and the
// tags, the cookie, the Collections tab, a new collection with Undo, filing from a card's menu (the one recipe menu, a drawer at this
// width), archive with its question and Undo, and the empty doors.
import "@/design-system/styles/app.css"
import { type ReactNode, useState } from "react"
import { afterEach, describe, expect, test } from "vitest"
import { cdp, page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { type AuthPort, api, type Id } from "@/backend"
import { presumeFirst } from "@/backend/fake/fakeAuth"
import {
	createLibraryApp,
	type LibraryApp,
	type LibraryAppOptions,
} from "../../../../fixtures/household/library-app"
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

type Rendered = Awaited<ReturnType<typeof render>>

/** Everything, or what is left of it: a recipe can also stand in a row over it. */
const everything = (screen: Rendered) =>
	screen.getByRole("region", { name: /^Everything|^\d+ recipes?$/ })
/** How many it says there are. */
const counted = (screen: Rendered, heading: string) =>
	expect.element(screen.getByRole("heading", { name: heading, exact: true })).toBeVisible()
const toCollections = (screen: Rendered) => screen.getByRole("tab", { name: "Collections" }).click()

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
	await expect.element(body.getByRole("heading", { name: "1 recipe" })).toBeVisible()
	await header.getByRole("button", { name: "Clear search" }).click()
	await header.getByRole("button", { name: /^Filters/ }).click()
	await screen.getByRole("button", { name: "quick" }).click()
	await userEvent.keyboard("{Escape}")
	// What applies is said over the recipes. The last one taken off there hands the keyboard to the funnel.
	const chip = body.getByRole("button", { name: "Remove filter quick" })
	await chip.click()
	await expect.element(chip).not.toBeInTheDocument()
	await expect.element(header.getByRole("button", { name: "Filters" })).toHaveFocus()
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
	await counted(screen, "1 recipe")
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

	test("opened again, all of it is there before the backend answers", async () => {
		localStorage.clear()
		const first = await open()
		await expect.element(first.screen.getByRole("heading", { name: /^On the way/ })).toBeVisible()
		await expect
			.poll(() => Object.keys(localStorage).some((key) => key.includes("getVisibleJobs")))
			.toBe(true)
		await first.screen.unmount()
		const { screen } = await open({ latencyMs: 60_000 })
		await expect
			.element(everything(screen).getByRole("link", { name: /Tomato and bread soup/ }))
			.toBeVisible()
		await expect.element(screen.getByRole("heading", { name: /^On the way/ })).toBeVisible()
	})

	test("what is on its way, the rows, then Everything newest first; collections on their own tab", async () => {
		const { screen } = await open()
		await counted(screen, "Everything 13")
		const names = screen.getByRole("heading", { level: 2 }).elements()
		const [first, ...rows] = names.map((name) => name.textContent?.trim())
		expect(first).toMatch(/^On the way \d$/)
		expect(rows.at(-1)).toBe("Everything 13")
		await expect
			.element(
				screen
					.getByRole("region", { name: /^On the way/ })
					.getByRole("button", { name: /^Review\. Lentil curry/ }),
			)
			.toBeVisible()
		await expect.element(everything(screen).getByRole("link").first()).toBeVisible()
		await toCollections(screen)
		const shelves = screen.getByRole("list", { name: "Collections" })
		for (const name of ["Want to Try", "Weeknight favourites", "Cooked", "Archived"])
			await expect.element(shelves.getByText(name)).toBeVisible()
		await expect.element(screen.getByPlaceholder("Search recipes")).not.toBeInTheDocument()
		await screen.getByRole("tab", { name: "Yours" }).click()
		await counted(screen, "Everything 13")
	})

	test("search reaches recipes past the first page and leaves only what matches", async () => {
		const { screen } = await open({ extra: 60 })
		await counted(screen, "Everything 73")
		await userEvent.type(screen.getByPlaceholder("Search recipes"), "family recipe 3")
		await counted(screen, "11 recipes")
		expect(screen.getByRole("heading", { level: 2 }).elements()).toHaveLength(1)
		await expect.element(screen.getByText(/^We have/)).not.toBeInTheDocument()
		await userEvent.fill(screen.getByPlaceholder("Search recipes"), "zzz")
		await expect.element(screen.getByText("Nothing like that yet")).toBeVisible()
		await screen.getByRole("button", { name: "Clear", exact: true }).click()
		await counted(screen, "Everything 73")
		await expect.element(screen.getByText(/^We have/)).toBeVisible()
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
		app.fake.db.patch(miso, { thumbUrl: "/art/still-lifes/pancake-top.webp" })
		const screen = await render(
			<app.Providers>
				<Screen />
			</app.Providers>,
		)
		await counted(screen, "Everything 73")
		const misoCard = everything(screen).getByRole("link", { name: /Miso salmon/ })
		await expect
			.poll(() => misoCard.element().querySelector("img")?.getAttribute("src"))
			.toBe("/art/still-lifes/pancake-top.webp")
		const drawn = () => everything(screen).getByRole("link").elements().length
		expect(drawn()).toBeLessThan(73)
		// The oldest recipe is drawn once the grid's end is scrolled near.
		const oldest = everything(screen).getByRole("link", { name: /^Family recipe 1\b/ })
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
		const places = () => [...document.querySelectorAll("[data-cards] li:has(a[href*='/recipes/'])")]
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
			.element(everything(screen).getByRole("link", { name: new RegExp(`^${long}`) }))
			.toBeInTheDocument()
		const tallest = Math.max(...places().map((card) => card.clientHeight))
		expect(seen[0]?.last).toBeGreaterThanOrEqual(tallest)
	})

	test("a drawn card follows its recipe: a new title, and Want to Try filed from its menu", async () => {
		const { app, screen } = await open()
		await everything(screen).getByRole("button", { name: "Recipe actions, Greek salad" }).click()
		await menuRow(screen, "Add to Want to Try").click()
		await userEvent.keyboard("{Escape}")
		await everything(screen).getByRole("button", { name: "Recipe actions, Greek salad" }).click()
		await expect.element(menuRow(screen, "In Want to Try")).toBeVisible()
		await userEvent.keyboard("{Escape}")
		const salad = app.library?.recipes["Greek salad"] as string
		await app.fake.client.mutation(api.recipes.update, {
			id: salad as Id<"recipes">,
			title: "Village salad",
		})
		await expect
			.element(everything(screen).getByRole("link", { name: /Village salad/ }))
			.toBeVisible()
		await expect
			.element(everything(screen).getByRole("button", { name: "Recipe actions, Village salad" }))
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
			await screen.getByRole("button", { name: "breakfast" }).click()
			await counted(screen, "1 recipe")
			// Another question is another list: no card slides to its new place.
			expect(moved).toEqual([])
		} finally {
			Element.prototype.animate = animate
		}
		await userEvent.keyboard("{Escape}")
		await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument()
		await screen.getByRole("button", { name: "Clear", exact: true }).click()
		await counted(screen, "Everything 13")
	})

	test("a new collection appears among the others, and Undo takes it away", async () => {
		const { screen } = await open()
		await toCollections(screen)
		await screen.getByRole("button", { name: "New collection" }).click()
		await userEvent.type(screen.getByLabelText("Name"), "Soups")
		await screen.getByRole("button", { name: "Create" }).click()
		const shelves = screen.getByRole("list", { name: "Collections" })
		await expect.element(shelves.getByText("Soups")).toBeVisible()
		await expect.element(screen.getByRole("listitem", { name: "Created Soups" })).toBeVisible()
		await screen.getByRole("button", { name: "Undo" }).click()
		await expect.element(shelves.getByText("Soups")).not.toBeInTheDocument()
	})

	test("a card's menu files it into a collection and archives it, with Undo", async () => {
		const { screen } = await open()
		await everything(screen).getByRole("button", { name: "Recipe actions, Greek salad" }).click()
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
		await everything(screen).getByRole("button", { name: "Recipe actions, Greek salad" }).click()
		await menuRow(screen, "Archive").click()
		await screen
			.getByRole("alertdialog", { name: "Archive this recipe?" })
			.getByRole("button", { name: "Archive" })
			.click()
		await counted(screen, "Everything 12")
		// The message before this one leaves for a moment with an Undo of its own.
		await screen
			.getByRole("listitem", { name: "Archived" })
			.getByRole("button", { name: "Undo" })
			.click()
		await counted(screen, "Everything 13")
	})

	test("a right-click on a card opens the same menu there, for that recipe", async () => {
		const { screen } = await open()
		await everything(screen)
			.getByRole("link", { name: /Greek salad/ })
			.click({ button: "right" })
		await screen.getByRole("menuitem", { name: "Archive" }).click()
		await screen
			.getByRole("alertdialog", { name: "Archive this recipe?" })
			.getByRole("button", { name: "Archive" })
			.click()
		await counted(screen, "Everything 12")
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
		await screen.getByRole("button", { name: "Add", exact: true }).click()
		// Asked for by its words alone, it leads back to the Library, not to the other ways to add one.
		await expect.element(screen.getByRole("button", { name: /^Review\./ })).toBeVisible()
		await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument()
	})

	test("with every recipe archived, Archived is still among the collections to restore them", async () => {
		const { app, screen } = await open({ noImports: true })
		for (const id of Object.values(app.library?.recipes ?? {}))
			await app.runner.run("delete_recipe", { id }, { source: "test" })
		await expect.element(screen.getByText("Bring a recipe you love")).toBeVisible()
		await toCollections(screen)
		await expect.element(screen.getByText("Archived")).toBeVisible()
	})
})
