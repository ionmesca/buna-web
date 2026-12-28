// A collection's page, the Imports page and Activity on the fake backend: members past the Library's first
// page, Add recipes on the desktop, rename, delete with its question and Undo, the shelves the
// Library keeps, an import stopped and one tried again, and the empty page's import door.
import "@/design-system/styles/app.css"
import { RouterProvider } from "@tanstack/react-router"
import type { ReactNode } from "react"
import { describe, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { api } from "@/backend"
import { fakeHandlers } from "@/backend/fake"
import {
	createLibraryApp,
	createLibraryImportsRouter,
} from "../../../../fixtures/household/library-app"
import { readCollections } from "../reads"
import { ActivityScreen } from "./ActivityScreen"
import { CollectionScreen } from "./CollectionScreen"
import { ImportsScreen } from "./ImportsScreen"

const LIBRARY = { href: "/library", action: "go_library", label: "Library" }

function Frame({
	title,
	badge,
	actions,
	children,
}: {
	title: string
	badge?: ReactNode
	actions?: ReactNode
	children: ReactNode
}) {
	return (
		<main>
			<header className="flex items-center gap-sm px-lg">
				<h1 className="flex-1 text-title">{title}</h1>
				{badge}
				{actions}
			</header>
			{children}
		</main>
	)
}

describe("collection page", () => {
	test("a collection holding a recipe past the Library's first page shows it", async () => {
		const app = createLibraryApp({ extra: 60 })
		const weeknight = app.library?.collections.weeknight ?? ""
		await app.runner.run(
			"file_recipes",
			{ collectionId: weeknight, recipeIds: [app.library?.recipes["Family recipe 1"]] },
			{ source: "test" },
		)
		const screen = await render(
			<app.Providers>
				<CollectionScreen collectionId={weeknight} Frame={Frame} />
			</app.Providers>,
		)
		await expect
			.element(screen.getByRole("heading", { name: "Weeknight favourites" }))
			.toBeVisible()
		await expect.element(screen.getByText("5 recipes")).toBeVisible()
		await expect.element(screen.getByRole("link", { name: /Family recipe 1/ })).toBeVisible()
	})

	test("on the desktop, a long picker scrolls to its last row and files it into the collection", async () => {
		await page.viewport(1440, 800)
		try {
			const app = createLibraryApp({ extra: 60 })
			const weeknight = app.library?.collections.weeknight ?? ""
			const count = async () =>
				readCollections(await app.fake.client.query(api.collections.list, {})).find(
					(c) => c.id === weeknight,
				)?.recipeIds.length
			const before = await count()
			const screen = await render(
				<app.Providers>
					<CollectionScreen collectionId={weeknight} Frame={Frame} />
				</app.Providers>,
			)
			await screen.getByRole("button", { name: "Add recipes" }).click()
			const row = screen
				.getByRole("dialog", { name: "Add recipes" })
				.getByRole("button", { name: /^Family recipe 1\b/ })
			await expect.element(row).toHaveAttribute("aria-pressed", "false")
			const dialog = screen.getByRole("dialog", { name: "Add recipes" })
			expect(dialog.getByRole("button").last().element()).toBe(row.element())
			const body = dialog.element().querySelector('[data-slot="drawer-body"]')
			if (!(body instanceof HTMLElement)) throw new Error("The picker has a scroll body")
			body.scrollTop = body.scrollHeight
			// A DOM row can exist below a clipped card. It must actually receive a pointer here.
			await expect
				.poll(() => {
					const rect = row.element().getBoundingClientRect()
					return row
						.element()
						.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2))
				})
				.toBe(true)
			await row.click()
			await expect.poll(count).toBe((before ?? 0) + 1)
			await expect.element(row).toHaveAttribute("aria-pressed", "true")
		} finally {
			await page.viewport(414, 896)
		}
	})

	test("the picker retries a failed later page after an archived-only first page", async () => {
		await page.viewport(1440, 800)
		try {
			let failLater = true
			const app = createLibraryApp({
				extra: 60,
				handlers: {
					"recipes:cards": (ctx, args: { cursor?: string }) => {
						if (args.cursor && failLater) throw new Error("Later page unavailable")
						return fakeHandlers["recipes:cards"]?.(ctx, args as never)
					},
				},
			})
			// Exactly the newest page is archived. Older, selectable recipes still exist.
			const newest = app.fake.db.all("recipes").sort((a, b) => b._creationTime - a._creationTime)
			for (const recipe of newest.slice(0, 48))
				app.fake.db.patch(recipe._id, { deletedAt: Date.now() })
			const screen = await render(
				<app.Providers>
					<CollectionScreen collectionId={app.library?.collections.weeknight ?? ""} Frame={Frame} />
				</app.Providers>,
			)
			await screen.getByRole("button", { name: "Add recipes" }).click()
			const picker = screen.getByRole("dialog", { name: "Add recipes" })
			await expect.element(picker.getByRole("button", { name: "Retry" })).toBeVisible()
			await expect.element(picker.getByText("Couldn't load the rest of your library")).toBeVisible()
			await expect.element(picker.getByText("No recipes yet")).not.toBeInTheDocument()
			failLater = false
			await picker.getByRole("button", { name: "Retry" }).click()
			await expect
				.element(picker.getByRole("button", { name: /^Family recipe 1\b/ }))
				.toBeInTheDocument()
			await expect.element(picker.getByRole("button", { name: "Retry" })).not.toBeInTheDocument()
		} finally {
			await page.viewport(414, 896)
		}
	})

	test("rename, then delete with its question; Undo brings it back", async () => {
		const app = createLibraryApp()
		const weeknight = app.library?.collections.weeknight ?? ""
		const screen = await render(
			<app.Providers>
				<CollectionScreen collectionId={weeknight} Frame={Frame} />
			</app.Providers>,
		)
		await screen.getByRole("button", { name: "Collection actions" }).click()
		await screen.getByRole("dialog").getByRole("button", { name: "Rename" }).click()
		await userEvent.fill(screen.getByLabelText("Name"), "Fast dinners")
		await screen
			.getByRole("dialog", { name: "Rename collection" })
			.getByRole("button", { name: "Rename" })
			.click()
		await expect.element(screen.getByRole("heading", { name: "Fast dinners" })).toBeVisible()
		// Cards already drawn follow the new name.
		await screen
			.getByRole("button", { name: /^Recipe actions, / })
			.first()
			.click()
		await expect
			.element(screen.getByRole("dialog").getByRole("button", { name: "Remove from Fast dinners" }))
			.toBeVisible()
		await userEvent.keyboard("{Escape}")
		await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument()

		await screen.getByRole("button", { name: "Collection actions" }).click()
		await screen.getByRole("dialog").getByRole("button", { name: "Delete" }).click()
		await expect.element(screen.getByText("Delete Fast dinners?")).toBeVisible()
		await screen.getByRole("button", { name: "Delete collection" }).click()
		await expect
			.element(screen.getByRole("listitem", { name: "Deleted Fast dinners" }))
			.toBeVisible()
		expect(app.navigations).toContain("/library")
		await screen.getByRole("button", { name: "Undo" }).click()
		await expect
			.poll(async () =>
				readCollections(await app.fake.client.query(api.collections.list, {})).map((c) => c.name),
			)
			.toContain("Fast dinners")
	})

	test("Archived offers Restore and Delete forever; Cooked shows its empty words when empty", async () => {
		const app = createLibraryApp()
		const screen = await render(
			<app.Providers>
				<CollectionScreen collectionId="archived" Frame={Frame} />
			</app.Providers>,
		)
		await expect.element(screen.getByRole("heading", { name: "Archived" })).toBeVisible()
		await expect
			.element(screen.getByRole("button", { name: "Collection actions" }))
			.not.toBeInTheDocument()
		await screen.getByRole("button", { name: "Recipe actions, Old-school lasagne" }).click()
		await screen
			.getByRole("dialog", { name: "Recipe actions, Old-school lasagne" })
			.getByRole("button", { name: "Delete forever" })
			.click()
		expect(app.confirms).toEqual(["destroy_recipe"])
		await expect.element(screen.getByText("Nothing archived")).toBeVisible()
	})
})

describe("collection page when collections fail to load", () => {
	test("says so with Retry instead of calling the collection gone", async () => {
		const app = createLibraryApp()
		const weeknight = app.library?.collections.weeknight ?? ""
		app.fake.failQuery("collections:list", new Error("network"))
		const screen = await render(
			<app.Providers>
				<CollectionScreen collectionId={weeknight} Frame={Frame} />
			</app.Providers>,
		)
		await expect.element(screen.getByText("Couldn't load this collection")).toBeVisible()
		await expect.element(screen.getByText("This collection isn't here")).not.toBeInTheDocument()
		app.fake.failQuery("collections:list", undefined)
		await screen.getByRole("button", { name: "Retry" }).click()
		await expect
			.element(screen.getByRole("heading", { name: "Weeknight favourites" }))
			.toBeVisible()
	})
})

describe("imports page", () => {
	test("groups by who owes the next move; stop one, try a failed one again, remove one", async () => {
		const app = createLibraryApp()
		const screen = await render(
			<app.Providers>
				<ImportsScreen onReview={() => {}} />
			</app.Providers>,
		)
		await expect.element(screen.getByRole("heading", { name: "Needs you" })).toBeVisible()
		await expect.element(screen.getByRole("heading", { name: "Working" })).toBeVisible()
		await screen.getByRole("button", { name: /slow-roast/ }).click()
		await screen.getByRole("button", { name: "Stop import" }).click()
		await expect.element(screen.getByRole("heading", { name: "Working" })).not.toBeInTheDocument()
		await screen.getByRole("button", { name: /our-holiday/ }).click()
		await screen.getByRole("button", { name: "Retry" }).click()
		await expect.element(screen.getByRole("heading", { name: "Working" })).toBeVisible()
		const reel = screen.getByRole("button", { name: /Instagram reel/ })
		await reel.click()
		await screen.getByRole("button", { name: "Remove from Imports" }).click()
		await expect.element(reel).not.toBeInTheDocument()
	})

	test("a saved row opens the recipe it became", async () => {
		const app = createLibraryApp()
		const jobId = String(app.library?.imports.ready)
		const recipeId = app.fake.db.all("recipes")[0]?._id
		app.fake.db.patch(jobId, { status: "saved", settledAt: Date.now(), recipeId })
		const screen = await render(
			<app.Providers>
				<ImportsScreen onReview={() => {}} />
			</app.Providers>,
		)
		await screen.getByRole("button", { name: /saved to library/i }).click()
		await expect.poll(() => app.navigations).toEqual([`/recipes/${recipeId}`])
	})
})

describe("imports page, the menu under the pointer", () => {
	test("a ready recipe leaves from a right-click, once asked, without opening its review", async () => {
		const app = createLibraryApp()
		const opened: Array<string | undefined> = []
		const screen = await render(
			<app.Providers>
				<ImportsScreen onReview={(id) => opened.push(id)} />
			</app.Providers>,
		)
		const ready = screen.getByRole("button", { name: /^Lentil curry/ })
		await ready.click({ button: "right" })
		await screen.getByRole("menuitem", { name: "Remove from Imports" }).click()
		await expect.element(screen.getByText("Remove this import?")).toBeVisible()
		await screen.getByRole("button", { name: "Close" }).click()
		await expect.element(ready).toBeVisible()
		await ready.click({ button: "right" })
		await screen.getByRole("menuitem", { name: "Remove from Imports" }).click()
		await screen.getByRole("button", { name: "Remove from Imports" }).click()
		await expect.element(ready).not.toBeInTheDocument()
		// Off the list for good, not a stopped import under Done.
		const job = () => app.fake.db.get(String(app.library?.imports.ready))
		await expect.poll(() => job()?.dismissedAt).toBeTruthy()
		await expect.element(ready).not.toBeInTheDocument()
		expect(opened).toEqual([])
	})

	test("beside the title, how many are stuck without you", async () => {
		const app = createLibraryApp()
		const screen = await render(
			<app.Providers>
				<ImportsScreen Frame={Frame} onReview={() => {}} />
			</app.Providers>,
		)
		await expect.element(screen.getByText("1 needs you")).toBeInTheDocument()
	})
})

describe("imports page, empty", () => {
	test("says how imports start on the web; its button opens the import sheet as a step Back closes", async () => {
		const app = createLibraryApp({ noImports: true })
		const { router, history } = createLibraryImportsRouter()
		const screen = await render(
			<app.Providers>
				<RouterProvider router={router} />
			</app.Providers>,
		)
		await expect
			.element(screen.getByText("Paste a link to a recipe. It shows up here the moment it starts."))
			.toBeVisible()
		await screen.getByRole("button", { name: "Import from a link" }).click()
		await expect.element(screen.getByRole("dialog", { name: "Import recipe" })).toBeVisible()
		const openedSearch = router.state.location.search
		history.back()
		await expect.poll(() => router.state.location.search).toEqual({})
		expect(router.state.location.pathname).toBe("/library/imports")
		await expect
			.element(screen.getByRole("dialog", { name: "Import recipe" }))
			.not.toBeInTheDocument()
		expect(openedSearch).toEqual({ sheet: "import" })
		await expect
			.element(screen.getByRole("heading", { name: "Imports", exact: true }))
			.toBeVisible()
		await expect.element(screen.getByRole("button", { name: "Import from a link" })).toBeVisible()
	})
})

describe("activity page", () => {
	test("one Load more skips a shopping-only page and reaches older recipes", async () => {
		const app = createLibraryApp({ seed: false })
		const now = Date.now()
		for (let index = 0; index < 101; index++) {
			app.fake.db.insert("auditLog", {
				householdId: app.household.householdId,
				actor: "Ana",
				action: "create",
				entityType: index >= 50 && index < 100 ? "shoppingItem" : "recipe",
				entityId: `recipe_${index}`,
				summary: index === 100 ? "Saved an older soup" : `Change ${index}`,
				createdAt: now - index * 1000,
			})
		}
		const screen = await render(
			<app.Providers>
				<ActivityScreen Frame={Frame} back={LIBRARY} />
			</app.Providers>,
		)
		await expect.element(screen.getByText("Change 0", { exact: true })).toBeVisible()
		await expect.element(screen.getByText("Saved an older soup")).not.toBeInTheDocument()
		await screen.getByRole("button", { name: "Load more" }).click()
		await expect.element(screen.getByText("Saved an older soup")).toBeInTheDocument()
		await expect.element(screen.getByText("Change 50", { exact: true })).not.toBeInTheDocument()
		await expect.element(screen.getByRole("button", { name: "Load more" })).not.toBeInTheDocument()
	})

	test("lists what changed with who and why; Restore brings deleted collections back", async () => {
		const app = createLibraryApp()
		const weeknight = app.library?.collections.weeknight ?? ""
		await app.runner.run("delete_collection", { collectionId: weeknight }, { source: "test" })
		const screen = await render(
			<app.Providers>
				<ActivityScreen Frame={Frame} back={LIBRARY} />
			</app.Providers>,
		)
		await expect.element(screen.getByRole("heading", { name: "Activity" })).toBeVisible()
		await expect.element(screen.getByText("Saved Shakshuka to Want to Try")).toBeVisible()
		await expect.element(screen.getByText("You asked for more vegetarian dinners")).toBeVisible()
		await expect.element(screen.getByText(/^Buna · \d+ h ago$/)).toBeVisible()
		await expect.element(screen.getByText("Cooked Red lentil dal")).toBeVisible()
		const names = async () =>
			readCollections(await app.fake.client.query(api.collections.list, {})).map((c) => c.name)
		// Deleted here: Restore undoes the run that deleted it.
		const mine = screen.getByRole("button", {
			name: "Restore: Deleted collection “Weeknight favourites”",
		})
		await mine.click()
		await expect.element(mine).not.toBeInTheDocument()
		await expect.poll(names).toContain("Weeknight favourites")
		// Deleted elsewhere with no run named: Restore restores the collection.
		const theirs = screen.getByRole("button", {
			name: "Restore: Deleted collection “Sunday roasts”",
		})
		await theirs.click()
		await expect.element(theirs).not.toBeInTheDocument()
		await expect.poll(names).toContain("Sunday roasts")
	})
})
