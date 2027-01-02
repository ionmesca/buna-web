// A household's first evenings in the whole app: an empty Plan asks what is for dinner, the dish goes to its day
// and the next evening is asked for, the shopping comes before the first cook, and what their agent suggests
// for the rest is kept with one press.
import "@/design-system/styles/app.css"
import "./shell.css"
import { createMemoryHistory } from "@tanstack/react-router"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { cleanup, render } from "vitest-browser-react"
import type { FakeBackend } from "@/backend/fake"
import { addDays, dayOf } from "@/lib/days"
import { DemoApp, without } from "../../fixtures/household/demo-world"
import { suggestDinners } from "../../fixtures/household/first-kitchen"

const at = (hour: number) => new Date(2026, 11, 28, hour, 30)

beforeEach(() => void vi.useFakeTimers({ toFake: ["Date"], now: at(17) }))

afterEach(async () => {
	await cleanup()
	vi.useRealTimers()
	await page.viewport(414, 896)
})

async function open(
	path: string,
	{
		scene = "tonight",
		width = 390,
		arrange,
	}: { scene?: "new" | "tonight"; width?: number; arrange?(fake: FakeBackend): void } = {},
) {
	await page.viewport(width, width < 700 ? 844 : 900)
	const history = createMemoryHistory({ initialEntries: [path] })
	let fake: FakeBackend | undefined
	await render(
		<DemoApp
			path={path}
			history={history}
			scene={scene}
			arrange={(made) => {
				fake = made
				arrange?.(made)
			}}
		/>,
	)
	return { at: () => history.location.pathname, fake: fake as FakeBackend }
}

const empty = without("mealSlots")
const button = (name: string | RegExp) => page.getByRole("button", { name })
const link = (name: string | RegExp) => page.getByRole("link", { name })
const dinners = (fake: FakeBackend) =>
	fake.db.all("mealSlots").filter((slot) => slot.mealType === "dinner")

test("an empty Plan asks one thing; the dish goes to tonight, and tomorrow is asked for next", async () => {
	const { fake } = await open("/plan", { arrange: empty })
	await expect.element(page.getByText("What's for dinner tonight?")).toBeVisible()
	// Nothing to look back on and nothing to filter: no tabs.
	expect(page.getByRole("tab").elements()).toHaveLength(0)
	const middle = () => document.querySelector("[data-testid=dinner-ask] p span")?.textContent
	const first = middle()
	await button("Have it tonight").click()
	await expect.element(button("Have it tomorrow")).toBeVisible()
	await expect.poll(() => dinners(fake).length).toBe(1)
	expect(dinners(fake)[0]?.date).toBe(dayOf(at(17).getTime()))
	// It is a small ask now, under the day, and not for the same dish again.
	expect(page.getByText("What's for dinner tonight?").elements()).toHaveLength(0)
	const recipe = fake.db.get(String(dinners(fake)[0]?.recipeId))
	expect(recipe?.title).toBe(first)
	expect(middle()).not.toBe(first)
})

test("with no dish to offer the last place stands alone, with no arrows beside it", async () => {
	const arrange = without("mealSlots", "recipes", "catalogEntries")
	await open("/plan", { arrange, width: 1280 })
	await expect.element(button("Add a recipe")).toBeVisible()
	expect(button("Another dinner").elements()).toHaveLength(0)
	expect(button("The dinner before").elements()).toHaveLength(0)
})

test("three evenings in a row are enough, and a second tap never plans the next one", async () => {
	const { fake } = await open("/plan", { arrange: empty })
	const planned = () => expect.poll(() => dinners(fake).length)
	const press = () => (button(/^Have it /).element() as HTMLElement).click()
	for (const [evening, count] of [
		[/^Have it tonight$/, 1] as const,
		[/^Have it tomorrow$/, 2] as const,
		[/^Have it on /, 3] as const,
	]) {
		await expect.element(button(evening)).toBeVisible()
		press()
		await planned().toBe(count)
		if (count === 3) break
		// The next evening's button is under the same finger.
		await new Promise((resolve) => setTimeout(resolve, 100))
		press()
		await new Promise((resolve) => setTimeout(resolve, 900))
		expect(dinners(fake)).toHaveLength(count)
	}
	await expect.poll(() => button(/^Have it /).elements().length).toBe(0)
	expect(new Set(dinners(fake).map((slot) => slot.date)).size).toBe(3)
	// There is no next one to ask: the keyboard is on a dinner in the list, where a row that goes passes it on to
	// (ListMotion), not at the top of the page.
	await expect
		.poll(() => document.activeElement?.closest("section")?.getAttribute("aria-labelledby"))
		.toMatch(/^plan-day-/)
})

test("the plan can have the dinner before the answer is here: a second tap in between plans nothing", async () => {
	const late = (made: FakeBackend) => {
		empty(made)
		const write = made.client.mutation
		made.client.mutation = (async (ref, args, options) => {
			const answer = await write(ref, args, options)
			await new Promise((resolve) => setTimeout(resolve, 1200))
			return answer
		}) as typeof write
	}
	const { fake } = await open("/plan", { arrange: late })
	await button("Have it tonight").click()
	await expect.poll(() => button("Have it tomorrow").elements().length).toBe(1)
	;(button("Have it tomorrow").element() as HTMLElement).click()
	await new Promise((resolve) => setTimeout(resolve, 2400))
	expect(dinners(fake)).toHaveLength(1)
})

const slotOn = (fake: FakeBackend, date: string) =>
	dinners(fake).filter((slot) => slot.date === date && slot.deletedAt === undefined)

/** Tomorrow had a dinner, and it was skipped. */
const skippedTomorrow = ({ db }: FakeBackend) => {
	const recipe = db.all("recipes").find((one) => one.title === "Shakshuka")
	const dish = { dishId: "skipped", recipeId: recipe?._id }
	db.insert("mealSlots", {
		householdId: db.all("households")[0]?._id,
		date: addDays(dayOf(Date.now()), 1),
		mealType: "dinner",
		status: "skipped",
		recipeId: recipe?._id,
		dishes: [dish],
		alternatives: [],
	})
}

test("a skipped evening is passed over; opened by itself, the new dinner takes its place", async () => {
	const { fake } = await open("/plan", { arrange: skippedTomorrow })
	const day = (n: number) => addDays(dayOf(at(17).getTime()), n)
	await expect.element(button(/^Have it on /)).toBeVisible()
	await page.getByRole("button", { name: /^Tomorrow: nothing planned$/ }).click()
	const sheet = page.getByTestId("evening-sheet")
	await sheet.getByRole("button", { name: "Have it tomorrow" }).click()
	await expect.poll(() => slotOn(fake, day(1)).map((slot) => slot.status)).toEqual(["accepted"])
	expect(slotOn(fake, day(1))[0]?.dishes).toHaveLength(1)
	expect(slotOn(fake, day(2))).toHaveLength(0)
	// The keyboard stays in the sheet, on what there is to do there.
	await expect.poll(() => sheet.element().contains(document.activeElement)).toBe(true)
})

test("what is swiped to in an evening's sheet is in the middle of the list's ask, too", async () => {
	await open("/plan")
	await expect.element(button("Have it tomorrow")).toBeVisible()
	await page
		.getByRole("button", { name: /: nothing planned$/ })
		.nth(1)
		.click()
	const sheet = page.getByTestId("evening-sheet")
	await expect.element(sheet.getByTestId("dinner-ask")).toBeVisible()
	const named = (ask: Element) => ask.querySelector("p span")?.textContent
	const ask = sheet.getByTestId("dinner-ask").element()
	const first = named(ask)
	;(ask.querySelector("[aria-label='Another dinner']") as HTMLElement).click()
	await expect.poll(() => named(ask)).not.toBe(first)
	const second = named(ask)
	await userEvent.keyboard("{Escape}")
	await expect.poll(() => sheet.elements().length).toBe(0)
	const list = page.getByTestId("dinner-ask").element()
	expect(named(list)).toBe(second)
	// The second of them stands in the middle of its wheel.
	const wheel = list.querySelector("[data-wheel]") as HTMLElement
	const box = (wheel.children[1] as HTMLElement).getBoundingClientRect()
	expect(box.x + box.width / 2).toBeCloseTo(wheel.getBoundingClientRect().width / 2, 0)
})

test.each([360, 1440])(
	"from dish to dish only the dish and its name change, at %i",
	async (width) => {
		const long = "Slow-cooked beef and tomato goulash with egg noodles and soured cream"
		await open("/plan", {
			width,
			arrange: (fake) => {
				empty(fake)
				for (const [i, { _id }] of fake.db.all("recipes").entries())
					fake.db.patch(_id, {
						title: i % 2 ? `${long} ${i}` : `Soup ${i}`,
						// Some are cut out, the others have a photo.
						...(i % 3 ? { cutoutUrl: undefined } : {}),
					})
			},
		})
		await expect.element(button("Have it tonight")).toBeVisible()
		const ask = page.getByTestId("dinner-ask").element()
		const wheel = ask.querySelector("[data-wheel]") as HTMLElement
		const places = () =>
			[...ask.querySelectorAll("h2, [data-wheel], button")].map((part) => {
				const { x, y, width, height } = part.getBoundingClientRect()
				return [x, y, width, height].map(Math.round).join(" ")
			})
		const turned = (at: number) => {
			const picture = wheel.children[at % wheel.children.length]?.firstElementChild as HTMLElement
			return Number.parseFloat(picture.style.rotate)
		}
		// A name is as long as its font makes it.
		await Promise.all([...document.fonts].map((font) => font.load()))
		const before = places()
		const lines = new Set<number>()
		for (const [i, dish] of [...wheel.children].entries()) {
			// Upright in the middle, and the next one still has to turn.
			await expect.poll(() => turned(i)).toBe(0)
			expect(turned(i + 1)).toBeGreaterThan(30)
			const photo = dish.querySelector(".overflow-hidden")
			if (photo)
				expect(Number.parseFloat(getComputedStyle(photo).borderRadius)).toBeGreaterThan(
					photo.clientWidth / 2,
				)
			lines.add((ask.querySelector("p span") as HTMLElement).offsetHeight)
			expect(places()).toEqual(before)
			;(ask.querySelector("[aria-label='Another dinner']") as HTMLElement).click()
		}
		// Names of one line and of two were among them.
		expect(lines.size).toBe(2)
	},
)

test("after nine in the evening it is tomorrow's dinner that is asked for", async () => {
	vi.setSystemTime(at(21))
	await open("/plan", { arrange: empty })
	await expect.element(page.getByText("What's for dinner tomorrow?")).toBeVisible()
	await expect.element(button("Have it tomorrow")).toBeVisible()
})

test("the keyboard goes along the dishes and stays on the ask when it moves to the next evening", async () => {
	const { fake } = await open("/plan", { width: 1440, arrange: empty })
	await expect.element(button("Have it tonight")).toBeVisible()
	const ask = button("Have it tonight").element() as HTMLElement
	ask.focus()
	await userEvent.keyboard("{Enter}")
	await expect.poll(() => dinners(fake).length).toBe(1)
	await expect.poll(() => document.activeElement?.matches("[data-ask]")).toBe(true)
	expect(document.activeElement).toBe(button("Have it tomorrow").element())
})

test("before the first cook the list comes first, and is shared in words until something is ticked", async () => {
	const app = await open("/plan", { scene: "new" })
	await button(/^Skip/).click()
	await button("Have it tonight").click()
	const list = link(/^Shopping list \d+$/)
	await expect.element(list).toBeVisible()
	await expect.element(link("Cook")).toBeVisible()
	await list.click()
	await expect.poll(app.at).toBe("/shopping")
	const share = button("Share the list")
	await expect.element(share).toBeVisible()
	const thing = () => document.querySelector<HTMLElement>("main li button[aria-pressed=false]")
	await expect.poll(thing).not.toBeNull()
	thing()?.click()
	await expect.poll(() => share.elements().length).toBe(0)
	await link("Plan").first().click()
	await expect.element(link("Cook")).toBeVisible()
	await expect.poll(() => list.elements().length).toBe(0)
})

test("their own agent is asked for the rest in its own words, with Buna's assistant there, too", async () => {
	await open("/plan")
	await button(/^Ask \S+ to plan the rest$/).click()
	const sheet = page.getByRole("dialog")
	await expect.element(sheet.getByText(/^Plan our dinners/)).toBeVisible()
	await expect.element(sheet.getByRole("button", { name: /^Copy/ })).toBeVisible()
})

test("Keep these keeps every suggestion with one press, and Undo gives them back", async () => {
	const { fake } = await open("/plan", {
		arrange: ({ db }) => suggestDinners({ db, now: Date.now }, dayOf(Date.now())),
	})
	const suggested = () => dinners(fake).filter((slot) => slot.status === "proposed").length
	const before = suggested()
	expect(before).toBeGreaterThan(1)
	await button("Keep these").click()
	await expect.poll(suggested).toBe(0)
	await expect.poll(() => button("Keep these").elements().length).toBe(0)
	const said = page.getByRole("listitem", { name: "Added to plan" })
	await said.getByRole("button", { name: "Undo" }).click()
	await expect.poll(suggested).toBe(before)
})
