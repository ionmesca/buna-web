// Shopping and the Pantry in real Chromium on the fake backend: the screens a person uses, driven
// through the runner like the app drives them, with the acknowledgement host the shell will mount.
import "@/design-system/styles/app.css"
import { Activity, act, type ReactNode, useState } from "react"
import { beforeEach, describe, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { z } from "zod"
import {
	type Ack,
	type ActionDef,
	ActionsProvider,
	createRegistry,
	createRunner,
	defineAction,
	type Runner,
	undoRun,
} from "@/actions"
import { api, BackendProvider, type BackendRuntime, type Id } from "@/backend"
import { realClock } from "@/backend/clock"
import { createFakeBackend, createScriptedChat, type FakeBackend } from "@/backend/fake"
import { createFakeAuth } from "@/backend/fake/fakeAuth"
import { observeConnection } from "@/backend/query"
import { createScreenContext, ScreenContextProvider } from "@/context"
import { AdaptiveMenu, type MenuSection } from "@/design-system/components/AdaptiveMenu"
import { createToaster, showToast, Toaster } from "@/design-system/components/Toast"
import { noteChanged } from "@/lib/just-changed"
import { seedHousehold } from "../../../../fixtures/household"
import {
	type SeededShopping,
	SHARE_TOKEN,
	seedShopping,
} from "../../../../fixtures/household/shopping"
import {
	parseShoppingSearch,
	SharedListScreen,
	ShoppingCount,
	ShoppingScreen,
	type ShoppingSearch,
	shoppingActions,
} from "../index"
import { HeaderControls } from "./Controls"

function Frame({
	title,
	actions,
	options,
	children,
}: {
	title: string
	actions?: ReactNode
	options?: readonly MenuSection[]
	children: ReactNode
}) {
	return (
		<main className="@container/main">
			<header className="flex items-center">
				<h1 className="flex-1">
					{options ? (
						<AdaptiveMenu
							label={title}
							sections={options}
							trigger={<button type="button">{title}</button>}
						/>
					) : (
						title
					)}
				</h1>
				{actions}
			</header>
			{children}
		</main>
	)
}

function runtimeFor(fake: FakeBackend): BackendRuntime {
	return {
		mode: "fake",
		client: fake.client,
		auth: createFakeAuth({
			users: [{ email: "ana@example.com", password: "x", name: "Ana" }],
			signedInAs: "ana@example.com",
		}),
		chat: createScriptedChat(() => {
			throw new Error("no chat here")
		}),
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	}
}

interface MountOptions {
	search?: ShoppingSearch
	seed?: boolean
	latencyMs?: number
	screen?: "list" | "shared"
	/** Runs after the seed, before anything renders. */
	prepare?: (fake: FakeBackend, seeded: SeededShopping | undefined) => void
	/** Other domains' actions the catalogue would carry (open_recipe is the Read page's). */
	actions?: ActionDef[]
	/** The shell's frame; the phone unless a test says otherwise. */
	frame?: "desktop" | "mobile"
}

async function mount(options: MountOptions = {}) {
	const fake = createFakeBackend({ latencyMs: options.latencyMs ?? 0 })
	const household = seedHousehold(fake.db)
	const seeded = options.seed === false ? undefined : seedShopping(fake.db, household)
	options.prepare?.(fake, seeded)
	let runner: Runner
	// A manager per mount, so no toast (or its Undo) outlives the test that raised it.
	const toasts = createToaster()
	const acks = {
		show(ack: Ack) {
			if (ack.kind === "pending") return
			const undo = ack.undo
			showToast(
				{
					message: ack.message,
					actionLabel: undo ? "Undo" : undefined,
					onAction: undo
						? () => void runner.run(undo.name, undo.input, { source: "pointer" })
						: undefined,
				},
				toasts,
			)
		},
	}
	runner = createRunner({
		registry: createRegistry([...shoppingActions, undoRun, ...(options.actions ?? [])]),
		client: fake.client,
		screen: createScreenContext(),
		acks,
	})
	const searches: ShoppingSearch[] = []
	function Screen() {
		const [search, setSearch] = useState<ShoppingSearch>(options.search ?? {})
		const onSearch = (patch: Partial<ShoppingSearch>) =>
			setSearch((current) => {
				const next = parseShoppingSearch({ ...current, ...patch })
				searches.push(next)
				return next
			})
		return (
			<ShoppingScreen
				search={search}
				onSearch={onSearch}
				frame={options.frame ?? "mobile"}
				Frame={Frame}
			/>
		)
	}
	const runtime = runtimeFor(fake)
	const tree = (key: number) => (
		<BackendProvider key={key} runtime={runtime}>
			<ScreenContextProvider store={createScreenContext()}>
				<ActionsProvider runner={runner}>
					{options.screen === "shared" ? <SharedListScreen shareToken={SHARE_TOKEN} /> : <Screen />}
					<output data-testid="count">
						<ShoppingCount />
					</output>
					<Toaster toaster={toasts} />
				</ActionsProvider>
			</ScreenContextProvider>
		</BackendProvider>
	)
	const view = await render(tree(0))
	let generation = 0
	/** A fresh screen over the same backend, as after a reload. */
	const remount = () => view.rerender(tree(++generation))
	return { fake, seeded, searches, remount, unmount: view.unmount }
}

/** The Read page's open_recipe as the catalogue will carry it, recording where it was sent. */
function openRecipeStub(opened: string[]) {
	return defineAction({
		name: "open_recipe",
		title: "Open a recipe",
		description: "Use when the person wants to read a recipe.",
		phase: "shop",
		input: z.object({ recipeId: z.string() }),
		effect: "navigate",
		risk: "read",
		confirm: "none",
		idempotent: "natural",
		load: async () => ({
			default: {
				run: async (_ctx, input) => {
					opened.push(input.recipeId)
					return { ok: true, summary: "" }
				},
			},
		}),
	}) as unknown as ActionDef
}

const PIXEL = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="
const row = (name: string | RegExp) => page.getByRole("button", { name })
/** What the list can do, behind the room's name. */
const openOptions = () => page.getByRole("button", { name: "Shopping", exact: true }).click()
const option = (name: string) =>
	page
		.getByRole("dialog", { name: "Shopping" })
		.getByRole("button", { name: new RegExp(`${name}$`) })
const toast = (message: string) => page.getByRole("listitem", { name: message, exact: true })

beforeEach(() => {
	try {
		window.localStorage.clear()
	} catch {}
})

describe("Groceries", () => {
	test("by aisle, in store-walk order, each section with its count and its door", async () => {
		await mount()
		await expect.element(page.getByRole("heading", { name: "Produce" })).toBeVisible()
		const headings = page
			.getByRole("heading", { level: 2 })
			.elements()
			.map((h) => h.textContent)
		expect(headings.slice(0, 4)).toEqual(["Produce", "Bakery", "Meat", "Seafood"])
		await expect
			.element(page.getByRole("button", { name: "Produce, 0 of 4 checked. Section actions." }))
			.toBeVisible()
		await expect.element(row("Chicken thighs, 800 g")).toHaveAttribute("aria-pressed", "false")
		await expect.element(row("Cod fillets, 500 g")).toHaveAttribute("aria-pressed", "true")
		await expect.element(page.getByTestId("count")).toHaveTextContent("9")
	})

	test("with letters at 150% the amount goes under a name it would cut", async () => {
		await page.viewport(268, 583)
		try {
			await mount()
			await expect.element(row("Chicken thighs, 800 g")).toBeVisible()
			const words = (text: string) => page.getByText(text, { exact: true }).first().element()
			await expect
				.poll(() => words("800 g").getBoundingClientRect().top)
				.toBeGreaterThanOrEqual(words("Chicken thighs").getBoundingClientRect().bottom - 1)
			const name = words("Chicken thighs")
			expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth + 1)
		} finally {
			await page.viewport(414, 896)
		}
	})

	test("a tap checks in place at once, and rapid taps end in the last state", async () => {
		const { fake } = await mount()
		const limes = row("Limes, 4")
		await expect.element(limes).toBeVisible()
		const release = fake.hold()
		await limes.click()
		await expect.element(limes).toHaveAttribute("aria-pressed", "true")
		await limes.click()
		await limes.click()
		release()
		await fake.settle()
		await expect.element(limes).toHaveAttribute("aria-pressed", "true")
		await expect.element(page.getByRole("button", { name: "Clear 4 checked items" })).toBeVisible()
		// Checking never moves a row: Limes is still the first line under Produce.
		expect(page.getByRole("listitem").elements()[0]?.textContent).toContain("Limes")
	})

	test("Clear checked takes the checked lines away and Undo brings them back, still checked", async () => {
		const { fake } = await mount()
		await page.getByRole("button", { name: "Clear 3 checked items" }).click()
		await expect.element(toast("Cleared 3 items")).toBeVisible()
		await expect.element(row(/^Cod fillets/)).not.toBeInTheDocument()
		// The button left with its checks: focus is on the switch over the list, not lost.
		await expect.element(page.getByRole("tab", { name: "Groceries" })).toHaveFocus()
		await page.getByRole("button", { name: "Undo" }).click()
		await fake.settle()
		await expect.element(row("Cod fillets, 500 g")).toHaveAttribute("aria-pressed", "true")
	})

	test("a line Buna just changed lights for a moment, and not again on coming back", async () => {
		const { remount } = await mount()
		await expect.element(row("Limes, 4")).toBeVisible()
		const lit = () => [...document.querySelectorAll("[data-change-highlight][data-state=on]")]
		expect(lit()).toHaveLength(0)
		const id = row("Limes, 4").element().getAttribute("data-line") ?? ""
		noteChanged([id])
		await expect
			.poll(() => lit().map((wash) => wash.parentElement?.textContent))
			.toEqual(["Limes4"])
		await expect.poll(() => lit().length, { timeout: 4000 }).toBe(0)
		await remount()
		await expect.element(row("Limes, 4")).toBeVisible()
		expect(lit()).toHaveLength(0)
	})

	test("on the desktop each line has its ⋯, and focus goes on to the next line's", async () => {
		await page.viewport(1280, 800)
		try {
			await mount({ frame: "desktop" })
			const more = (name: string) => page.getByRole("button", { name: `More for ${name}` })
			;(more("Limes").element() as HTMLElement).focus()
			await userEvent.keyboard("{Enter}")
			await expect.element(page.getByRole("menuitem", { name: "Remove" })).toHaveFocus()
			await userEvent.keyboard("{Enter}")
			await expect.element(row("Limes, 4")).not.toBeInTheDocument()
			await expect
				.poll(() => document.activeElement?.getAttribute("aria-label"))
				.toMatch(/^More for /)
		} finally {
			await page.viewport(414, 896)
		}
	})

	test("one line goes from its menu, and Undo returns it", async () => {
		await mount()
		await row("Corn tortillas, 8").click({ button: "right" })
		await page.getByRole("menuitem", { name: "Remove" }).click()
		await expect.element(row("Corn tortillas, 8")).not.toBeInTheDocument()
		await expect.element(toast("Removed Corn tortillas")).toBeVisible()
		await page.getByRole("button", { name: "Undo" }).click()
		await expect.element(row("Corn tortillas, 8")).toBeVisible()
	})

	test("the section ring opens named actions; Mark all checked checks only that section", async () => {
		await mount()
		await page.getByRole("button", { name: "Produce, 0 of 4 checked. Section actions." }).click()
		const drawer = page.getByRole("dialog", { name: "Produce" })
		await expect.element(drawer).toBeVisible()
		await expect
			.element(drawer.getByRole("button", { name: "Uncheck all" }))
			.not.toBeInTheDocument()
		await drawer.getByRole("button", { name: "Mark all checked" }).click()
		await expect
			.element(page.getByRole("button", { name: "Produce, 4 of 4 checked. Section actions." }))
			.toBeVisible()
		await expect.element(row("Chicken thighs, 800 g")).toHaveAttribute("aria-pressed", "false")
	})

	test("By recipe: a shared line stays when its section is removed, and the confirm says why", async () => {
		await mount({ search: { group: "recipe" } })
		await expect
			.element(page.getByRole("heading", { name: "Fish tacos with lime slaw" }))
			.toBeVisible()
		const chicken = page.getByRole("button", { name: /^Lemon herb chicken, / })
		await chicken.click()
		const drawer = page.getByRole("dialog")
		// No open_recipe in this catalogue, so no View recipe that would go nowhere.
		await expect.element(drawer.getByRole("button", { name: "Remove all items" })).toBeVisible()
		await expect
			.element(drawer.getByRole("button", { name: "View recipe" }))
			.not.toBeInTheDocument()
		await drawer.getByRole("button", { name: "Remove all items" }).click()
		await expect.element(page.getByRole("alertdialog", { name: "Remove all items?" })).toBeVisible()
		await expect
			.element(page.getByText("2 items are also needed for another meal, so they stay."))
			.toBeVisible()
		await page.getByRole("button", { name: "Remove 1 item" }).click()
		await expect
			.element(page.getByRole("button", { name: "Chicken thighs, 800 g" }))
			.not.toBeInTheDocument()
		// The section stays: Limes and Garlic are still needed for it, and for another meal.
		await expect.element(page.getByRole("heading", { name: "Lemon herb chicken" })).toBeVisible()
		await expect.element(row(/^Limes/).first()).toBeVisible()
	})

	test("View recipe opens the section's recipe once the catalogue can", async () => {
		const opened: string[] = []
		await mount({ search: { group: "recipe" }, actions: [openRecipeStub(opened)] })
		await page.getByRole("button", { name: /^Lemon herb chicken, / }).click()
		await page.getByRole("dialog").getByRole("button", { name: "View recipe" }).click()
		await expect.poll(() => opened).toEqual(["recipes_lemon_chicken"])
		await expect.element(page.getByRole("dialog")).not.toBeInTheDocument()
	})

	test("a regroup under an open section drawer retires its verbs", async () => {
		const { fake, seeded } = await mount()
		await page.getByRole("button", { name: "Produce, 0 of 4 checked. Section actions." }).click()
		await expect
			.element(page.getByRole("dialog").getByRole("button", { name: "Mark all checked" }))
			.toBeVisible()
		await fake.client.mutation(api.shoppingLists.updateList, {
			listId: seeded?.listId as Id<"shoppingLists">,
			layoutConfig: { groupBy: "recipe" },
		})
		await expect.element(page.getByText("This section isn't on your list any more.")).toBeVisible()
		await expect
			.element(page.getByRole("button", { name: "Mark all checked" }))
			.not.toBeInTheDocument()
	})

	test("the grouping switch writes the URL and regroups", async () => {
		const { searches } = await mount()
		await openOptions()
		await expect.element(option("Aisle")).toHaveAttribute("aria-pressed", "true")
		await option("Recipe").click()
		await expect.element(page.getByRole("heading", { name: "Added by you" })).toBeVisible()
		expect(searches.at(-1)).toEqual({ group: "recipe" })
	})

	test("Add item from the + tile's sheet lands the line and offers Undo", async () => {
		const { searches } = await mount({ search: { sheet: "add-item" } })
		const field = page.getByRole("textbox", { name: "Item" })
		await expect.element(field).toHaveFocus()
		await userEvent.type(field, "Oat milk{Enter}")
		expect(searches.at(-1)).toEqual({})
		await expect.element(row("Oat milk")).toBeVisible()
		await expect.element(toast("Added Oat milk")).toBeVisible()
	})
})

describe("Already in your pantry", () => {
	test("a Pantry aisle on the list keeps its own place when the line above it goes", async () => {
		await mount()
		await expect
			.element(page.getByRole("region", { name: "Already in your pantry" }))
			.toBeInTheDocument()
		const heading = page.getByRole("heading", { name: "Pantry", exact: true })
		await row("Greek yoghurt, 250 g").click({ button: "right" })
		await page.getByRole("menuitem", { name: "Remove" }).click()
		const slides = () =>
			(heading.element().closest("[data-list-item]")?.getAnimations() ?? []).flatMap(
				(motion) => (motion.effect as KeyframeEffect).getKeyframes()[0]?.transform ?? [],
			)
		await expect.poll(slides).toHaveLength(1)
		// Up over the one section that went, never in from where the panel stands.
		const { m41: x, m42: y } = new DOMMatrixReadOnly(String(slides()[0]))
		expect(x).toBe(0)
		expect(y).toBeGreaterThan(0)
		expect(y).toBeLessThan(170)
	})

	test("a chip moves the staple to the list at once, and Undo puts it back", async () => {
		const { fake } = await mount()
		const panel = page.getByRole("region", { name: "Already in your pantry" })
		await expect.element(panel).toBeVisible()
		await panel.getByRole("button", { name: "Olive oil" }).click()
		await expect.element(panel.getByRole("button", { name: "Olive oil" })).not.toBeInTheDocument()
		await expect.element(toast("Moved Olive oil to list")).toBeVisible()
		// The list row (it carries aria-pressed), not the chip of the same name.
		const line = () => document.querySelector('[aria-pressed][aria-label="Olive oil"]')
		await expect.poll(line).not.toBeNull()
		await page.getByRole("button", { name: "Undo" }).click()
		await fake.settle()
		await expect.element(panel.getByRole("button", { name: "Olive oil" })).toBeVisible()
		await expect.poll(line).toBeNull()
	})

	test("each staple shows its photo, or its aisle without one", async () => {
		await mount({
			prepare: (fake) => {
				const oil = fake.db.all("pantryItems").find((item) => item.name === "Olive oil")
				if (oil) fake.db.patch(oil._id, { imageUrl: PIXEL })
			},
		})
		const panel = page.getByRole("region", { name: "Already in your pantry" })
		await expect.element(panel).toBeVisible()
		const chip = (name: string) => panel.getByRole("button", { name }).element()
		expect(chip("Olive oil").querySelector("img")?.src).toBe(PIXEL)
		expect(chip("Sea salt").querySelector("img")).toBeNull()
		expect(panel.element().querySelector("[data-still-life=canisters]")).not.toBeNull()
	})

	test("under an empty list, whose bag already stands there, it shows no picture", async () => {
		await mount({
			prepare: (fake) => {
				for (const line of fake.db.all("shoppingItems"))
					fake.db.patch(line._id, { archivedAt: Date.now() })
			},
		})
		await expect.element(page.getByText("Nothing to buy")).toBeVisible()
		const panel = page.getByRole("region", { name: "Already in your pantry" })
		await expect.element(panel).toBeVisible()
		expect(panel.element().querySelector("[data-still-life]")).toBeNull()
	})

	test("beside the list, the last staple leaves without the list growing wider", async () => {
		await page.viewport(1280, 800)
		await mount({
			frame: "desktop",
			prepare: (fake) => {
				for (const item of fake.db.all("pantryItems"))
					if (item.name !== "Olive oil") fake.db.patch(item._id, { excluded: false })
			},
		})
		const panel = page.getByRole("region", { name: "Already in your pantry" })
		await expect.element(panel).toBeVisible()
		const width = () =>
			page.getByRole("heading", { name: "Produce" }).element().closest("[data-list-motion]")
				?.clientWidth
		const before = width()
		expect(before).toBeLessThan(1000)
		await panel.getByRole("button", { name: "Olive oil" }).click()
		await expect.element(panel).not.toBeInTheDocument()
		expect(width()).toBe(before)
	})

	test("dismissed, it stays away for the same staples", async () => {
		const { remount } = await mount()
		await page.getByRole("button", { name: "Dismiss pantry notice" }).click()
		await expect
			.element(page.getByRole("region", { name: "Already in your pantry" }))
			.not.toBeInTheDocument()
		await remount()
		await expect.element(page.getByRole("heading", { name: "Produce" })).toBeVisible()
		await expect
			.element(page.getByRole("region", { name: "Already in your pantry" }))
			.not.toBeInTheDocument()
	})
})

describe("Pantry", () => {
	test("its header carries neither Share nor options: both belong to the grocery list", async () => {
		await mount()
		await expect.element(page.getByRole("button", { name: "Share list" })).toBeVisible()
		await expect.element(page.getByRole("button", { name: "Shopping", exact: true })).toBeVisible()
		await page.getByRole("tab", { name: "Pantry" }).click()
		await expect.element(page.getByRole("heading", { name: "Staples" })).toBeVisible()
		await expect.element(page.getByRole("button", { name: "Share list" })).not.toBeInTheDocument()
		await expect
			.element(page.getByRole("button", { name: "Shopping", exact: true }))
			.not.toBeInTheDocument()
		await expect
			.element(page.getByRole("group", { name: "Shopping actions" }))
			.not.toBeInTheDocument()
	})

	test("its tab opens on what it holds, which was asked for with the list", async () => {
		await mount({ latencyMs: 300 })
		await expect.element(page.getByRole("button", { name: "Share list" })).toBeVisible()
		const tab = page.getByRole("tab", { name: "Pantry" })
		await act(() => (tab.element() as HTMLElement).click())
		expect(page.getByRole("heading", { name: "Staples" }).elements()).toHaveLength(1)
	})

	test("a pantry that failed to load behind the list is asked for again as its tab opens", async () => {
		const { fake } = await mount({
			prepare: (fake) => fake.failQuery("pantryItems:listItems", new Error("Network went away")),
		})
		await expect.element(page.getByRole("button", { name: "Share list" })).toBeVisible()
		fake.failQuery("pantryItems:listItems", undefined)
		await page.getByRole("tab", { name: "Pantry" }).click()
		await expect.element(page.getByRole("heading", { name: "Staples" })).toBeVisible()
	})

	test("on the desktop a row's menu drops from its end, under the ⋯ that says it opens one", async () => {
		await page.viewport(1280, 800)
		try {
			await mount({ search: { tab: "pantry" }, frame: "desktop" })
			const honey = page.getByRole("button", { name: /^Honey, / })
			await honey.click()
			const menu = page.getByRole("menu")
			await expect.element(menu.getByRole("menuitem", { name: "Mark as staple" })).toBeVisible()
			const rowBox = honey.element().getBoundingClientRect()
			const menuBox = menu.element().getBoundingClientRect()
			expect(rowBox.right - menuBox.right).toBeLessThan(24)
			expect(menuBox.top).toBeGreaterThanOrEqual(rowBox.bottom)
			await userEvent.keyboard("{Escape}")
			await expect.element(menu).not.toBeInTheDocument()
			// A right-click opens the same rows, at the pointer.
			await honey.click({ button: "right", position: { x: 40, y: 20 } })
			await expect.element(menu.getByRole("menuitem", { name: "Mark as staple" })).toBeVisible()
			expect(menu.element().getBoundingClientRect().left - rowBox.left).toBeLessThan(80)
		} finally {
			await page.viewport(414, 896)
		}
	})

	test("Staples and Usually have, and a row's menu re-grades it", async () => {
		await mount({ search: { tab: "pantry" } })
		await expect.element(page.getByRole("heading", { name: "Staples" })).toBeVisible()
		await expect.element(page.getByRole("heading", { name: "Usually have" })).toBeVisible()
		await page.getByRole("button", { name: /^Honey, / }).click()
		await page.getByRole("button", { name: "Mark as staple" }).click()
		const staples = page.getByRole("region", { name: "Staples" })
		await expect.element(staples.getByRole("button", { name: /^Honey, / })).toBeVisible()
	})
})

describe("states", () => {
	test("loading shows the rows' shape after the grace and claims no count", async () => {
		await mount({ latencyMs: 1500 })
		await expect
			.element(page.getByRole("status", { name: "Loading your list…" }))
			.toBeInTheDocument()
		expect(document.querySelector("[data-skeleton]")).toBeNull()
		await expect.poll(() => document.querySelector("[data-skeleton]")).not.toBeNull()
		await expect.element(page.getByRole("button", { name: /^Clear/ })).not.toBeInTheDocument()
		expect(page.getByTestId("count").element().textContent).toBe("")
	})

	test("a failed load says so in native words and Retry recovers", async () => {
		const { fake: live } = await mount({
			prepare: (fake) =>
				fake.failQuery("shoppingLists:getActiveListByHousehold", new Error("server exploded")),
		})
		await expect.element(page.getByText("Couldn't load your list")).toBeVisible()
		live.failQuery("shoppingLists:getActiveListByHousehold", undefined)
		await page.getByRole("button", { name: "Retry" }).click()
		await expect.element(page.getByRole("heading", { name: "Produce" })).toBeVisible()
	})

	test("an empty list teaches the agent's role", async () => {
		await mount({ seed: false })
		await expect.element(page.getByText("Nothing to buy")).toBeVisible()
		await expect.element(page.getByText("Your planned meals fill this.")).toBeVisible()
		// Nothing to group or measure: neither is offered, on a phone or beside the tabs.
		for (const name of [/^Shopping$/, /^Group by/, /^Units/])
			await expect.element(page.getByRole("button", { name })).not.toBeInTheDocument()
	})

	test("a list that stopped keeping up says when", async () => {
		await mount({
			prepare: (fake, seeded) =>
				fake.db.patch(seeded?.listId ?? "", { syncStaleSince: Date.now() - 2 * 3_600_000 }),
		})
		await expect.element(page.getByText("This list stopped updating 2 hours ago.")).toBeVisible()
	})
})

describe("the shared list", () => {
	test("reads the list behind the link, and a guest ticks it for everyone", async () => {
		const { fake } = await mount({ screen: "shared" })
		await expect.element(page.getByRole("heading", { name: "Shopping list" })).toBeVisible()
		await expect.element(page.getByRole("heading", { name: "Produce" })).toBeVisible()
		await expect.element(page.getByText(/^Cod fillets/)).toBeVisible()
		const garlic = page.getByRole("button", { name: /^Garlic/ })
		await garlic.click()
		await expect.element(garlic).toHaveAttribute("aria-pressed", "true")
		const onList = () => fake.db.all("shoppingItems").find((item) => item.name === "Garlic")
		await expect.poll(() => onList()?.checked).toBe(true)
		await garlic.click()
		await expect.element(garlic).toHaveAttribute("aria-pressed", "false")
		// Ticking is all there is: no removing, no adding, no menus.
		for (const button of document.querySelectorAll("main button"))
			expect(button.hasAttribute("aria-pressed")).toBe(true)
	})
})

test("on the desktop the units control names its lens in words", async () => {
	await mount({ frame: "desktop" })
	await expect
		.element(page.getByRole("button", { name: "Units: Metric" }))
		.toHaveTextContent("Metric")
})

// Last in the file: the lens is one store per device (Measure), so it outlives a single test.
test("the units drawer switches this device's lens, and amounts convert where they honestly can", async () => {
	await mount()
	// Until somebody picks, the lens follows the household, and a household reads as metric by default.
	await openOptions()
	await expect.element(option("Metric")).toHaveAttribute("aria-pressed", "true")
	await expect.element(page.getByText("Spoons stay spoons.")).toBeVisible()
	await option("US").click()
	await expect.element(row("Chicken thighs, 1.8 lb")).toBeVisible()
	await expect.element(row("Black beans, 2 tins")).toBeVisible()
})

test("Share pressed before the link is known, then the room left, does not share on the way back", async () => {
	const shared: unknown[] = []
	Object.defineProperty(navigator, "share", {
		configurable: true,
		value: async (what: ShareData) => void shared.push(what.url),
	})
	const header = (mode: "visible" | "hidden", url?: string) => (
		<Activity mode={mode}>
			<HeaderControls
				frame="mobile"
				tab="groceries"
				shareUrl={url}
				filled
				lens="metric"
				onLens={() => {}}
			/>
		</Activity>
	)
	try {
		const view = await render(header("visible"))
		await page.getByRole("button", { name: "Share list" }).click()
		await view.rerender(header("hidden"))
		await view.rerender(header("visible", "https://example.com/list"))
		await new Promise((resolve) => setTimeout(resolve, 200))
		expect(shared).toEqual([])
		await page.getByRole("button", { name: "Share list" }).click()
		expect(shared).toEqual(["https://example.com/list"])
	} finally {
		Reflect.deleteProperty(navigator, "share")
	}
})

test("Share pressed before the link is known shares it as soon as it comes", async () => {
	localStorage.clear()
	const first = await mount()
	const button = page.getByRole("button", { name: "Share list" })
	await expect.element(page.getByRole("heading", { name: "Produce" })).toBeVisible()
	await expect
		.poll(() => Object.keys(localStorage).some((key) => key.includes("getActiveListByHousehold")))
		.toBe(true)
	await first.unmount()

	const shared: Array<string | undefined> = []
	Object.defineProperty(navigator, "share", {
		configurable: true,
		value: async (what: ShareData) => void shared.push(what.url),
	})
	try {
		await mount({ latencyMs: 700 })
		await button.click()
		expect(shared).toEqual([])
		await expect.poll(() => shared).toEqual([expect.stringContaining(SHARE_TOKEN)])
	} finally {
		Reflect.deleteProperty(navigator, "share")
	}
})
