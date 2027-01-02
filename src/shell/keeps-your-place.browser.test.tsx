// The page under a sheet, and what is typed in it, stay: opening and closing a sheet moves nothing
// behind it, a new page starts at its top, Back returns to where a page was left, and a phone turned
// on its side (the frame changes at 700 px) keeps the page and an open form as they were.
import "@/design-system/styles/app.css"
import { createMemoryHistory } from "@tanstack/react-router"
import { afterEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import type { Scene } from "@/backend/fake/demo"
import { tellActivity } from "@/backend/fake/handlers/library-activity"
import { talkAtLength } from "../../fixtures/household/chat"
import { DemoApp, type DemoOptions } from "../../fixtures/household/demo-world"

// A test may end as a page starts to slide, and turning the window would break that slide off.
afterEach(async () => {
	await slid()
	await page.viewport(414, 896)
})

async function openAt(
	path: string,
	[width, height]: [number, number],
	scene: Scene = "full",
	arrange?: DemoOptions["arrange"],
) {
	await page.viewport(width, height)
	const history = createMemoryHistory({ initialEntries: [path] })
	await render(<DemoApp {...{ path, history, scene, arrange }} />)
	return {
		back: () => history.back(),
		go: (to: string) => history.push(to),
		at: () => history.location.href,
		entries: () => history.length,
	}
}

/** What scrolls: the window on a phone, the main column on a desktop. */
const scroller = () =>
	document.querySelector<HTMLElement>("[data-shell=desktop] #main") ??
	(document.scrollingElement as HTMLElement)
const top = () => Math.round(scroller().scrollTop)
async function scrollTo(y: number) {
	// Once the page is tall enough, and has stopped moving under late content.
	await expect
		.poll(() => {
			scroller().scrollTo(0, y)
			return top()
		})
		.toBe(y)
	await new Promise((resolve) => setTimeout(resolve, 100))
	// Drawn there, as it is for a person before they can tap: the page's place is noted by the scroll
	// event, which comes with the next frame, and on a busy machine that is later than any wait.
	await new Promise((resolve) => requestAnimationFrame(resolve))
	return top()
}
/** The pages have finished sliding: a slide broken off, by the next one or by a new window size, is an
 *  error in the log. */
async function slid() {
	await new Promise((resolve) => setTimeout(resolve, 100))
	// Active from the moment it is asked for, so also before its first frame is drawn.
	const sliding = () => document.documentElement.matches(":active-view-transition")
	await expect.poll(sliding).toBe(false)
}
const PHONE = [390, 844] as [number, number]
const DESKTOP = [1280, 700] as [number, number]

for (const size of [PHONE, DESKTOP])
	test(`a sheet leaves the page where it was; a new page starts at the top (${size[0]} px)`, async () => {
		const { back, at } = await openAt("/plan", size)
		const open = page.getByRole("button", { name: /^(Meal options, |Add a meal on )/ })
		await expect.element(open.first()).toBeInTheDocument()
		const left = await scrollTo(300)
		const inView = open.elements().find((b) => b.getBoundingClientRect().top > 200)
		;(inView as HTMLElement).click()
		await expect.element(page.getByRole("dialog")).toBeVisible()
		expect(at()).toMatch(/meal=|sheet=add-meal/)
		expect(top()).toBe(left)
		// It is drawn before it takes the keys: on a busy machine an Escape can come between the two.
		await expect
			.poll(() => page.getByRole("dialog").element().contains(document.activeElement))
			.toBe(true)
		await userEvent.keyboard("{Escape}")
		// About place, not speed: a sheet leaves the page only once its spring rests.
		await expect.poll(() => page.getByRole("dialog").elements().length, { timeout: 5000 }).toBe(0)
		expect(top()).toBe(left)

		await page.getByRole("link", { name: "Library" }).first().click()
		await expect.element(page.getByRole("heading", { name: /^Everything/ })).toBeInTheDocument()
		expect(top()).toBe(0)
		await scrollTo(500)
		await page
			.getByRole("link", { name: /^Shopping/ })
			.first()
			.click()
		await expect.element(page.getByRole("tab", { name: "Pantry" })).toBeInTheDocument()
		expect(top()).toBe(0)

		back()
		await expect.element(page.getByRole("heading", { name: /^Everything/ })).toBeInTheDocument()
		await expect.poll(top).toBeGreaterThan(400)

		// The Plan too, though a sheet was opened and closed on it before it was left.
		back()
		await expect.element(open.first()).toBeInTheDocument()
		await expect.poll(top).toBe(left)
	})

/** A recipe on the page being looked at: a kept page that was left is still there, hidden. */
const RECIPE = '#main a[href*="/recipes/"]:not([inert] *)'
const inView = () => {
	// A phone's tabs float over the last of the window.
	const end = window.innerHeight - (document.querySelector("[data-shell=desktop]") ? 0 : 120)
	return [...document.querySelectorAll<HTMLElement>(RECIPE)].find((link) => {
		const { top, bottom } = link.getBoundingClientRect()
		return top > 150 && bottom < end
	}) as HTMLElement
}

/** Out of a recipe: a phone's ‹ from its page, a desktop's × beside the list. */
const wayBack = (size: [number, number]) =>
	size === PHONE
		? page.getByRole("link", { name: "Back to Library" })
		: page.getByRole("button", { name: "Close", exact: true })

for (const size of [PHONE, DESKTOP])
	test(`a recipe's own way back returns to the Library as it was left (${size[0]} px)`, async () => {
		const { at } = await openAt("/library?q=salad", size)
		const searched = at()
		await expect.element(page.getByRole("heading", { name: /^\d+ recipes$/ })).toBeInTheDocument()
		const link = () => document.querySelector<HTMLElement>(RECIPE)
		await expect.poll(link).toBeTruthy()
		link()?.click()
		await expect.poll(at).toMatch(size === PHONE ? /^\/recipes\// : /q=salad&read=/)
		await expect.element(page.getByRole("region", { name: "Ingredients" })).toBeInTheDocument()
		await slid()
		await wayBack(size).click()
		// The search is still there: it is the page that was left, not a new one.
		await expect.poll(at).toBe(searched)
	})

test("pressing ‹ twice in a hurry goes back once", async () => {
	const { at } = await openAt("/plan", PHONE)
	await page.getByRole("link", { name: "Library" }).first().click()
	await expect.element(page.getByRole("heading", { name: /^Everything/ })).toBeInTheDocument()
	await expect.poll(() => document.querySelector(RECIPE)).toBeTruthy()
	document.querySelector<HTMLElement>(RECIPE)?.click()
	const back = page.getByRole("link", { name: "Back to Library" })
	await expect.element(back).toBeInTheDocument()
	await slid()
	const link = back.element() as HTMLElement
	link.click()
	link.click()
	await expect.poll(at).toBe("/library")
	await new Promise((resolve) => setTimeout(resolve, 300))
	expect(at()).toBe("/library")
})

test("on a phone a recipe opened from Activity leads back there, and then to the room before", async () => {
	const { at } = await openAt("/shopping", PHONE)
	await page.getByRole("button", { name: "Account and settings" }).click()
	await page.getByRole("dialog").getByText("Activity", { exact: true }).click()
	await expect.poll(at).toBe("/library/activity")
	await slid()
	await page.getByRole("link", { name: "Shakshuka" }).first().click()
	await expect.poll(at).toMatch(/^\/recipes\//)
	await slid()
	await page.getByRole("link", { name: "Back to Activity" }).click()
	await expect.poll(at).toBe("/library/activity")
	await slid()
	await page.getByRole("link", { name: "Back to Shopping" }).click()
	await expect.poll(at).toBe("/shopping")
})

test("on a phone a recipe opened from a collection leads back to it", async () => {
	const { at } = await openAt("/library?tab=collections", PHONE)
	await page.getByRole("link", { name: /^Weeknight/ }).click()
	await expect.poll(at).toMatch(/^\/library\/collections\//)
	const collection = at()
	await slid()
	const recipes = () => [...document.querySelectorAll<HTMLElement>("main a[href^='/recipes/']")]
	await expect.poll(() => recipes().length).toBeGreaterThan(0)
	recipes()[0]?.click()
	await expect.poll(at).toMatch(/^\/recipes\//)
	await slid()
	await page.getByRole("link", { name: "Back to the collection" }).click()
	await expect.poll(at).toBe(collection)
})

/** Three pages of Activity, a line an hour apart from the next, so that each stays its own. */
const muchHappened: DemoOptions["arrange"] = ({ db }) => {
	const recipeId = db.all("recipes").find((row) => row.title === "Shakshuka")?._id
	for (let hours = 1; hours <= 100; hours++)
		tellActivity(
			{ db, now: Date.now },
			{ what: "edited", dishes: [{ recipeId }] },
			{ runId: `run_${hours}` },
			undefined,
			Date.now() - hours * 3_700_000,
		)
}

test("on a phone Activity stands where it was after a recipe, older pages and all", async () => {
	const { at, back } = await openAt("/library/activity", PHONE, "full", muchHappened)
	await page.getByRole("button", { name: "Load more" }).click()
	// Past the end of the first page.
	const left = await scrollTo(6000)
	const inView = () =>
		page
			.getByRole("link", { name: "Shakshuka" })
			.elements()
			.find((link) => link.getBoundingClientRect().top > 100) as HTMLElement
	for (const goBack of [
		() => page.getByRole("link", { name: "Back to Activity" }).click(),
		async () => back(),
	]) {
		await slid()
		inView().click()
		await expect.poll(at).toMatch(/^\/recipes\//)
		await expect.element(page.getByRole("link", { name: "Back to Activity" })).toBeInTheDocument()
		await slid()
		await goBack()
		await expect.poll(at).toBe("/library/activity")
		await expect.poll(top).toBe(left)
	}
})

test("a recipe opened from a meal's sheet leads back to the Plan with the sheet closed", async () => {
	const { at } = await openAt("/plan", PHONE)
	await page
		.getByRole("button", { name: /^Meal options, / })
		.first()
		.click()
	await expect.element(page.getByRole("dialog")).toBeVisible()
	await page.getByRole("dialog").getByText("View recipe").click()
	await expect.poll(at).toMatch(/^\/recipes\//)
	await expect.element(page.getByRole("link", { name: "Back to Plan" })).toBeInTheDocument()
	await slid()
	await page.getByRole("link", { name: "Back to Plan" }).click()
	await expect.poll(at).toBe("/plan")
	await expect.poll(() => page.getByRole("dialog").elements().length).toBe(0)
})

test("pressing the page you are on adds nothing to go back through", async () => {
	const { at, entries } = await openAt("/plan", PHONE)
	const tab = () => page.getByRole("link", { name: "Library" }).first()
	await tab().click()
	await expect.poll(at).toBe("/library")
	await expect.element(page.getByRole("heading", { name: /^Everything/ })).toBeInTheDocument()
	await slid()
	const before = entries()
	await tab().click()
	await tab().click()
	expect(entries()).toBe(before)
})

for (const size of [PHONE, DESKTOP])
	test(`a scrolled Library stands where it was, also once its imports arrive (${size[0]} px)`, async () => {
		const { at } = await openAt("/library", size)
		await expect
			.element(page.getByText("Something broke", { exact: false }).first())
			.toBeInTheDocument()
		const left = await scrollTo(700)
		await expect.poll(inView).toBeTruthy()
		inView().click()
		await expect.poll(at).toMatch(/^\/recipes\/|read=/)
		if (size === PHONE) await expect.poll(top).toBe(0)
		await expect.element(page.getByRole("region", { name: "Ingredients" })).toBeInTheDocument()
		await slid()
		await wayBack(size).click()
		await expect
			.element(page.getByText("Something broke", { exact: false }).first())
			.toBeInTheDocument()
		await expect.poll(top).toBe(left)
		await new Promise((resolve) => setTimeout(resolve, 200))
		expect(top()).toBe(left)
	})

test("a phone's slide moves from the list as it stands to the recipe's photo and title", async () => {
	const start = document.startViewTransition.bind(document)
	let done: Promise<unknown> = Promise.resolve()
	const seen: Array<{ before: string; pictured: string; after?: string }> = []
	document.startViewTransition = ((options: StartViewTransitionOptions) => {
		const main = document.querySelector("#main") as HTMLElement
		const slide = { before: main.innerText, pictured: getComputedStyle(main).viewTransitionName }
		seen.push(slide)
		const running = start(options)
		void running.updateCallbackDone.then(() => {
			Object.assign(slide, { after: document.querySelector("#main h1")?.textContent })
		})
		done = running.finished
		return running
	}) as typeof document.startViewTransition
	try {
		await openAt("/library", PHONE)
		await expect
			.element(page.getByText("Something broke", { exact: false }).first())
			.toBeInTheDocument()
		await scrollTo(700)
		const link = inView()
		link.click()
		await expect.poll(() => seen[0]?.after).toBeTruthy()
		expect(seen[0]?.before).toContain("Everything")
		expect(link.textContent).toContain(seen[0]?.after)
		// A page pictured by itself is laid out from its top, so a scrolled one slid away empty.
		expect(seen[0]?.pictured).toBe("none")
	} finally {
		// The next test turns the window, which would break off a slide still running.
		await done
		document.startViewTransition = start
	}
})

test("another list on the same page starts at its top", async () => {
	await openAt("/shopping", PHONE)
	await expect.element(page.getByRole("tab", { name: "Pantry" })).toBeInTheDocument()
	await scrollTo(300)
	await page.getByRole("tab", { name: "Pantry" }).click()
	await expect.poll(top).toBe(0)
})

test("turning the phone keeps an import's edits, and closing still asks about them", async () => {
	await openAt("/library?sheet=import", PHONE, "imports")
	await page.getByRole("button", { name: /^Look, Smoky aubergine/ }).click()
	const title = page.getByLabelText("Title")
	await userEvent.fill(title, "My own name for it")
	await page.viewport(844, 390)
	await expect.poll(() => document.querySelector("[data-shell=desktop]")).not.toBeNull()
	await expect.element(title).toHaveValue("My own name for it")
	await page.viewport(...PHONE)
	await expect.poll(() => document.querySelector("[data-shell=mobile]")).not.toBeNull()
	await expect.element(title).toHaveValue("My own name for it")
	await userEvent.keyboard("{Escape}")
	await expect.element(page.getByText("Discard changes?")).toBeVisible()
})

test("a note half written in a meal's sheet survives a turn of the phone, there and back", async () => {
	await openAt("/plan", PHONE)
	await page.getByRole("button", { name: "Meal options, Lentil and squash soup" }).click()
	await page.getByRole("button", { name: "Mark as cooked" }).click()
	const note = page.getByRole("textbox", { name: "Add a note for next time" })
	await userEvent.fill(note, "Less salt")
	for (const [width, height, shell] of [
		[844, 390, "desktop"],
		[390, 844, "mobile"],
	] as const) {
		await page.viewport(width, height)
		await expect.poll(() => document.querySelector(`[data-shell=${shell}]`)).not.toBeNull()
		await expect.element(note).toHaveValue("Less salt")
		await expect.element(note).toHaveFocus()
	}
})

test("a recipe half told survives a turn of the phone, and leaving asks before it goes", async () => {
	const { go, at } = await openAt("/library?sheet=import", PHONE)
	await page.getByRole("button", { name: "Write it" }).click()
	const told = page.getByLabelText("Recipe", { exact: true })
	await userEvent.fill(told, "Grandma's soup")
	await page.viewport(844, 390)
	await expect.poll(() => document.querySelector("[data-shell=desktop]")).not.toBeNull()
	await expect.element(told).toHaveValue("Grandma's soup")
	go("/shopping")
	await expect.element(page.getByText("Discard changes?")).toBeVisible()
	expect(at()).toContain("sheet=import")
	await page.getByRole("button", { name: "Discard changes" }).click()
	await expect.poll(() => told.elements().length).toBe(0)
	await expect.poll(at).toBe("/shopping")
})

test("turning the phone keeps the chat on screen", async () => {
	await openAt("/chat", PHONE, "full", ({ db }) => talkAtLength(db))
	await expect.element(page.getByRole("list", { name: "Conversation" })).toBeVisible()
	await expect
		.poll(() => {
			window.scrollTo(0, document.documentElement.scrollHeight)
			return window.scrollY
		})
		.toBeGreaterThan(500)
	await page.viewport(844, 390)
	await expect.poll(() => document.querySelector("[data-shell=desktop]")).not.toBeNull()
	await expect.poll(() => window.scrollY).toBe(0)
	expect(document.documentElement.scrollHeight).toBe(window.innerHeight)
})
