// The Read page in real Chromium over the fake backend: Ana's Kitchen with its recipes, the recipe
// actions, and stand-ins for the sibling verbs the page calls by name (Cook, the plan's meal verbs,
// archive and restore), which record what they were asked. Native behaviour: amounts through both
// unit systems and the serves stepper, the one menu in library and plan contexts, Mark as cooked,
// Add missing, gather, and the not-found, failed and archived states.
import "@/design-system/styles/app.css"
import type { ReactNode } from "react"
import { afterEach, beforeEach, expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { z } from "zod"
import {
	type Ack,
	ActionsProvider,
	type ConfirmRequest,
	createRegistry,
	createRunner,
	defineAction,
	undoRun,
} from "@/actions"
import { BackendProvider, type BackendRuntime, realClock } from "@/backend"
import { createFakeBackend, type FakeHandlers, fakeHandlers } from "@/backend/fake"
import { createFakeAuth } from "@/backend/fake/fakeAuth"
import { withRecipeNeighbours } from "@/backend/fake/handlers/recipe-neighbours"
import { observeConnection } from "@/backend/query"
import { createScreenContext, ScreenContextProvider } from "@/context"
import { libraryActions, useRecipeFiling } from "@/domains/library"
import { seedHousehold } from "../../../../fixtures/household"
import { seedRecipes } from "../../../../fixtures/household/recipe"
import { recipeActions } from "../index"
import { ReadPage } from "./ReadPage"
import type { ReadPageProps } from "./read-page-props"

const NOW = new Date(2026, 9, 4, 18, 0).getTime()

type Call = [name: string, input: unknown]

function standIn(name: string, calls: Call[], effect: "navigate" | "write" = "write") {
	return defineAction({
		name,
		title: `Stand-in ${name}`,
		description: "Use when a test needs a sibling package's verb.",
		phase: "plan",
		// Any input: the stand-in only records it (the real schemas live on the siblings' branches).
		input: z.object({}).catchall(z.unknown()) as unknown as Parameters<
			typeof defineAction
		>[0]["input"],
		effect,
		risk: "benign-write",
		confirm: "none",
		idempotent: "natural",
		load: async () => ({
			default: {
				run: async (_ctx, input) => {
					calls.push([name, input])
					return { ok: true as const, summary: name }
				},
			},
		}),
	})
}

const SIBLINGS = [
	"start_cook",
	"file_recipes",
	"unfile_recipes",
	"set_slot_status",
	"remove_slot",
	"swap_slot_alternative",
	"delete_recipe",
	"restore_recipe",
	"destroy_recipe",
]

function readHarness(
	options: { handlers?: FakeHandlers; latencyMs?: number; realFiling?: boolean } = {},
) {
	const fake = createFakeBackend({
		now: () => NOW,
		handlers: options.handlers ?? withRecipeNeighbours(fakeHandlers),
		latencyMs: options.latencyMs,
	})
	const recipes = seedRecipes(fake.db, seedHousehold(fake.db), NOW)
	const calls: Call[] = []
	const acks: Ack[] = []
	const confirms: ConfirmRequest[] = []
	const screen = createScreenContext()
	const filingActions = options.realFiling
		? libraryActions.filter((action) =>
				["file_recipes", "unfile_recipes", "create_collection"].includes(action.name),
			)
		: []
	const runner = createRunner({
		registry: createRegistry([
			...recipeActions,
			undoRun,
			...filingActions,
			...SIBLINGS.filter((name) => !filingActions.some((action) => action.name === name)).map(
				(name) => standIn(name, calls, name === "start_cook" ? "navigate" : "write"),
			),
		]),
		client: fake.client,
		screen,
		acks: { show: (ack) => acks.push(ack) },
		confirm: async (request) => {
			confirms.push(request)
			return true
		},
		navigate: (to) => calls.push(["navigate", to]),
	})
	const runtime = {
		mode: "fake",
		client: fake.client,
		auth: createFakeAuth({ users: [] }),
		chat: {} as BackendRuntime["chat"],
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	} satisfies BackendRuntime
	const wrap = (ui: ReactNode) => (
		<BackendProvider runtime={runtime}>
			<ScreenContextProvider store={screen}>
				<ActionsProvider runner={runner}>{ui}</ActionsProvider>
			</ScreenContextProvider>
		</BackendProvider>
	)
	return { fake, recipes, calls, acks, confirms, screen, runner, wrap }
}

const DESKTOP = { width: 1440, height: 900 }
const PHONE = { width: 390, height: 844 }

let harness: ReturnType<typeof readHarness>
const went: string[] = []
const picked: Array<{ id: string; title: string }> = []
const back = { label: "Library", href: "/library", go: () => went.push("back") }

beforeEach(async () => {
	went.length = 0
	picked.length = 0
	harness = readHarness()
	await page.viewport(DESKTOP.width, DESKTOP.height)
})

afterEach(async () => {
	// The units lens is the device's: leave it on Original for the next test.
	localStorage.removeItem("buna.unitsLens")
})

async function open(recipe: string, props: Partial<ReadPageProps> = {}) {
	const screen = await render(
		harness.wrap(<ReadPage recipe={recipe} back={back} now={NOW} {...props} />),
	)
	await expect.element(screen.getByRole("heading", { level: 1 })).toBeVisible()
	return screen
}

const row = (screen: Awaited<ReturnType<typeof open>>, name: RegExp) =>
	screen.getByRole("button", { name })

async function pickUnits(
	screen: Awaited<ReturnType<typeof open>>,
	label: "Original" | "Metric" | "US",
) {
	await screen.getByRole("button", { name: /^Units, / }).click()
	await page.getByRole("menuitemradio", { name: new RegExp(`^${label}`) }).click()
	await expect.element(screen.getByRole("button", { name: `Units, ${label}` })).toBeVisible()
}

test("amounts read in the household's system, as written, then in US, and scale with the serves stepper", async () => {
	const screen = await open(harness.recipes.stew)
	// Nobody on this device has picked: Ana's Kitchen measures in metric.
	await expect.element(screen.getByRole("button", { name: "Units, Metric" })).toBeVisible()
	await expect.element(row(screen, /^Vegetable stock, 240 ml$/)).toBeVisible()
	await pickUnits(screen, "Original")
	await expect.element(row(screen, /^Vegetable stock, 1 cup$/)).toBeVisible()
	await expect.element(row(screen, /^Spinach, 200 g$/)).toBeVisible()
	await expect.element(row(screen, /^Olive oil, 2 tbsp$/)).toBeVisible()
	await pickUnits(screen, "Metric")
	await expect.element(row(screen, /^Vegetable stock, 240 ml$/)).toBeVisible()
	await expect.element(row(screen, /^Olive oil, 2 tbsp$/)).toBeVisible()
	await pickUnits(screen, "US")
	await expect.element(row(screen, /^Spinach, 7 oz$/)).toBeVisible()
	await expect.element(row(screen, /^Vegetable stock, 1 cup$/)).toBeVisible()
	await pickUnits(screen, "Original")
	await screen.getByRole("button", { name: "More servings" }).click()
	await expect.element(screen.getByText("Serves 5", { exact: true })).toBeInTheDocument()
	await expect.element(row(screen, /^Spinach, 250 g$/)).toBeVisible()
	await expect.element(row(screen, /^Chickpeas, drained and rinsed, 2½ cans$/)).toBeVisible()
})

test("a tapped ingredient is gathered and crossed off, and a second tap brings it back", async () => {
	const screen = await open(harness.recipes.stew)
	const onion = row(screen, /^Onion, diced, 1$/)
	await onion.click()
	await expect.element(onion).toHaveAttribute("aria-pressed", "true")
	await onion.click()
	await expect.element(onion).toHaveAttribute("aria-pressed", "false")
})

const box = (element: { element(): Element }) => element.element().getBoundingClientRect()

test("ticking an ingredient never moves its amount", async () => {
	const screen = await open(harness.recipes.stew)
	const onion = row(screen, /^Onion, diced, 1$/)
	const amount = onion.getByText("1", { exact: true })
	const before = box(amount)
	await onion.click()
	await expect.element(onion).toHaveAttribute("aria-pressed", "true")
	expect(box(amount).left).toBe(before.left)
	expect(box(amount).top).toBe(before.top)
})

test("on every page width the recipe is one column: picture, title, ingredients, steps, what it was like", async () => {
	const screen = await open(harness.recipes.stew)
	const parts = [
		screen.getByRole("heading", { level: 1 }),
		screen.getByRole("heading", { name: "Ingredients" }),
		screen.getByRole("heading", { name: "Steps" }),
		screen.getByRole("heading", { name: /^Cooked / }),
	]
	const oneUnderAnother = () => {
		const boxes = parts.map(box)
		return boxes.every(
			(at, i) => i === 0 || (at.left === boxes[0]?.left && at.top > (boxes[i - 1]?.bottom ?? 0)),
		)
	}
	expect(oneUnderAnother()).toBe(true)
	await page.viewport(PHONE.width, PHONE.height)
	await expect.poll(oneUnderAnother).toBe(true)
})

test("the macro bar opens the nutrition panel", async () => {
	const screen = await open(harness.recipes.stew)
	await screen.getByRole("button", { name: /All nutrition$/ }).click()
	await expect.element(page.getByText("Per serving").first()).toBeVisible()
})

test("calories alone still open the nutrition panel, with or without ingredients", async () => {
	const { stew } = harness.recipes
	harness.fake.db.patch(stew, {
		ingredients: [],
		nutritionSummary: { perServing: { calories: 380 }, source: "computed", confidence: "medium" },
	})
	const screen = await open(stew)
	await screen.getByRole("button", { name: /^Nutrition/ }).click()
	await expect.element(page.getByText("380 kcal", { exact: true }).last()).toBeVisible()
})

test("allergens are said as the recipe came with them, and no list is never read as none", async () => {
	const { stew } = harness.recipes
	harness.fake.db.patch(stew, { allergens: { contains: ["milk", "egg"], mayContain: ["nuts"] } })
	const screen = await open(stew)
	await expect
		.element(screen.getByText("Contains milk and egg. May contain nuts."))
		.toBeInTheDocument()
	await screen.unmount()
	harness.fake.db.patch(stew, { allergens: { contains: [], mayContain: [] } })
	const looked = await open(stew)
	await expect.element(looked.getByRole("heading", { name: "Steps" })).toBeVisible()
	expect(looked.getByText(/contain|allergen/i).elements()).toHaveLength(0)
})

test("a recipe nobody has cooked says nothing of it, and one without steps no Steps", async () => {
	const soup = harness.recipes.soup
	harness.fake.db.patch(soup, { steps: [] })
	const screen = await open(soup)
	await expect.element(screen.getByRole("heading", { name: "Ingredients" })).toBeVisible()
	expect(screen.getByRole("heading", { name: /^Cooked/ }).elements()).toHaveLength(0)
	expect(screen.getByRole("heading", { name: "Steps" }).elements()).toHaveLength(0)
})

test("You'll need names only the tools a cook can't do without", async () => {
	const { stew } = harness.recipes
	const tin = {
		key: "cake-tin",
		name: "Cake tin",
		size: { value: [8], unit: "inch" },
		count: 3,
		needed: true,
		steps: [0],
	}
	const pan = { key: "frying-pan", name: "Frying pan", needed: false, steps: [1] }
	harness.fake.db.patch(stew, { kitchenTools: [tin, pan] })
	const screen = await open(stew)
	await expect
		.element(screen.getByRole("region", { name: "You'll need" }).getByRole("listitem"))
		.toMatchTextContent(/^Cake tin 3 × (20 cm|8 inch)$/)
	// Between the ingredients and the steps.
	const headings = screen.getByRole("heading", { level: 2 }).elements()
	expect(headings.map((each) => each.textContent).slice(0, 3)).toEqual([
		"Ingredients",
		"You'll need",
		"Steps",
	])
	await screen.unmount()
	harness.fake.db.patch(stew, { kitchenTools: [pan] })
	const plain = await open(stew)
	await expect.element(plain.getByRole("heading", { name: "Steps" })).toBeVisible()
	expect(plain.getByRole("heading", { name: "You'll need" }).elements()).toHaveLength(0)
})

test.each([
	[3, 320],
	[3, 390],
	[4, 390],
])("on a phone %i tools stay in one row at %i px", async (count, width) => {
	const { stew } = harness.recipes
	const keys = ["cake-tin", "mixer", "food-processor", "piping-bag"].slice(0, count)
	harness.fake.db.patch(stew, {
		kitchenTools: keys.map((key) => ({ key, name: key, needed: true, steps: [0] })),
	})
	await page.viewport(width, PHONE.height)
	const screen = await open(stew)
	const items = screen.getByRole("region", { name: "You'll need" }).getByRole("listitem")
	await expect.element(items.last()).toBeInTheDocument()
	const boxes = items.elements().map((item) => item.getBoundingClientRect())
	const last = boxes.at(-1) as DOMRect
	expect(boxes).toHaveLength(count)
	expect(new Set(boxes.map(({ top }) => Math.round(top))).size).toBe(1)
	// Three fit; the fourth shows at the edge, so a cook sees that the row goes on.
	expect(last.left).toBeLessThan(width - 24)
	expect(last.right > width).toBe(count > 3)
	expect(document.documentElement.scrollWidth).toBe(width)
})

test("the phone's Cook button has the same room on every side", async () => {
	await page.viewport(PHONE.width, PHONE.height)
	const screen = await open(harness.recipes.stew)
	const cook = screen.getByRole("button", { name: "Start cooking" })
	await expect.element(cook).toBeVisible()
	const button = cook.element().getBoundingClientRect()
	const bar = cook.element().parentElement?.getBoundingClientRect() as DOMRect
	expect(button.left - bar.left).toBe(8)
	expect(button.top - bar.top).toBe(8)
	expect(bar.bottom - button.bottom).toBe(8)
})

test("on a narrow phone a suggested meal's Add to plan keeps its words, and Swap its name", async () => {
	await page.viewport(320, 640)
	const screen = await open(harness.recipes.stew, {
		plan: { ...PLANNED, meal: { status: "suggested", when: "future", alternatives: 2 } },
		onSwap: () => {},
	})
	const words = screen.getByText("Add to plan", { exact: true }).element()
	expect(words.scrollWidth).toBeLessThanOrEqual(words.clientWidth)
	await expect.element(screen.getByRole("button", { name: "Swap this meal" })).toBeVisible()
})

/** Picks a row without the driver's pointer: before a real click it can scroll the page, and the menu,
 * which follows the bar, then moves between the press and the release. */
const choose = async (name: string) => {
	const row = page.getByRole("menuitem", { name })
	await expect.element(row).toBeVisible()
	;(row.element() as HTMLElement).click()
}

const menuRows = async () => {
	// "In Want to Try" is a row that is on, so it is a checked item, not a plain one.
	const items = [...document.querySelectorAll("[role=menu] [role^=menuitem]")]
	return items.map((item) => item.textContent?.trim())
}

/** The Library's part of the menu, as its host hands it over: Want to Try and the picker. */
const filing = (filed = false) => ({
	trial: () => ({ collectionId: "c_trial", filed }),
	pickCollections: (recipe: { id: string; title: string }) => picked.push(recipe),
})

test("from the Library the menu is the card's menu in native order, and Mark as cooked writes one cook log", async () => {
	const screen = await open(harness.recipes.stew, { filing: filing() })
	await screen.getByRole("button", { name: "Recipe actions" }).click()
	await expect.element(page.getByRole("menuitem", { name: "Mark as cooked" })).toBeVisible()
	// The same rows as a Library card (native RecipeMenu.swift, owner ruling BUN-369).
	expect(await menuRows()).toEqual([
		"Add to plan",
		"Add to Want to Try",
		"Add to collection",
		"Mark as cooked",
		"Share recipe",
		"Edit recipe",
		"Archive",
	])
	// Want to Try files it with the Library's action; Add to collection opens the Library's picker.
	await choose("Add to Want to Try")
	await expect
		.poll(() => harness.calls.at(-1))
		.toEqual(["file_recipes", { collectionId: "c_trial", recipeIds: [harness.recipes.stew] }])
	await screen.getByRole("button", { name: "Recipe actions" }).click()
	await choose("Add to collection")
	expect(picked).toEqual([{ id: harness.recipes.stew, title: "Lemony chickpea stew" }])
	await screen.getByRole("button", { name: "Recipe actions" }).click()
	expect(page.getByRole("group", { name: "This meal" }).elements()).toHaveLength(0)
	await choose("Mark as cooked")
	await expect
		.poll(() => harness.acks.find((ack) => ack.kind === "success")?.message)
		.toBe("Marked as cooked")
	const manual = harness.fake.db
		.all("cookLogs")
		.filter((log) => log.recipeId === harness.recipes.stew && log.eventType === "manual")
	expect(manual).toHaveLength(3)
	expect(harness.fake.db.get(harness.recipes.stew)?.timesMade).toBe(4)
	await expect.element(screen.getByRole("heading", { name: "Cooked 4 times" })).toBeInTheDocument()
	await expect.element(screen.getByText("Last time today")).toBeInTheDocument()
	// Add to plan opens Plan's add-meal sheet with this recipe (by id) chosen.
	await screen.getByRole("button", { name: "Recipe actions" }).click()
	await choose("Add to plan")
	await expect
		.poll(() => harness.calls.at(-1))
		.toEqual(["navigate", `/plan?sheet=add-meal&recipe=${harness.recipes.stew}`])
})

/** Like routes/plan: filing survives while the keyed Read pane closes and opens. */
function HostedRead({ recipe }: { recipe: string | null }) {
	const filing = useRecipeFiling()
	return recipe ? (
		<ReadPage key={recipe} recipe={recipe} filing={filing} layout="pane" back={back} now={NOW} />
	) : null
}

test("leaving A's collection picker behind never reopens it over B or files A from B", async () => {
	harness = readHarness({ realFiling: true })
	const collectionId = harness.fake.db.insert("recipeCollections", {
		name: "Weeknight",
		createdAt: NOW,
	})
	const members = () =>
		harness.fake.db
			.all("collectionMembers")
			.filter((member) => member.collectionId === collectionId && member.removedAt === undefined)
			.map((member) => member.recipeId)
	const screen = await render(harness.wrap(<HostedRead recipe={harness.recipes.stew} />))
	await expect.element(screen.getByRole("heading", { name: "Lemony chickpea stew" })).toBeVisible()
	await screen.getByRole("button", { name: "Recipe actions" }).click()
	await choose("Add to collection")
	const picker = page.getByRole("dialog", { name: "Add to collection" })
	await expect.element(picker.getByText("Lemony chickpea stew", { exact: true })).toBeVisible()
	await expect.element(picker.getByRole("button", { name: /^Weeknight/ })).toBeVisible()
	// Back clears the route's read key: unmount only the pane, keeping the filing host alive.
	// Do not dismiss the picker first, which would hide the retained-recipe regression.
	await screen.rerender(harness.wrap(<HostedRead recipe={null} />))
	await expect.element(picker).not.toBeInTheDocument()
	await screen.rerender(harness.wrap(<HostedRead recipe={harness.recipes.soup} />))
	await expect
		.poll(() => harness.screen.read().data.recipe)
		.toMatchObject({ recipeId: harness.recipes.soup, title: "Tomato soup with toast" })
	await expect.element(picker).not.toBeInTheDocument()
	await expect
		.element(screen.getByRole("heading", { name: "Tomato soup with toast" }))
		.toBeVisible()
	await expect.element(page.getByRole("button", { name: /^Weeknight/ })).not.toBeInTheDocument()
	expect(members()).toEqual([])
	// Opening B's own picker must target B, through the real filing action and backend seam.
	await screen.getByRole("button", { name: "Recipe actions" }).click()
	await choose("Add to collection")
	await expect.element(picker.getByText("Tomato soup with toast", { exact: true })).toBeVisible()
	await expect
		.element(picker.getByText("Lemony chickpea stew", { exact: true }))
		.not.toBeInTheDocument()
	await picker.getByRole("button", { name: /^Weeknight/ }).click()
	await expect.poll(members).toEqual([harness.recipes.soup])
	await expect
		.element(picker.getByRole("button", { name: /^Weeknight/ }))
		.toHaveAttribute("aria-pressed", "true")
})

const PLANNED = {
	slotId: "slot_dinner",
	version: 77,
	meal: { status: "planned" as const, when: "today" as const },
	subtitle: "Today · Dinner",
}

test("from a plan meal the menu puts the meal's verbs above the recipe's, in native order", async () => {
	const screen = await open(harness.recipes.stew, {
		plan: PLANNED,
		filing: filing(true),
		back: { label: "Plan", href: "/plan", go: () => went.push("back") },
	})
	await expect.element(screen.getByText("Today · Dinner")).toBeVisible()
	await screen.getByRole("button", { name: "Recipe actions" }).click()
	await expect.element(page.getByRole("menuitem", { name: "Skip this meal" })).toBeVisible()
	// The recipe's group keeps every verb but the two the meal already says (plan it, mark it made).
	expect(await menuRows()).toEqual([
		"Mark as cooked",
		"Skip this meal",
		"Remove from plan",
		"In Want to Try",
		"Add to collection",
		"Share recipe",
		"Edit recipe",
		"Archive",
	])
	await choose("Skip this meal")
	await expect
		.poll(() => harness.calls.at(-1))
		.toEqual(["set_slot_status", { slotIds: ["slot_dinner"], action: "skip", expectedVersion: 77 }])
	await screen.getByRole("button", { name: "Recipe actions" }).click()
	// Remove follows the Plan: it takes effect at once (its Undo is the toast), no dialog first.
	await choose("Remove from plan")
	await expect.poll(() => harness.calls.at(-1)).toEqual(["remove_slot", { slotId: "slot_dinner" }])
	expect(page.getByRole("alertdialog").elements()).toHaveLength(0)
	await expect.poll(() => went).toEqual(["back"])
})

test("a plan meal's bar cooks it at the stepper's servings or marks it cooked, and has no cart", async () => {
	const screen = await open(harness.recipes.stew, { plan: PLANNED })
	await screen.getByRole("button", { name: "Mark as cooked" }).click()
	await expect
		.poll(() => harness.calls.at(-1))
		.toEqual(["set_slot_status", { slotIds: ["slot_dinner"], action: "cook", expectedVersion: 77 }])
	// Two serves on the page are two serves in Cook (the stew is written for four).
	await screen.getByRole("button", { name: "Fewer servings" }).click()
	await screen.getByRole("button", { name: "Fewer servings" }).click()
	await screen.getByRole("button", { name: "Start cooking" }).click()
	await expect
		.poll(() => harness.calls.at(-1))
		.toMatchObject([
			"start_cook",
			{ recipeId: harness.recipes.stew, slotId: "slot_dinner", servings: 2 },
		])
	expect(screen.getByRole("button", { name: /to shopping list$/ }).elements()).toHaveLength(0)
})

test("the cart comes with the recipe, so Cook never moves aside for it", async () => {
	harness = readHarness({ latencyMs: 200 })
	const screen = await open(harness.recipes.stew)
	await expect.element(screen.getByRole("heading", { name: "Ingredients" })).toBeVisible()
	expect(screen.getByRole("button", { name: /to shopping list$/ }).elements()).toHaveLength(1)
})

test("the cart adds what the pantry lacks, then stands down; the recipe is on screen for C and +", async () => {
	const screen = await open(harness.recipes.stew)
	// The desktop bar has the room to say what the cart does, and says it in its name too.
	const cart = screen.getByRole("button", { name: "Add 5 to shopping list" })
	await expect.element(cart).toBeVisible()
	await expect.element(cart).toHaveTextContent("Add 5 to shopping list")
	expect(harness.screen.read().data.recipe).toEqual({
		recipeId: harness.recipes.stew,
		title: "Lemony chickpea stew",
		missing: 5,
		servings: 4,
	})
	await cart.click()
	await expect
		.poll(() => harness.acks.find((ack) => ack.kind === "success")?.message)
		.toBe("Added 5 to shopping list")
	await expect.element(cart).not.toBeInTheDocument()
	expect(harness.fake.db.all("shoppingItems").map((item) => item.name)).toHaveLength(5)
	expect(harness.screen.read().data.recipe).toMatchObject({ missing: 0 })
})

test("while it loads, the row it was opened from already names it, so C cooks it rather than nothing", async () => {
	harness = readHarness({ latencyMs: 400 })
	const seed = { title: "Lemony chickpea stew", recipeId: harness.recipes.stew }
	const screen = await open(harness.recipes.stew, { seed, plan: PLANNED, servings: 2 })
	expect(screen.getByRole("button", { name: "Start cooking" }).elements()).toHaveLength(0)
	expect(harness.screen.read().data.recipe).toEqual({
		...seed,
		slotId: "slot_dinner",
		missing: 0,
		servings: 2,
	})
	// Loaded, the page's own record takes over (the same recipe and meal).
	await expect.element(screen.getByRole("button", { name: "Start cooking" })).toBeVisible()
	expect(harness.screen.read().data.recipe).toMatchObject({ ...seed, slotId: "slot_dinner" })
})

test("an add that stops partway, and can't be taken back, keeps the cart for the rest", async () => {
	const handlers = withRecipeNeighbours(fakeHandlers)
	const addItem = handlers["shoppingItems:addItem"]
	let adds = 0
	handlers["shoppingItems:addItem"] = (ctx, args) => {
		adds += 1
		if (adds === 3) throw new Error("The list is unreachable.")
		return addItem?.(ctx, args)
	}
	handlers["changeLog:undoRunPublic"] = () => {
		throw new Error("The change log is unreachable.")
	}
	harness = readHarness({ handlers })
	const screen = await open(harness.recipes.stew)
	const cart = screen.getByRole("button", { name: "Add 5 to shopping list" })
	await cart.click()
	await expect
		.poll(() => harness.acks.find((ack) => ack.kind === "success")?.message)
		.toBe("Added 2 of 5 to shopping list")
	await expect.element(cart).toBeVisible()
	expect(harness.fake.db.all("shoppingItems")).toHaveLength(2)
})

test("on the phone the menu is a drawer with the same rows, over the hero's circles and the bar", async () => {
	await page.viewport(PHONE.width, PHONE.height)
	const screen = await open(harness.recipes.stew)
	await expect.element(screen.getByRole("link", { name: "Back to Library" })).toBeVisible()
	await expect.element(screen.getByRole("button", { name: "Start cooking" })).toBeVisible()
	await expect
		.element(screen.getByRole("button", { name: "Add 5 ingredients to shopping list" }))
		.toBeVisible()
	await screen.getByRole("button", { name: "Recipe actions" }).click()
	const drawer = page.getByRole("dialog", { name: /^Recipe actions, / })
	await expect.element(drawer.getByRole("button", { name: "Mark as cooked" })).toBeVisible()
	const labels = drawer
		.getByRole("button")
		.elements()
		.map((item) => item.textContent?.trim())
		.filter(Boolean)
	expect(labels).toEqual([
		"Add to plan",
		"Mark as cooked",
		"Share recipe",
		"Edit recipe",
		"Archive",
	])
	await drawer.getByRole("button", { name: "Archive" }).click()
	const question = page.getByRole("alertdialog", { name: "Archive this recipe?" })
	await expect.element(question).toBeVisible()
	await question.getByRole("button", { name: "Archive", exact: true }).click()
	await expect
		.poll(() => harness.calls.at(-1))
		.toEqual(["delete_recipe", { id: harness.recipes.stew }])
	await expect.poll(() => went).toEqual(["back"])
})

test("an archived recipe says so and offers only Restore and Delete forever", async () => {
	const screen = await open(harness.recipes.risotto)
	await expect.element(screen.getByText("Archived")).toBeVisible()
	await screen.getByRole("button", { name: "Recipe actions" }).click()
	await expect.element(page.getByRole("menuitem", { name: "Restore" })).toBeVisible()
	expect(await menuRows()).toEqual(["Restore", "Delete forever"])
})

test("a recipe the household doesn't have is not found; a failed read offers Retry", async () => {
	const missing = await render(harness.wrap(<ReadPage recipe="no-such-recipe" back={back} />))
	// Not found is not a failure to load: it says the recipe isn't here, and why it might not be.
	await expect.element(missing.getByText("This recipe isn't here")).toBeVisible()
	await expect.element(missing.getByText("It may have been archived or deleted.")).toBeVisible()
	expect(missing.getByText("Couldn't load this recipe").elements()).toHaveLength(0)
	await missing.getByRole("button", { name: "Back to Library" }).click()
	expect(went).toEqual(["back"])
	await missing.unmount()
	harness.fake.failQuery("recipes:getById", new Error("offline"))
	const failed = await render(harness.wrap(<ReadPage recipe={harness.recipes.stew} back={back} />))
	await expect.element(failed.getByText("Couldn't load this recipe")).toBeVisible()
	harness.fake.failQuery("recipes:getById", undefined)
	await failed.getByRole("button", { name: "Retry" }).click()
	await expect.element(failed.getByRole("heading", { name: "Lemony chickpea stew" })).toBeVisible()
})

test("a meal link whose meal isn't read yet offers nothing that would count the meal twice", async () => {
	const screen = await open(harness.recipes.stew, { plan: { slotId: "slot_dinner" } })
	await expect.element(screen.getByRole("button", { name: "Start cooking" })).toBeVisible()
	expect(screen.getByRole("button", { name: /to shopping list$/ }).elements()).toHaveLength(0)
	await screen.getByRole("button", { name: "Recipe actions" }).click()
	await expect.element(page.getByRole("menuitem", { name: "Share recipe" })).toBeVisible()
	expect(await menuRows()).toEqual(["Share recipe", "Edit recipe", "Archive"])
	expect(harness.screen.read().data.recipe).toMatchObject({ slotId: "slot_dinner", servings: 4 })
})

test("a read that fails after the page loaded keeps the page, its progress and a Retry", async () => {
	const screen = await open(harness.recipes.stew)
	const onion = row(screen, /^Onion, diced, 1$/)
	await onion.click()
	harness.fake.failQuery("recipes:getById", new Error("offline"))
	await harness.runner.run("add_cook_log", { recipeId: harness.recipes.stew }, { source: "test" })
	await expect.element(screen.getByText("Couldn't refresh this recipe")).toBeVisible()
	await expect.element(onion).toHaveAttribute("aria-pressed", "true")
	harness.fake.failQuery("recipes:getById", undefined)
	const release = harness.fake.hold()
	await screen.getByRole("button", { name: "Retry" }).click()
	// While the retry reloads, the page and its progress stay.
	await expect.element(onion).toHaveAttribute("aria-pressed", "true")
	release()
	await expect.element(screen.getByText("Couldn't refresh this recipe")).not.toBeInTheDocument()
	await expect.element(onion).toHaveAttribute("aria-pressed", "true")
})

test("an import's note says what Buna did, and closing it is for good", async () => {
	const screen = await open(harness.recipes.soup)
	const note = screen.getByRole("region", { name: "Import note" })
	await expect
		.element(
			note.getByText(
				"Buna wrote the steps and estimated the amounts. The post only named the ingredients.",
			),
		)
		.toBeVisible()
	// The estimated amount says so; the ones the post gave read as they are.
	await expect.element(row(screen, /^Butter, about 2 tbsp$/)).toBeVisible()
	await expect.element(row(screen, /^Bread, 4 slices$/)).toBeVisible()
	await note.getByRole("button", { name: "Close note" }).click()
	await expect.element(note).not.toBeInTheDocument()
	await expect
		.poll(
			() =>
				(harness.fake.db.get(harness.recipes.soup)?.importNotice as { dismissedAt?: number })
					?.dismissedAt,
		)
		.toBe(NOW)
	await screen.unmount()
	const again = await open(harness.recipes.soup)
	expect(again.getByRole("region", { name: "Import note" }).elements()).toHaveLength(0)
	expect(harness.acks.filter((ack) => ack.kind === "failure")).toEqual([])
})

test("an import's note archives the recipe the way the menu does: it asks first", async () => {
	await page.viewport(PHONE.width, PHONE.height)
	const screen = await open(harness.recipes.soup)
	const note = screen.getByRole("region", { name: "Import note" })
	await note.getByRole("button", { name: "Archive" }).click()
	await expect
		.element(page.getByRole("alertdialog", { name: "Archive this recipe?" }))
		.toBeVisible()
	await page.getByRole("alertdialog").getByRole("button", { name: "Archive", exact: true }).click()
	await expect
		.poll(() => harness.calls.at(-1))
		.toEqual(["delete_recipe", { id: harness.recipes.soup }])
	await expect.poll(() => went).toEqual(["back"])
})

test("an import's note and the menu's Edit recipe both open the editor over the recipe", async () => {
	const screen = await open(harness.recipes.soup)
	const note = screen.getByRole("region", { name: "Import note" })
	await note.getByRole("button", { name: "Edit", exact: true }).click()
	await expect
		.poll(() => harness.calls.at(-1))
		.toEqual(["navigate", `/recipes/${harness.recipes.soup}/edit`])
	await screen.getByRole("button", { name: "Recipe actions" }).click()
	await choose("Edit recipe")
	await expect.poll(() => harness.calls.filter(([name]) => name === "navigate")).toHaveLength(2)
})

test("the source opens only as a web link; any other kind of link shows its name alone", async () => {
	const web = await open(harness.recipes.stew)
	await expect
		.element(web.getByRole("link", { name: "Open original by Weeknight Pantry" }))
		.toHaveAttribute("href", "https://example.com/lemony-chickpea-stew")
	web.unmount()
	harness.fake.db.patch(harness.recipes.stew, {
		source: { url: "intent://example.test#Intent;end", label: "Weeknight Pantry" },
	})
	const other = await open(harness.recipes.stew)
	await expect.element(other.getByText("Weeknight Pantry")).toBeVisible()
	expect(other.getByRole("link", { name: /original/ }).elements()).toHaveLength(0)
})
