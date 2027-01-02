// Cook in a real browser on the fake household and a fake clock: Next and the keys move the step
// and report it 1-based, T starts the step's timer, a timer that runs out is announced and waits
// to be cleared, Esc puts the cook down at once, its timers going on, the last step of a Library
// cook goes to Done without writing, a planned dish whose cook fails stays put, and a dinner's first dish
// is cooked and hands off, Not yet putting the dinner down.
import "@/design-system/styles/app.css"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { cdp, page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { type FakeHandler, fakeDomainError, fakeHandlers } from "@/backend/fake"
import { cooksInHand } from "@/lib/cook-in-hand"
import { type CookTestApp, cookTestApp } from "../../../../fixtures/household/cook-app"
import { CookScreen, type CookScreenProps } from "./CookScreen"

beforeEach(async () => {
	for (const cook of cooksInHand.get()) cooksInHand.drop(cook.key)
	localStorage.clear()
	sessionStorage.clear()
	await page.viewport(390, 844)
})

type Picked = Omit<CookScreenProps, "onClose" | "onDone" | "onNextDish" | "onStepChange">

async function mount(pick: (app: CookTestApp) => Picked) {
	const app = cookTestApp()
	const props = {
		onClose: vi.fn<CookScreenProps["onClose"]>(),
		onDone: vi.fn<CookScreenProps["onDone"]>(),
		onNextDish: vi.fn<CookScreenProps["onNextDish"]>(),
		onStepChange: vi.fn<(step: number) => void>(),
	}
	const { unmount } = await render(
		<app.Providers>
			<CookScreen {...pick(app)} {...props} />
		</app.Providers>,
	)
	await expect.element(page.getByRole("listitem", { name: /Current step/ })).toBeVisible()
	return { app, props, unmount }
}

const counter = () => page.getByText(/^Step \d of \d$/).first()
const writes = (app: CookTestApp) => app.fake.db.all("cookLogs").length

describe("moving through the steps", () => {
	test("a slug opens the planned recipe and finishes its dish", async () => {
		const { app } = await mount((app) => {
			app.fake.db.patch(app.cook.recipes.pancakes, { slug: "banana-pancakes" })
			return {
				recipeId: "banana-pancakes",
				step: 5,
				meal: { slotId: app.cook.slots.tonight, dishId: app.cook.dishes.pancakes },
			}
		})
		await expect.element(counter()).toHaveTextContent("Step 5 of 5")
		await userEvent.click(page.getByRole("button", { name: "I cooked it" }))
		await expect.poll(() => app.fake.db.get(app.cook.recipes.pancakes)?.timesMade).toBe(12)
	})

	test("a planned dish is cooked although Cook's own look at the plan failed", async () => {
		const plan = "mealSlots:listUpcomingCalendar"
		const { app } = await mount((app) => {
			app.fake.failQuery(plan, new Error("[Request ID: x] Server Error"))
			return {
				recipeId: app.cook.recipes.pancakes,
				step: 5,
				meal: { slotId: app.cook.slots.tonight, dishId: app.cook.dishes.pancakes },
			}
		})
		app.fake.failQuery(plan, undefined)
		await userEvent.click(page.getByRole("button", { name: "I cooked it" }))
		await expect.poll(() => app.fake.db.get(app.cook.recipes.pancakes)?.timesMade).toBe(12)
	})

	test("Next and the keys move one step and report it, 1-based, for the address", async () => {
		const { props } = await mount((app) => ({ recipeId: app.cook.recipes.pancakes }))
		await expect.element(counter()).toHaveTextContent("Step 1 of 5")
		await userEvent.click(page.getByRole("button", { name: "Next step" }))
		await expect.element(counter()).toHaveTextContent("Step 2 of 5")
		await userEvent.keyboard("j")
		await userEvent.keyboard("{ArrowRight}")
		await expect.element(counter()).toHaveTextContent("Step 4 of 5")
		await userEvent.keyboard("k")
		await expect.element(counter()).toHaveTextContent("Step 3 of 5")
		expect(props.onStepChange.mock.calls.map(([step]) => step)).toEqual([1, 2, 3, 4, 3])
	})

	test("a planned dish that clashes with an allergy says so over its first step until it is fine", async () => {
		const clash = { person: "Mia", allergy: "milk", ingredient: "300 ml Buttermilk" }
		await mount((app) => {
			const { slots, dishes, recipes } = app.cook
			const dish = { dishId: dishes.pancakes, recipeId: recipes.pancakes, status: "accepted" }
			app.fake.db.patch(slots.tonight, { dishes: [{ ...dish, allergyClashes: [clash] }] })
			return { recipeId: recipes.pancakes, meal: { slotId: slots.tonight, dishId: dish.dishId } }
		})
		const first = page.getByRole("listitem", { name: "Current step 1" })
		await expect.element(first.getByText("Mia: milk")).toBeVisible()
		await first.getByRole("button", { name: "It's fine" }).click()
		await expect.poll(() => page.getByText("Mia: milk").elements().length).toBe(0)
		await expect.element(counter()).toHaveTextContent("Step 1 of 5")
	})

	test("a second tap on Next does not finish the cook; a press of its own does", async () => {
		const { props } = await mount((app) => ({ recipeId: app.cook.recipes.pancakes, step: 4 }))
		await userEvent.dblClick(page.getByRole("button", { name: "Next step" }))
		const finish = page.getByRole("button", { name: "I cooked it" })
		await expect.element(finish).toBeVisible()
		expect(props.onDone).not.toHaveBeenCalled()
		await new Promise((resolve) => setTimeout(resolve, 600))
		await userEvent.click(finish)
		expect(props.onDone).toHaveBeenCalledTimes(1)
	})

	test("the keys go on working after a press on a step or a timer", async () => {
		await page.viewport(1440, 900)
		const { app } = await mount((app) => ({ recipeId: app.cook.recipes.pancakes }))
		;(page.getByRole("button", { name: /^Step 2\. / }).element() as HTMLElement).focus()
		await userEvent.click(page.getByRole("button", { name: /^Step 2\. / }))
		await userEvent.keyboard("{ArrowRight}")
		await expect.element(counter()).toHaveTextContent("Step 3 of 5")
		await userEvent.keyboard("k")
		await userEvent.click(page.getByRole("button", { name: /Start Rest the batter timer/ }))
		await userEvent.keyboard("{ArrowRight}")
		await expect.element(counter()).toHaveTextContent("Step 3 of 5")
		app.clock.advance(301_000)
		await userEvent.click(page.getByRole("button", { name: /Clear it/ }))
		await userEvent.keyboard("{ArrowRight}")
		await expect.element(counter()).toHaveTextContent("Step 4 of 5")
	})

	test("the ingredients beside the steps can be reached and scrolled by key; ← and → still step", async () => {
		await page.viewport(1440, 420)
		await mount((app) => ({ recipeId: app.cook.recipes.pancakes }))
		const rail = page.getByRole("complementary", { name: "Ingredients" })
		;(rail.element() as HTMLElement).focus()
		await userEvent.keyboard("{ArrowDown}")
		await expect.poll(() => rail.element().scrollTop).toBeGreaterThan(0)
		await expect.element(counter()).toHaveTextContent("Step 1 of 5")
		await userEvent.keyboard("{ArrowRight}")
		await expect.element(counter()).toHaveTextContent("Step 2 of 5")
	})

	test("a step taken out or added while cooking leaves the cook where they stand", async () => {
		const { app } = await mount((app) => ({ recipeId: app.cook.recipes.pancakes, step: 4 }))
		const id = app.cook.recipes.pancakes
		const steps = app.fake.db.get(id)?.steps as { text: string }[]
		const current = page.getByRole("listitem", { name: /Current step/ })
		await expect.element(current.getByText(/^Melt a little butter/)).toBeVisible()
		app.fake.db.patch(id, { steps: steps.filter((_, i) => i !== 1) })
		app.fake.refresh()
		await expect.element(counter()).toHaveTextContent("Step 3 of 4")
		await expect.element(current.getByText(/^Melt a little butter/)).toBeVisible()
		app.fake.db.patch(id, { steps: [...steps, { text: "Eat them warm." }] })
		app.fake.refresh()
		await expect.element(counter()).toHaveTextContent("Step 4 of 6")
		await userEvent.keyboard("{ArrowRight}{ArrowRight}")
		await expect.element(counter()).toHaveTextContent("Step 6 of 6")
		await expect.element(page.getByRole("button", { name: "I cooked it" })).toBeVisible()
	})

	test("so does a step they scrolled to", async () => {
		const { app } = await mount((app) => ({ recipeId: app.cook.recipes.pancakes }))
		const id = app.cook.recipes.pancakes
		const steps = app.fake.db.get(id)?.steps as { text: string }[]
		const current = page.getByRole("listitem", { name: /Current step/ })
		const wheel = document.querySelector("section[data-steps]") as HTMLElement
		const butter = page.getByText(/^Melt a little butter/).element()
		const line = current.element().getBoundingClientRect().top
		wheel.scrollTop += (butter.closest("li")?.getBoundingClientRect().top ?? 0) - line
		await expect.element(counter()).toHaveTextContent("Step 4 of 5")
		app.fake.db.patch(id, { steps: steps.filter((_, i) => i !== 1) })
		app.fake.refresh()
		await expect.element(page.getByText(/^Step \d of 4$/).first()).toBeVisible()
		// The wheel measures itself anew after that, and must not take the cook back to the old number.
		await new Promise((resolve) => setTimeout(resolve, 300))
		await expect.element(counter()).toHaveTextContent("Step 3 of 4")
		await expect.element(current.getByText(/^Melt a little butter/)).toBeVisible()
	})

	test("opens on the step the address names, and a reload comes back to it", async () => {
		await mount((app) => ({ recipeId: app.cook.recipes.pancakes, step: 4 }))
		await expect.element(counter()).toHaveTextContent("Step 4 of 5")
		const current = page.getByRole("listitem", { name: "Current step 4" })
		await expect.element(current.getByText(/^Melt a little butter/)).toBeVisible()
	})
})

describe("timers", () => {
	test("T starts the step's timer; it counts on the clock and, run out, waits to be cleared", async () => {
		const { app } = await mount((app) => ({ recipeId: app.cook.recipes.pancakes, step: 2 }))
		await expect
			.element(page.getByRole("button", { name: "Start Rest the batter timer, 5 min" }))
			.toHaveTextContent("5 minStart")
		await userEvent.keyboard("t")
		const running = page.getByRole("button", { name: /Rest the batter timer, step 2, 5:00 left/ })
		await expect.element(running).toHaveTextContent("Rest the batter5:00")
		app.clock.advance(61_500) // the digits change a millisecond after each whole second
		await expect
			.element(page.getByRole("button", { name: /Rest the batter timer, step 2, 3:59 left/ }))
			.toBeVisible()
		app.clock.advance(239_000)
		const done = page.getByRole("button", { name: "Rest the batter timer, step 2 done. Clear it" })
		await expect.element(done).toBeVisible()
		await expect.element(done).toHaveTextContent("Rest the batterDone")
		await expect.element(page.getByText("Timer done")).toBeInTheDocument()
		await userEvent.click(done)
		await expect.element(done).not.toBeInTheDocument()
	})

	test("phone: timers stand one under another over the way on, the screen's width, waiting or running", async () => {
		await mount((app) => ({ recipeId: app.cook.recipes.pancakes, step: 4 }))
		const box = (name: string | RegExp) =>
			page.getByRole("button", { name }).element().getBoundingClientRect()
		const stacked = async (first: RegExp, last: RegExp) => {
			await expect.poll(() => box(first).bottom).toBeLessThan(box(last).top)
			await expect.poll(() => box(last).bottom).toBeLessThan(box("Next step").top)
			await expect.poll(() => Math.abs(box(first).left - box(last).left)).toBeLessThan(1)
			const dock = page.getByRole("list", { name: "Timers" }).element()
			expect(dock.getBoundingClientRect().width).toBe(390 - 2 * 16)
			// The steps end above the first one, not behind it.
			const clear = () =>
				document.documentElement.style.getPropertyValue("--cook-stack-clear").replace("px", "")
			await expect.poll(() => Number(clear())).toBeGreaterThanOrEqual(844 - box(first).top - 1)
		}
		// Waiting together, the two say which is which.
		await expect
			.element(page.getByRole("button", { name: /Start First side timer/ }))
			.toHaveTextContent("First side2 minStart")
		await stacked(/Start First side timer/, /Start Second side timer/)
		await userEvent.click(page.getByRole("button", { name: /Start First side timer/ }))
		await userEvent.click(page.getByRole("button", { name: /Start Second side timer/ }))
		await stacked(/^First side timer, step 4/, /^Second side timer, step 4/)
		const root = document.documentElement
		await expect.poll(() => root.scrollWidth - root.clientWidth).toBeLessThanOrEqual(0)
	})

	test("phone: three timers stand two by two, and no button covers a length", async () => {
		await page.viewport(360, 740)
		await mount((app) => {
			const { pancakes } = app.cook.recipes
			const steps = app.fake.db.get(pancakes)?.steps as Array<Record<string, unknown>>
			const timers = [
				{ id: "a", label: "Potatoes", durationMinutes: 45 },
				{ id: "b", label: "Chicken", durationMinutes: 15, durationMinMinutes: 12 },
				{ id: "c", label: "Green beans", durationMinutes: 90 },
			]
			app.fake.db.patch(pancakes, { steps: [{ ...steps[0], timers }, ...steps.slice(1)] })
			return { recipeId: pancakes }
		})
		const clear = () => {
			for (const chip of page.getByRole("button", { name: /^Start / }).elements()) {
				const start = chip.lastElementChild as Element
				const words = document.createRange()
				words.selectNodeContents(start.previousElementSibling as Element)
				expect(words.getBoundingClientRect().right).toBeLessThanOrEqual(
					start.getBoundingClientRect().left,
				)
			}
		}
		await expect.poll(() => page.getByRole("button", { name: /^Start / }).elements().length).toBe(3)
		clear()
		await userEvent.click(page.getByRole("button", { name: /^Start Potatoes/ }))
		await expect.poll(() => page.getByRole("button", { name: /^Start / }).elements().length).toBe(2)
		clear()
	})

	test.each([30, 90, 120, 200])(
		"a second tap on Start after %i ms does nothing more; a later press does",
		async (gap) => {
			await mount((app) => ({ recipeId: app.cook.recipes.pancakes, step: 4 }))
			const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
			// The chips come in from where the test before left them, and its last press has to be over.
			await wait(700)
			const start = page.getByRole("button", { name: /^Start Second side/ })
			const { right, top, height } = start.element().getBoundingClientRect()
			const at = { clientX: right - 32, clientY: top + height / 2 }
			const tap = () =>
				document
					.elementFromPoint(at.clientX, at.clientY)
					?.dispatchEvent(new MouseEvent("click", { ...at, detail: 1, bubbles: true }))
			tap()
			await wait(gap)
			tap()
			await wait(600)
			await expect.element(page.getByRole("button", { name: /^Pause Second side/ })).toBeVisible()
			const other = page.getByRole("button", { name: /^Start First side/ })
			await expect.element(other).toBeVisible()
			await expect.element(counter()).toHaveTextContent("Step 4 of 5")
			// The other one has moved under the finger, and a press of its own starts it.
			tap()
			await expect.element(page.getByRole("button", { name: /^Pause First side/ })).toBeVisible()
		},
	)

	test("with reduced motion, two timers started back to back rest in their places at once", async () => {
		await page.viewport(1440, 900)
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		})
		try {
			await mount((app) => ({ recipeId: app.cook.recipes.pancakes, step: 4 }))
			await userEvent.click(page.getByRole("button", { name: /Start First side timer/ }))
			await userEvent.click(page.getByRole("button", { name: /Start Second side timer/ }))
			// A Start chip that leaves fades out of the row's flow, so the running chips take their
			// places at once, side by side from the start, and nothing moves.
			const dock = page.getByRole("list", { name: "Timers" }).element()
			const placed = [...dock.children].filter((li) => getComputedStyle(li).position !== "absolute")
			expect(placed.map((li) => li.textContent)).toEqual(["First side2:00", "Second side2:00"])
			const [first, second] = placed.map((li) => li.getBoundingClientRect())
			expect(Math.round((second?.left ?? 0) - (first?.right ?? 0))).toBe(8)
			for (const li of dock.children) expect(getComputedStyle(li).transform).toBe("none")
		} finally {
			await cdp().send("Emulation.setEmulatedMedia", { features: [] })
		}
	})

	test("a needs-review import offers only the timers its step states", async () => {
		await mount((app) => ({ recipeId: app.cook.recipes.salmon }))
		await expect.element(page.getByRole("button", { name: /Start Salmon timer/ })).toBeVisible()
		await expect
			.element(page.getByRole("button", { name: /Start Rest timer/ }))
			.not.toBeInTheDocument()
	})
})

describe("ingredient chips", () => {
	test("a step with five ingredients shows each one's photo, as native does", async () => {
		const dot =
			"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
		await mount((app) => {
			const pancakes = app.fake.db.get(app.cook.recipes.pancakes) as unknown as {
				ingredients: Record<string, unknown>[]
				steps: Record<string, unknown>[]
			}
			app.fake.db.patch(app.cook.recipes.pancakes, {
				ingredients: pancakes.ingredients.map((ing) => ({ ...ing, imageUrl: dot })),
				steps: [
					{ ...pancakes.steps[0], ingredientIndices: [0, 1, 2, 3, 4] },
					...pancakes.steps.slice(1),
				],
			})
			return { recipeId: app.cook.recipes.pancakes }
		})
		const chips = page.getByRole("list", { name: "Ingredients for this step" }).first()
		await expect.element(chips.getByText("Milk")).toBeVisible()
		await expect.poll(() => chips.element().querySelectorAll("img").length).toBe(5)
	})
})

describe("leaving", () => {
	test("Esc puts the cook down at once, by the keyboard, and what counts goes on counting", async () => {
		const { app, props, unmount } = await mount((app) => ({
			recipeId: app.cook.recipes.pancakes,
			step: 2,
		}))
		await userEvent.keyboard("t")
		await userEvent.keyboard("{Escape}")
		expect(props.onClose.mock.calls).toEqual([["keyboard"]])
		expect(page.getByRole("alertdialog").query()).toBeNull()
		// While it is on screen nothing leads back to it; put down, it waits in hand with its timer.
		expect(cooksInHand.get()).toEqual([])
		await unmount()
		expect(cooksInHand.get()).toMatchObject([
			{ title: "Banana pancakes", href: `/recipes/${app.cook.recipes.pancakes}/cook` },
		])
		await mount((app) => ({ recipeId: app.cook.recipes.pancakes }))
		await expect.element(counter()).toHaveTextContent("Step 2 of 5")
		await expect
			.element(page.getByRole("button", { name: /^Rest the batter timer, step 2, / }))
			.toBeVisible()
	})

	test("a cook that was only looked at leaves nothing in hand; a finished one neither", async () => {
		const looked = await mount((app) => ({ recipeId: app.cook.recipes.pancakes }))
		await looked.unmount()
		expect(cooksInHand.get()).toEqual([])
		const cooked = await mount((app) => ({ recipeId: app.cook.recipes.pancakes, step: 5 }))
		await userEvent.click(page.getByRole("button", { name: "I cooked it" }))
		expect(cooked.props.onDone).toHaveBeenCalledTimes(1)
		await cooked.unmount()
		expect(cooksInHand.get()).toEqual([])
	})

	test("the last step of a Library cook goes to Done and writes nothing yet", async () => {
		const { app, props } = await mount((app) => ({ recipeId: app.cook.recipes.ragu }))
		const before = writes(app)
		await userEvent.click(page.getByRole("button", { name: "I cooked it" }))
		expect(props.onDone).toHaveBeenCalledTimes(1)
		expect(writes(app)).toBe(before)
	})

	test("a planned dish whose cook is not written stays on its last step, and says why", async () => {
		const { app, props } = await mount((app) => ({
			recipeId: app.cook.recipes.pancakes,
			step: 5,
			meal: { slotId: app.cook.slots.tonight, dishId: app.cook.dishes.pancakes },
		}))
		app.fake.failNext("mealSlots:setSlotStatus", fakeDomainError("server_busy", "Try again."))
		await userEvent.click(page.getByRole("button", { name: "I cooked it" }))
		await vi.waitFor(() => expect(app.acks.some((ack) => ack.kind === "failure")).toBe(true))
		expect(props.onDone).not.toHaveBeenCalled()
		await expect.element(page.getByRole("button", { name: "I cooked it" })).toBeVisible()
	})
})

test("a dish that left the plan meanwhile is cooked all the same, for its recipe", async () => {
	const { app, props } = await mount((app) => ({
		recipeId: app.cook.recipes.pancakes,
		step: 5,
		meal: { slotId: app.cook.slots.tonight, dishId: app.cook.dishes.pancakes },
	}))
	app.fake.db.patch(app.cook.slots.tonight, { dishes: [], recipeId: undefined })
	await userEvent.click(page.getByRole("button", { name: "I cooked it" }))
	await vi.waitFor(() => expect(props.onDone).toHaveBeenCalledWith(false))
	expect(cooksInHand.get()).toEqual([])
})

test("how long a cook waits counts from when it was put down", async () => {
	const { app, unmount } = await mount((app) => ({ recipeId: app.cook.recipes.ragu, step: 2 }))
	app.clock.advance(3 * 3_600_000)
	const [key] = cooksInHand.get().map((cook) => cook.key)
	await unmount()
	const saved = Object.values({ ...localStorage }).filter((kept) => kept.includes("savedAt"))
	expect(key).toBeUndefined()
	expect(JSON.parse(saved[0] ?? "{}").savedAt).toBe(app.clock.now())
})

describe("a dinner of two dishes", () => {
	const riceLastStep = (app: CookTestApp) => ({
		recipeId: app.cook.recipes.rice,
		step: 3,
		meal: { slotId: app.cook.slots.curryNight, dishId: app.cook.dishes.rice },
	})

	test("finishing the first dish cooks it and hands off, timers in reach", async () => {
		const { app, props } = await mount((app) => {
			const rice = app.fake.db.get(app.cook.recipes.rice)
			const steps = rice?.steps as Array<Record<string, unknown>>
			app.fake.db.patch(app.cook.recipes.rice, {
				steps: steps.map((step, i) =>
					i === steps.length - 1 ? { ...step, timerMinutes: 10 } : step,
				),
			})
			return riceLastStep(app)
		})
		const offer = page.getByRole("button", { name: /^Start .* timer/ })
		await expect.element(offer).toBeVisible()
		await userEvent.click(page.getByRole("button", { name: "Steamed rice done" }))
		await expect.element(page.getByRole("heading", { name: "Steamed rice, done" })).toBeVisible()
		await expect.element(page.getByText("Next: Chicken katsu curry.")).toBeVisible()
		const dishes = app.fake.db.get(app.cook.slots.curryNight)?.dishes as Array<{
			status: string
		}>
		expect(dishes.map((d) => d.status)).toEqual(["cooked", "accepted"])
		await expect.element(page.getByRole("button", { name: "Next step" })).not.toBeInTheDocument()
		// One green button: the step is done, so its own timer is not offered over it.
		await expect.element(offer).not.toBeInTheDocument()
		await userEvent.click(page.getByRole("button", { name: "Start Chicken katsu curry" }))
		expect(props.onDone).not.toHaveBeenCalled()
		expect(props.onNextDish).toHaveBeenCalledWith(
			expect.objectContaining({ dishId: app.cook.dishes.curry, recipeId: app.cook.recipes.curry }),
		)
	})

	test("the first dish's timer keeps its own name, and no step, beside the second dish", async () => {
		const meal = (dish: "rice" | "curry") => (app: CookTestApp) => ({
			recipeId: app.cook.recipes[dish],
			step: 2,
			meal: { slotId: app.cook.slots.curryNight, dishId: app.cook.dishes[dish] },
		})
		const { unmount } = await mount(meal("rice"))
		await userEvent.keyboard("t")
		const own = page.getByRole("button", { name: /^Simmer timer, step 2, 12:00 left/ })
		await expect.element(own).toHaveTextContent("Simmer12:00")
		await unmount()
		await mount(meal("curry"))
		const chip = page.getByRole("button", { name: /^Simmer timer, 1\d:\d\d left/ })
		await expect.element(chip.getByText("Simmer", { exact: true })).toBeVisible()
		await userEvent.click(chip)
		const menu = page.getByRole("dialog", { name: "Simmer" })
		await expect.element(menu.getByText(/^1\d:\d\d left/)).toBeVisible()
	})

	test("Not yet, or Esc, puts the dinner down; coming back it still waits for the next dish", async () => {
		const first = await mount(riceLastStep)
		await userEvent.click(page.getByRole("button", { name: "Steamed rice done" }))
		await userEvent.click(page.getByRole("button", { name: "Not yet" }))
		expect(first.props.onClose).toHaveBeenLastCalledWith("pointer")
		await userEvent.keyboard("{Escape}")
		expect(first.props.onClose).toHaveBeenLastCalledWith("keyboard")
		expect(first.props.onDone).not.toHaveBeenCalled()
		await first.unmount()
		expect(cooksInHand.get()).toMatchObject([
			{ title: "Chicken katsu curry", dishId: first.app.cook.dishes.curry },
		])
		const pick = riceLastStep(first.app)
		await render(
			<first.app.Providers>
				<CookScreen {...pick} step={undefined} {...first.props} />
			</first.app.Providers>,
		)
		await expect.element(page.getByRole("heading", { name: "Steamed rice, done" })).toBeVisible()
	})

	test("the next dish, only opened and put down again, still leads back", async () => {
		const { app, unmount } = await mount(riceLastStep)
		await userEvent.click(page.getByRole("button", { name: "Steamed rice done" }))
		await expect.element(page.getByRole("button", { name: "Not yet" })).toBeVisible()
		await unmount()
		const { recipes, slots, dishes } = app.cook
		const curry = await render(
			<app.Providers>
				<CookScreen
					recipeId={recipes.curry}
					meal={{ slotId: slots.curryNight, dishId: dishes.curry }}
					onClose={vi.fn()}
					onDone={vi.fn()}
					onNextDish={vi.fn()}
					onStepChange={vi.fn()}
				/>
			</app.Providers>,
		)
		await expect.element(counter()).toHaveTextContent("Step 1 of 3")
		await curry.unmount()
		expect(cooksInHand.get()).toMatchObject([{ dishId: dishes.curry }])
	})

	test("between dishes Space presses the focused button, as Enter does", async () => {
		const { props } = await mount(riceLastStep)
		await userEvent.click(page.getByRole("button", { name: "Steamed rice done" }))
		const start = page.getByRole("button", { name: "Start Chicken katsu curry" })
		await expect.element(start).toHaveFocus()
		await userEvent.keyboard(" ")
		expect(props.onNextDish).toHaveBeenCalledTimes(1)
	})
})

// Every layer Cook opens, opened the way a person does it (a trigger that drops its props or ref
// opens nothing, silently).
describe("layers open from their controls", () => {
	test("phone: the step it is at opens Steps and Ingredients; a running timer opens its options", async () => {
		await mount((app) => ({ recipeId: app.cook.recipes.pancakes, step: 2 }))
		await userEvent.click(page.getByRole("button", { name: "Step 2 of 5, steps and ingredients" }))
		// Its title says which recipe; its name says what the sheet is, too.
		const sheet = page.getByRole("dialog", { name: /^Steps and ingredients, / })
		await expect.element(sheet).toBeVisible()
		await userEvent.click(sheet.getByRole("tab", { name: "Ingredients" }))
		await expect.element(sheet.getByText("Ripe bananas")).toBeVisible()
		await userEvent.keyboard("{Escape}")
		await expect.element(sheet).not.toBeInTheDocument()

		await userEvent.keyboard("t")
		await userEvent.click(page.getByRole("button", { name: /^Rest the batter timer, step 2/ }))
		const options = page.getByRole("dialog", { name: "Rest the batter" })
		await userEvent.click(options.getByRole("button", { name: "Add 1 minute" }))
		await expect.element(options.getByText("Step 2 · 6:00 left")).toBeVisible() // stays open for more
		await userEvent.keyboard("{Escape}")
		const chip = page.getByRole("button", { name: "Rest the batter timer, step 2, 6:00 left" })
		await expect.element(chip).toBeVisible()

		// Pause is on the chip: the timer stands still, and Resume takes Pause's place.
		await userEvent.click(page.getByRole("button", { name: "Pause Rest the batter timer, step 2" }))
		const paused = page.getByRole("button", {
			name: "Rest the batter timer, step 2, paused, 6:00 left",
		})
		await expect.element(paused).toBeVisible()
		await userEvent.click(
			page.getByRole("button", { name: "Resume Rest the batter timer, step 2" }),
		)
		await expect.element(chip).toBeVisible()
	})

	test("I opens the ingredients, and closes them again", async () => {
		await page.viewport(820, 1180)
		await mount((app) => ({ recipeId: app.cook.recipes.pancakes, step: 2 }))
		await userEvent.keyboard("i")
		const sheet = page.getByRole("dialog", { name: /^Steps and ingredients, / })
		await expect.element(sheet.getByText("Ripe bananas")).toBeVisible()
		await userEvent.keyboard("i")
		await expect.element(sheet).not.toBeInTheDocument()
	})

	test("desktop: a running timer's menu stops it; ✕ puts the cook down, timers and all", async () => {
		await page.viewport(1440, 900)
		const { props } = await mount((app) => ({ recipeId: app.cook.recipes.pancakes, step: 2 }))
		await userEvent.keyboard("t")
		await userEvent.click(page.getByRole("button", { name: /^Rest the batter timer, step 2/ }))
		// Esc closes the options and leaves Cook where it is.
		await userEvent.keyboard("{Escape}")
		await expect.element(page.getByRole("menuitem", { name: "Stop timer" })).not.toBeInTheDocument()
		expect(props.onClose).not.toHaveBeenCalled()
		await userEvent.click(page.getByRole("button", { name: /^Rest the batter timer, step 2/ }))
		await userEvent.click(page.getByRole("menuitem", { name: "Stop timer" }))
		await expect
			.element(page.getByRole("button", { name: /^Rest the batter timer, step 2/ }))
			.not.toBeInTheDocument()
		// The chip is gone, so the focus goes to the steps, where Cook's keys still work.
		await expect.element(page.getByRole("region", { name: "Steps" })).toHaveFocus()
		await userEvent.keyboard("t")
		await userEvent.click(page.getByRole("button", { name: "Put it down for a moment" }))
		expect(props.onClose.mock.calls).toEqual([["pointer"]])
		expect(page.getByRole("alertdialog").query()).toBeNull()
	})
})

test("a recipe kept from the shared catalog, which only its plain id finds, is cooked", async () => {
	const byId = fakeHandlers["recipes:getById"] as FakeHandler
	const app = cookTestApp({
		handlers: {
			"recipes:getById": (ctx, args) =>
				(args as { includeDeleted?: boolean }).includeDeleted ? null : byId(ctx, args),
		},
	})
	await render(
		<app.Providers>
			<CookScreen
				recipeId={app.cook.recipes.pancakes}
				onClose={vi.fn()}
				onDone={vi.fn()}
				onNextDish={vi.fn()}
			/>
		</app.Providers>,
	)
	await expect.element(counter()).toHaveTextContent("Step 1 of 5")
})

describe("unavailable recipes", () => {
	test.each([
		["missing", "id"],
		["missing", "slug"],
		["archived", "id"],
		["archived", "slug"],
		["inaccessible", "id"],
		["inaccessible", "slug"],
	] as const)("%s %s shows the not-found state and can leave", async (state, address) => {
		const app = cookTestApp(
			state === "inaccessible"
				? {
						handlers: {
							"recipes:getById": () => null,
							"recipes:getBySlug": () => null,
						},
					}
				: {},
		)
		const id = app.cook.recipes.pancakes
		app.fake.db.patch(id, {
			slug: "banana-pancakes",
			...(state === "archived" ? { deletedAt: app.clock.now() } : {}),
		})
		const recipeId =
			state === "missing"
				? address === "id"
					? "recipes_99999"
					: "missing-recipe"
				: address === "id"
					? id
					: "banana-pancakes"
		const onLeave = vi.fn<() => void>()
		await render(
			<app.Providers>
				<CookScreen recipeId={recipeId} onClose={onLeave} onDone={vi.fn()} onNextDish={vi.fn()} />
			</app.Providers>,
		)
		await expect.element(page.getByText("This recipe isn't here")).toBeVisible()
		expect(document.querySelector("[aria-busy='true']")).toBeNull()
		await userEvent.click(page.getByRole("button", { name: "Go back" }))
		expect(onLeave).toHaveBeenCalled()
	})
})
