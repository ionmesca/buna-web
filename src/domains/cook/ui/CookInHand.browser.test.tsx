// The pill of a cook that was put down, in a real browser: it leads back with its step and the timer that
// matters most, rings a timer that ends while the person is elsewhere, asks before it stops one that runs,
// goes by itself once the cook is over, and is never shown to anyone but the account that cooked.
import "@/design-system/styles/app.css"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { type CookInHand as Cook, cooksInHand, useCooksInHand, useInHand } from "@/lib/cook-in-hand"
import { type CookTestApp, cookTestApp } from "../../../../fixtures/household/cook-app"
import { cookReducer, initialCook, saveCook } from "../machine"
import { CookInHand } from "./CookInHand"

beforeEach(async () => {
	for (const cook of cooksInHand.get()) cooksInHand.drop(cook.key)
	localStorage.clear()
	await page.viewport(390, 844)
})

const HOUR = 3_600_000

/** A cook left at step 3 of 5, its timers started just before, `seconds` long each. */
function putDown(app: CookTestApp, title: string, timers: Array<[label: string, seconds: number]>) {
	const recipeId = `r-${title}`
	const now = app.clock.now()
	let state = cookReducer(initialCook({ stepCount: 5, dishKey: recipeId }), {
		type: "goto",
		step: 2,
	})
	for (const [label, seconds] of timers) {
		const timer = { id: `2:${label}`, stepIndex: 2, label, seconds }
		state = cookReducer(state, { type: "startTimer", timer, now })
	}
	const session = app.runtime.auth.getSnapshot()
	const by = session.status === "signedIn" ? session.user.id : null
	const cook: Cook = {
		key: `buna.cook.recipe.${recipeId}`,
		href: `/recipes/${recipeId}/cook`,
		title,
		recipeId,
		by,
	}
	localStorage.setItem(cook.key, saveCook(state, now))
	cooksInHand.keep(cook)
	return cook
}

function Page({ place, onOpen }: { place: HTMLElement | null; onOpen(href: string): void }) {
	return (
		<>
			<CookInHand cooks={useCooksInHand()} place={place} onOpen={onOpen} />
			<LedBackTo />
		</>
	)
}

/** What the dish's own page asks to know whether it leads back. */
let ledBackTo: Parameters<typeof useInHand>[0] = {}
let ledBack = false
function LedBackTo() {
	ledBack = useInHand(ledBackTo)
	return null
}

async function mount(
	prepare: (app: CookTestApp) => void,
	place: HTMLElement | null = document.body,
) {
	const app = cookTestApp()
	prepare(app)
	const onOpen = vi.fn<(href: string) => void>()
	const shown = await render(
		<app.Providers>
			<Page place={place} onOpen={onOpen} />
		</app.Providers>,
	)
	return { app, onOpen, ...shown }
}

const pill = (title: string) =>
	page.getByRole("button", { name: new RegExp(`^Back to cooking ${title}`) })
const stop = () => page.getByRole("button", { name: "Stop cooking" })

describe("the pill", () => {
	test("names the dish, its step and its timer, and leads back", async () => {
		const { app, onOpen } = await mount((app) =>
			putDown(app, "Ragu", [
				["Simmer", 1200],
				["Boil the pasta", 600],
			]),
		)
		await expect
			.element(pill("Ragu"))
			.toHaveAccessibleName("Back to cooking Ragu Step 3 Boil the pasta 10:00")
		app.clock.advance(61_500)
		await expect.element(pill("Ragu")).toHaveAccessibleName(/Boil the pasta 8:59/)
		await userEvent.click(pill("Ragu"))
		expect(onOpen).toHaveBeenCalledWith("/recipes/r-Ragu/cook")
	})

	test("a timer that ends is told, and says Done until the cook looks", async () => {
		const { app } = await mount((app) => putDown(app, "Ragu", [["Simmer", 60]]))
		await expect.element(pill("Ragu")).toBeVisible()
		app.clock.advance(60_500)
		await expect.element(page.getByText("Timer done")).toBeInTheDocument()
		await expect.element(pill("Ragu")).toHaveAccessibleName(/Simmer Done/)
	})

	test("of two cooks the one whose timer ends next has it; the other is a picture that leads back too", async () => {
		const { app, onOpen } = await mount((app) => {
			putDown(app, "Ragu", [["Simmer", 60]])
			putDown(app, "Cake", [["Bake", 1800]])
		})
		await expect.element(pill("Ragu")).toHaveAccessibleName(/Step 3 Simmer 1:00/)
		const cake = page.getByRole("button", { name: "Back to cooking Cake", exact: true })
		await userEvent.click(cake)
		expect(onOpen).toHaveBeenCalledWith("/recipes/r-Cake/cook")
		app.clock.advance(60_500)
		await expect.element(page.getByText("Timer done")).toBeInTheDocument()
		await expect.element(pill("Ragu")).toHaveAccessibleName(/Simmer Done/)
		await expect.element(cake).toBeVisible()
	})

	test("with nothing counting the last one put down has it", async () => {
		await mount((app) => {
			putDown(app, "Ragu", [])
			putDown(app, "Cake", [])
		})
		await expect.element(pill("Cake")).toHaveAccessibleName(/Step 3$/)
	})

	test("without a place there is no pill, but its timer still rings", async () => {
		const { app } = await mount((app) => putDown(app, "Ragu", [["Simmer", 60]]), null)
		await expect.element(pill("Ragu")).not.toBeInTheDocument()
		app.clock.advance(60_500)
		await expect.element(page.getByText("Timer done")).toBeInTheDocument()
	})
})

describe("stopping", () => {
	test("while a timer runs ✕ asks first; then the cook and its timers are gone", async () => {
		let cook: Cook | undefined
		await mount((app) => {
			cook = putDown(app, "Ragu", [["Simmer", 600]])
		})
		await userEvent.click(stop())
		const dialog = page.getByRole("alertdialog", { name: "Stop cooking?" })
		await expect.element(dialog).toBeVisible()
		await userEvent.click(dialog.getByRole("button", { name: "Cancel" }))
		await expect.element(dialog).not.toBeInTheDocument()
		await expect.element(pill("Ragu")).toBeVisible()
		await userEvent.click(stop())
		await userEvent.click(dialog.getByRole("button", { name: "Stop cooking" }))
		await expect.element(pill("Ragu")).not.toBeInTheDocument()
		expect(cooksInHand.get()).toEqual([])
		expect(localStorage.getItem(cook?.key ?? "")).toBeNull()
	})

	test("with nothing running the pill goes at once, and the recipe still opens at its step", async () => {
		let cook: Cook | undefined
		await mount((app) => {
			cook = putDown(app, "Ragu", [])
		})
		await expect.element(pill("Ragu")).toHaveAccessibleName("Back to cooking Ragu Step 3")
		await userEvent.click(stop())
		await expect.element(pill("Ragu")).not.toBeInTheDocument()
		expect(page.getByRole("alertdialog").query()).toBeNull()
		expect(localStorage.getItem(cook?.key ?? "")).not.toBeNull()
	})
})

test("a second tap of ✕ ends neither the other cook nor presses what lies under it", async () => {
	const { app } = await mount((app) => {
		putDown(app, "Ragu", [])
		putDown(app, "Cake", [])
	})
	const box = stop().element().getBoundingClientRect()
	const under = () => document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
	await userEvent.click(stop())
	await expect.element(pill("Ragu")).toBeVisible()
	expect(under()?.closest("button")).toBeNull()
	app.clock.advance(500)
	await expect.poll(() => under()?.closest("button")?.ariaLabel).toBe("Stop cooking")
})

describe("a dish of the plan", () => {
	/** Tonight's rice, put down, with the curry to follow. */
	const rice = (app: CookTestApp, timers: Array<[string, number]>) => {
		const cook = putDown(app, "Rice", timers)
		const { slots, dishes, recipes } = app.cook
		const planned = {
			...cook,
			recipeId: recipes.rice,
			slotId: slots.curryNight,
			dishId: dishes.rice,
		}
		cooksInHand.keep(planned)
		return planned
	}
	const mark = (app: CookTestApp, status: "cooked" | "accepted") => {
		const { slots, dishes } = app.cook
		const kept = app.fake.db.get(slots.curryNight)?.dishes as Array<{ dishId: string }>
		app.fake.db.patch(slots.curryNight, {
			dishes: kept.map((dish) => (dish.dishId === dishes.rice ? { ...dish, status } : dish)),
		})
		app.fake.refresh()
	}

	test("marked as cooked it is gone, comes back with an Undo, and is forgotten after a minute", async () => {
		let key = ""
		const { app } = await mount((app) => {
			const { slotId, dishId } = rice(app, [])
			ledBackTo = { slotId, dishId }
			key = cooksInHand.get()[0]?.key ?? ""
		})
		await expect.element(pill("Rice")).toBeVisible()
		expect(ledBack).toBe(true)
		mark(app, "cooked")
		await expect.element(pill("Rice")).not.toBeInTheDocument()
		// The recipe says so too, though the cook is only forgotten later.
		await expect.poll(() => ledBack).toBe(false)
		mark(app, "accepted")
		await expect.element(pill("Rice")).toBeVisible()
		await expect.poll(() => ledBack).toBe(true)
		mark(app, "cooked")
		await expect.element(pill("Rice")).not.toBeInTheDocument()
		app.clock.advance(61_000)
		await expect.poll(() => cooksInHand.get()).toEqual([])
		expect(localStorage.getItem(key)).toBeNull()
	})

	test("with a timer still running, the dinner goes on with its next dish", async () => {
		const { app } = await mount((app) => rice(app, [["Simmer", 600]]))
		await expect.element(pill("Rice")).toBeVisible()
		mark(app, "cooked")
		await expect.element(pill("Chicken katsu curry")).toHaveAccessibleName(/Step 1 Simmer/)
		expect(cooksInHand.get()).toMatchObject([{ dishId: app.cook.dishes.curry }])
	})

	test("a timer that had rung before the dish was marked as cooked keeps nothing", async () => {
		const { app } = await mount((app) => rice(app, [["Rest", 60]]))
		app.clock.advance(60_500)
		await expect.element(pill("Rice")).toHaveAccessibleName(/Rest Done/)
		mark(app, "cooked")
		await expect.poll(() => page.getByRole("button").elements().length).toBe(0)
	})

	test("the last dish keeps its pill for as long as it has a timer, and that one still rings", async () => {
		const { app } = await mount((app) => {
			const { slots, dishes, recipes } = app.cook
			const at = { slotId: slots.tonight, dishId: dishes.pancakes, recipeId: recipes.pancakes }
			cooksInHand.keep({ ...putDown(app, "Pancakes", [["Rest", 60]]), ...at })
			app.fake.db.patch(slots.tonight, { status: "cooked", dishes: [] })
		})
		await expect.element(pill("Pancakes")).toHaveAccessibleName(/Rest 1:00/)
		app.clock.advance(60_500)
		await expect.element(page.getByText("Timer done")).toBeInTheDocument()
		await expect.element(pill("Pancakes")).toHaveAccessibleName(/Rest Done/)
	})
})

describe("a cook that is over", () => {
	test("four hours after it was left, the pill goes by itself", async () => {
		const { app } = await mount((app) => putDown(app, "Ragu", []))
		await expect.element(pill("Ragu")).toBeVisible()
		app.clock.advance(4 * HOUR - 1000)
		await expect.element(pill("Ragu")).toBeVisible()
		app.clock.advance(2000)
		await expect.element(pill("Ragu")).not.toBeInTheDocument()
	})

	test("one whose steps are gone, and one of another account, are never offered", async () => {
		await mount((app) => {
			localStorage.removeItem(putDown(app, "Ragu", []).key)
			const cake = putDown(app, "Cake", [["Bake", 60]])
			cooksInHand.keep({ ...cake, by: "someone else" })
		})
		await expect.poll(() => cooksInHand.get()).toEqual([])
		expect(document.querySelector("[data-cook-pill]")).toBeNull()
	})
})

test("on a computer the pill is one line, no taller than the page's own controls", async () => {
	await page.viewport(1440, 900)
	await mount((app) =>
		putDown(app, "Slow-cooked Sunday ragu with a very long name indeed", [["Simmer", 600]]),
	)
	const box = document.querySelector("[data-cook-pill]")?.getBoundingClientRect()
	expect(box?.height).toBe(32)
	expect(box?.width).toBeLessThanOrEqual(384)
})
