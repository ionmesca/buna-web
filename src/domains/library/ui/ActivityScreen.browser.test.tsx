// Activity on the fake backend: whose line it is, Undo in place, the tabs, and older pages.
import "@/design-system/styles/app.css"
import { type ReactNode, useState } from "react"
import { expect, test, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { api } from "@/backend"
import { tellActivity } from "@/backend/fake/handlers/library-activity"
import { createLibraryApp, type LibraryApp } from "../../../../fixtures/household/library-app"
import type { ActivityTab } from "../activity"
import { readCollections } from "../reads"
import { ActivityScreen, type ActivityScreenProps } from "./ActivityScreen"

const LIBRARY = { href: "/library", action: "go_library", label: "Library" }

const Frame = ({
	title,
	tabs,
	children,
}: {
	title: string
	tabs?: ReactNode
	children: ReactNode
}) => (
	<main>
		<h1 className="text-title">{title}</h1>
		{tabs}
		{children}
	</main>
)

function Page({ beside }: Pick<ActivityScreenProps, "beside">) {
	const [tab, setTab] = useState<ActivityTab>()
	return <ActivityScreen {...{ Frame, back: LIBRARY, tab, onTab: setTab, beside }} />
}

const open = (app: LibraryApp, beside?: ActivityScreenProps["beside"]) =>
	render(
		<app.Providers>
			<Page beside={beside} />
		</app.Providers>,
	)

const line = (screen: Awaited<ReturnType<typeof open>>, words: string | RegExp) =>
	screen.getByRole("listitem").filter({ hasText: words })

/** What the backend answers instead, a page for each cursor. */
const answering = (pages: Record<string, { items: object[]; hasMore: boolean; cursor?: string }>) =>
	createLibraryApp({
		handlers: { "activityEvents:list": (_, args: { cursor?: string }) => pages[args.cursor ?? ""] },
	})
const told = (id: string, kind: "member" | "app", ago = 1) => ({
	...{
		id,
		at: Date.now() - ago * 86_400_000,
		who: { kind, name: kind === "app" ? "Claude" : "Ana" },
	},
	...{ what: "listed", count: 1, dishes: [], names: [id] },
})

test("each line says who, what and why", async () => {
	const screen = await open(createLibraryApp())
	await expect.element(line(screen, "You added Miso salmon to Weeknight favourites")).toBeVisible()
	const buna = line(screen, "Buna added Shakshuka to Want to Try")
	await expect.element(buna.getByText(/You asked for more vegetarian dinners/)).toBeVisible()
	await expect.element(line(screen, "Chris deleted the collection Sunday roasts")).toBeVisible()
	await expect.element(line(screen, "cooked Red lentil dal")).toBeVisible()
})

test("an agent goes by its logo where its site is proven, else by a face of its own", async () => {
	const by = (id: string, name: string, provenHost?: string) => ({
		...told(id, "app"),
		who: { kind: "app", name, provenHost },
	})
	const items = [by("Rice", "Claude", "claude.ai"), by("Salt", "Claude"), by("Oats", "Claude")]
	const screen = await open(answering({ "": { items, hasMore: false } }))
	const picture = (words: string) =>
		line(screen, words).element().querySelector("img")?.getAttribute("src")
	await expect.element(line(screen, "Claude put Rice on the list")).toBeVisible()
	expect(picture("Rice")).toMatch(/\/claude\.webp$/)
	// The same name without proof is a line of its own, not one more thing the real one did.
	await expect.element(line(screen, "Claude put Salt and Oats on the list")).toBeVisible()
	expect(picture("Salt")).toMatch(/\/face-\w+\.webp$/)
})

test("somebody without a photo goes by their animal, not by a letter", async () => {
	const screen = await open(createLibraryApp())
	const chris = line(screen, "Chris deleted the collection Sunday roasts")
	await expect.element(chris).toBeVisible()
	await expect
		.poll(() => chris.element().querySelector("img")?.getAttribute("src"))
		.toBe("/art/people/pig.webp")
})

test("Undo puts it back, says so in the line, and the keyboard stays there", async () => {
	// With a moment on the way, as a real one has.
	const app = createLibraryApp({ latencyMs: 120 })
	const screen = await open(app)
	const roasts = line(screen, "Chris deleted the collection Sunday roasts")
	const undo = screen.getByRole("button", {
		name: "Undo: Chris deleted the collection Sunday roasts",
	})
	await expect.element(undo).toBeVisible()
	;(undo.element() as HTMLElement).focus()
	await userEvent.keyboard("{Enter}")
	await expect.element(roasts.getByText(/Undone/)).toBeVisible()
	await expect.element(undo).not.toBeInTheDocument()
	const names = readCollections(await app.fake.client.query(api.collections.list, {}))
	expect(names.map(({ name }) => name)).toContain("Sunday roasts")
	await expect.poll(() => document.activeElement).toBe(roasts.element())
})

test("one dish opens from anywhere on its line; of several, each picture opens its own", async () => {
	const app = createLibraryApp()
	const { recipes } = app.library ?? { recipes: {} as Record<string, string> }
	const dishes = ["Shakshuka", "Red lentil dal"].map((title) => ({ recipeId: recipes[title] }))
	for (const { recipeId } of dishes)
		app.fake.db.patch(String(recipeId), { imageUrl: "/brand/apple-touch-icon.png" })
	tellActivity(
		{ db: app.fake.db, now: () => Date.now() } as Parameters<typeof tellActivity>[0],
		{ what: "planned", dishes, count: 2 },
		{ runId: "r1" },
		{ kind: "app", name: "Claude" },
	)
	const onRead = vi.fn()
	const screen = await open(app, { reading: recipes.Shakshuka, onRead })
	const planned = line(screen, "Claude planned Shakshuka and Red lentil dal")
	await planned.getByRole("link", { name: "Red lentil dal" }).click()
	expect(onRead).toHaveBeenLastCalledWith(recipes["Red lentil dal"])
	await expect
		.element(planned.getByRole("link", { name: "Shakshuka" }))
		.toHaveAttribute("aria-current", "true")
	await line(screen, "cooked Red lentil dal").click({ position: { x: 12, y: 12 } })
	expect(onRead).toHaveBeenCalledTimes(2)
})

test("the picture on a line of one dish opens it too", async () => {
	const dish = { recipeId: "r1", title: "Fish tacos", thumbUrl: "/brand/apple-touch-icon.png" }
	const event = { ...told("e1", "app"), what: "planned", dishes: [dish], names: [] }
	const onRead = vi.fn()
	const screen = await open(answering({ "": { items: [event], hasMore: false } }), {
		reading: undefined,
		onRead,
	})
	const planned = line(screen, "Claude planned Fish tacos")
	await expect.element(planned).toBeVisible()
	const row = planned.element().getBoundingClientRect()
	const picture = planned.element().querySelector("img[src*=touch]")?.getBoundingClientRect()
	if (!picture) throw new Error("No picture on the line")
	await planned.click({
		position: {
			x: picture.left - row.left + picture.width / 2,
			y: picture.top - row.top + picture.height / 2,
		},
	})
	expect(onRead).toHaveBeenLastCalledWith("r1")
})

test("a recipe planned for two evenings has one picture", async () => {
	const dish = { recipeId: "r1", title: "Fish tacos", thumbUrl: "/brand/apple-touch-icon.png" }
	const event = { ...told("e1", "app"), what: "planned", count: 2, dishes: [dish, dish], names: [] }
	const screen = await open(answering({ "": { items: [event], hasMore: false } }))
	const planned = line(screen, "Claude planned 2 meals")
	await expect.element(planned.getByRole("link", { name: "Fish tacos" })).toBeVisible()
	expect(planned.getByRole("link").elements()).toHaveLength(1)
})

test("People and Agents each show their own, and say so when there is nothing", async () => {
	const app = answering({ "": { items: [told("Limes", "member")], hasMore: false } })
	const screen = await open(app)
	await expect.element(line(screen, "put Limes on the list")).toBeVisible()
	await screen.getByRole("tab", { name: "Agents" }).click()
	await expect.element(screen.getByText("Nothing from agents yet")).toBeVisible()
	await screen.getByRole("tab", { name: "People" }).click()
	await expect.element(line(screen, "put Limes on the list")).toBeVisible()
})

test("Load more by keyboard keeps the focus while it loads", async () => {
	const app = createLibraryApp({
		latencyMs: 120,
		handlers: {
			"activityEvents:list": (_, { cursor }: { cursor?: string }) => ({
				...{ items: [told(`Limes ${cursor ?? 0}`, "member")], hasMore: true },
				cursor: String(Number(cursor ?? 0) + 1),
			}),
		},
	})
	const screen = await open(app)
	const more = screen.getByRole("button", { name: "Load more" })
	await expect.element(more).toBeVisible()
	;(more.element() as HTMLElement).focus()
	await userEvent.keyboard("{Enter}")
	await expect.element(line(screen, "Limes 1")).toBeVisible()
	expect(document.activeElement).toBe(more.element())
})

test("a page without a line for the tab loads on by itself, and Load more reaches the rest", async () => {
	const app = answering({
		"": { items: [], hasMore: true, cursor: "1" },
		1: { items: [told("Limes", "member")], hasMore: true, cursor: "2" },
		2: { items: [told("Rice", "member", 2)], hasMore: true, cursor: "3" },
		3: { items: [told("Oat milk", "app", 3)], hasMore: false },
	})
	const screen = await open(app)
	await expect.element(line(screen, "Ana put Limes on the list")).toBeVisible()
	await expect.element(line(screen, "Rice")).not.toBeInTheDocument()
	await screen.getByRole("tab", { name: "Agents" }).click()
	await expect.element(line(screen, "Claude put Oat milk on the list")).toBeVisible()
	await expect.element(screen.getByRole("button", { name: "Load more" })).not.toBeInTheDocument()
})

test("a phone has the tabs under its title, and a target for a thumb", async () => {
	await page.viewport(390, 800)
	const screen = await open(createLibraryApp())
	const undo = screen.getByRole("button", { name: /^Undo: Chris/ })
	await expect.element(undo).toBeVisible()
	expect(document.documentElement.scrollWidth).toBe(390)
	await expect.element(screen.getByRole("tablist", { name: "Activity views" })).toBeVisible()
})
