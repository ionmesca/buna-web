// A collection's page, the Imports page and Activity on the fake backend: members past the Library's first
// page, Add recipes on the desktop, rename, delete with its question and Undo, the shelves the
// Library keeps, an import stopped and one tried again, and the empty page's import door.
import "@/design-system/styles/app.css"
import type { ReactNode } from "react"
import { describe, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { api } from "@/backend"
import { createLibraryApp } from "../../../../fixtures/household/library-app"
import { readCollections } from "../reads"
import { ActivityScreen } from "./ActivityScreen"
import { CollectionScreen } from "./CollectionScreen"
import { ImportsScreen } from "./ImportsScreen"

function Frame({
	title,
	actions,
	children,
}: {
	title: string
	actions?: ReactNode
	children: ReactNode
}) {
	return (
		<main>
			<header className="flex items-center gap-sm px-lg">
				<h1 className="flex-1 text-title">{title}</h1>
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

	test("on the desktop, Add recipes files a Library recipe into the collection at once", async () => {
		await page.viewport(1280, 800)
		try {
			const app = createLibraryApp({ extra: 2 })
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
			await row.click()
			await expect.poll(count).toBe((before ?? 0) + 1)
			await expect.element(row).toHaveAttribute("aria-pressed", "true")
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
		await screen.getByRole("menuitem", { name: "Rename" }).click()
		await userEvent.fill(screen.getByLabelText("Name"), "Fast dinners")
		await screen.getByRole("button", { name: "Rename" }).click()
		await expect.element(screen.getByRole("heading", { name: "Fast dinners" })).toBeVisible()

		await screen.getByRole("button", { name: "Collection actions" }).click()
		await screen.getByRole("menuitem", { name: "Delete" }).click()
		await expect.element(screen.getByText("Delete Fast dinners?")).toBeVisible()
		await screen.getByRole("button", { name: "Delete collection" }).click()
		await expect.element(screen.getByText("Deleted Fast dinners")).toBeVisible()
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
			.getByRole("dialog", { name: "Recipe actions" })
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
	test("groups by who owes the next move; stop one, try a failed one again", async () => {
		const app = createLibraryApp()
		const screen = await render(
			<app.Providers>
				<ImportsScreen onReview={() => {}} />
			</app.Providers>,
		)
		await expect.element(screen.getByRole("heading", { name: "Needs you" })).toBeVisible()
		await expect.element(screen.getByRole("heading", { name: "Working" })).toBeVisible()
		await screen.getByRole("button", { name: /slow-roast/ }).click()
		await screen.getByRole("button", { name: "Stop this import" }).click()
		await expect.element(screen.getByRole("heading", { name: "Working" })).not.toBeInTheDocument()
		await screen.getByRole("button", { name: /our-holiday/ }).click()
		await screen.getByRole("button", { name: "Try again" }).click()
		await expect.element(screen.getByRole("heading", { name: "Working" })).toBeVisible()
	})
})

describe("imports page, empty", () => {
	test("says how imports start on the web; its button opens the import sheet as a step Back closes", async () => {
		const app = createLibraryApp({ noImports: true })
		let sheet: "import" | undefined
		const screen = await render(
			<app.Providers>
				<ImportsScreen
					onReview={() => {}}
					onSheet={(next) => {
						sheet = next
					}}
				/>
			</app.Providers>,
		)
		await expect
			.element(screen.getByText("Paste a link to a recipe. It shows up here the moment it starts."))
			.toBeVisible()
		await screen.getByRole("button", { name: "Import from a link" }).click()
		expect(sheet).toBe("import")
		await screen.rerender(
			<app.Providers>
				<ImportsScreen onReview={() => {}} sheet="import" />
			</app.Providers>,
		)
		await expect.element(screen.getByRole("dialog", { name: "Import recipe" })).toBeVisible()
	})
})

describe("activity page", () => {
	test("lists what changed with who and why; Restore brings deleted collections back", async () => {
		const app = createLibraryApp()
		const weeknight = app.library?.collections.weeknight ?? ""
		await app.runner.run("delete_collection", { collectionId: weeknight }, { source: "test" })
		const screen = await render(
			<app.Providers>
				<ActivityScreen Frame={Frame} />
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
