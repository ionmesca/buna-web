// The import card and the review editor on the fake backend: a ready job opens review, the person
// fixes the title, removes a line (the doubt stays on its line), Save puts that recipe in the Library and says so.
import "@/design-system/styles/app.css"
import { useState } from "react"
import { describe, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { api } from "@/backend"
import { RECONNECT_GRACE_MS } from "@/backend/query"
import { seedSecondHousehold } from "../../../../fixtures/household/library"
import { createLibraryApp } from "../../../../fixtures/household/library-app"
import { useImports } from "../data"
import { readRecipePage } from "../reads"
import { ImportCard } from "./ImportCard"
import { ReviewDialog } from "./ImportReview"

function Cards() {
	const imports = useImports()
	const [review, setReview] = useState<string | null>(null)
	if (imports.status !== "ready") return null
	return (
		<>
			<div className="grid grid-cols-2 gap-md p-md">
				{imports.data.map((job) => (
					<ImportCard key={job.id} job={job} onReview={setReview} />
				))}
			</div>
			<ReviewDialog jobId={review} onClose={() => setReview(null)} />
		</>
	)
}

describe("import cards and review", () => {
	test("each card names its state; a ready one opens review, the rest open Imports", async () => {
		const app = createLibraryApp()
		const screen = await render(
			<app.Providers>
				<Cards />
			</app.Providers>,
		)
		await expect
			.element(screen.getByRole("button", { name: "Review. Lentil curry, Ready to review" }))
			.toBeVisible()
		await expect
			.element(
				screen.getByRole("button", {
					name: "Needs you. Instagram reel, Instagram hid the caption",
				}),
			)
			.toBeVisible()
		await expect.element(screen.getByRole("button", { name: /^Failed\./ })).toBeVisible()
		const pictureOn = (name: RegExp) =>
			screen
				.getByRole("button", { name })
				.element()
				.querySelector("[data-still-life]")
				?.getAttribute("data-still-life")
		expect(pictureOn(/^Importing\./)).toBe("heatingKernel")
		expect(pictureOn(/^Failed\./)).toBe("dudKernel")
		expect(pictureOn(/^Needs you\./)).toBeUndefined()
		await screen.getByRole("button", { name: /^Importing\./ }).click()
		expect(app.navigations).toEqual(["/library/imports"])
	})

	test("review: fix the title, save, and the recipe is in the Library under that name", async () => {
		const app = createLibraryApp()
		const screen = await render(
			<app.Providers>
				<Cards />
			</app.Providers>,
		)
		await screen.getByRole("button", { name: /^Review\. Lentil curry/ }).click()
		const title = screen.getByLabelText("Title")
		await expect.element(title).toHaveValue("Lentil curry")
		await expect
			.element(screen.getByLabelText("Ingredient 3"))
			.toHaveAccessibleDescription("Buna is less sure about this")
		await screen.getByRole("button", { name: "Remove ingredient 1" }).click()
		await expect
			.element(screen.getByLabelText("Ingredient 2"))
			.toHaveAccessibleDescription("Buna is less sure about this")
		await expect.element(screen.getByLabelText("Ingredient 1")).not.toHaveAccessibleDescription()
		await userEvent.clear(title)
		await expect.element(screen.getByRole("button", { name: "Save" })).toBeDisabled()
		await userEvent.type(title, "Coconut lentil curry")
		await screen.getByRole("button", { name: "Save" }).click()
		await expect.element(screen.getByRole("listitem").getByText("Saved to library")).toBeVisible()
		const recipes = readRecipePage(
			await app.fake.client.query(api.recipes.list, { lean: true, includeDeleted: true }),
		).items
		expect(recipes.map((r) => r.title)).toContain("Coconut lentil curry")
		await expect.element(screen.getByRole("button", { name: /^Review\./ })).not.toBeInTheDocument()
	})

	test("an import that was already saved says so, its photo reaching the sheet's own edges", async () => {
		const app = createLibraryApp()
		const job = app.fake.db.all("importJobs").find((row) => row.status === "review")
		app.fake.db.patch(job?._id as string, { status: "saved" })
		const screen = await render(
			<app.Providers>
				<ReviewDialog jobId={job?._id as string} onClose={() => {}} />
			</app.Providers>,
		)
		await expect.element(screen.getByText("Already in your library")).toBeVisible()
		const sheet = screen.getByRole("dialog").element()
		const photo = sheet.querySelector("[data-photo-band=basil-in-leaf]") as HTMLElement
		await expect
			.poll(() => photo.getBoundingClientRect().width)
			.toBeCloseTo(sheet.getBoundingClientRect().width, 0)
		expect(sheet.scrollWidth).toBe(sheet.clientWidth)
	})

	test("a review opened in one household is not saved after another tab switches; edits stay", async () => {
		const app = createLibraryApp()
		const screen = await render(
			<app.Providers>
				<Cards />
			</app.Providers>,
		)
		await screen.getByRole("button", { name: /^Review\. Lentil curry/ }).click()
		const title = screen.getByLabelText("Title")
		await expect.element(title).toHaveValue("Lentil curry")
		const cabin = seedSecondHousehold(app.fake.db, app.household)
		await app.fake.client.mutation(api.householdMembers.setDefaultHousehold, { householdId: cabin })
		await userEvent.clear(title)
		await userEvent.type(title, "Coconut lentil curry")
		await screen.getByRole("button", { name: "Save" }).click()
		await expect
			.element(
				screen.getByText(
					"You switched to The cabin in another tab, so this wasn't saved. Switch back to Ana's Kitchen to save it.",
				),
			)
			.toBeVisible()
		await expect.element(title).toHaveValue("Coconut lentil curry")
		expect(app.fake.db.get(String(app.library?.imports.ready))?.status).toBe("review")
	})

	test("a save that is refused says why in the review, where the person is, and keeps the edits", async () => {
		await page.viewport(390, 844)
		const app = createLibraryApp()
		const screen = await render(
			<app.Providers>
				<Cards />
			</app.Providers>,
		)
		await screen.getByRole("button", { name: /^Review\. Lentil curry/ }).click()
		const title = screen.getByLabelText("Title")
		await userEvent.fill(title, "Coconut lentil curry")
		const last = screen.getByLabelText("Step 1")
		last.element().scrollIntoView({ block: "end" })
		app.fake.failNext("importJobs:saveImportedRecipe", new Error("Server Error"))
		await screen.getByRole("button", { name: "Save" }).click()
		const why = screen.getByRole("alert").filter({ hasText: "Something" })
		await expect
			.element(why)
			.toHaveTextContent("Something failed on our side, so try again in a minute.")
		// In sight, above the sheet's own scrolled rows.
		const { left, top, width, height } = why.element().getBoundingClientRect()
		expect(why.element()).toContainElement(
			document.elementFromPoint(left + width / 2, top + height / 2) as HTMLElement,
		)
		await expect.element(title).toHaveValue("Coconut lentil curry")
		await screen.getByRole("button", { name: "Save" }).click()
		await expect.element(screen.getByRole("listitem").getByText("Saved to library")).toBeVisible()
	})

	test("a save on its way holds the review open, across a turned phone, and a refusal shows there", async () => {
		await page.viewport(390, 844)
		const app = createLibraryApp()
		const screen = await render(
			<app.Providers>
				<Cards />
			</app.Providers>,
		)
		await screen.getByRole("button", { name: /^Review\. Lentil curry/ }).click()
		const title = screen.getByLabelText("Title")
		await userEvent.fill(title, "Coconut lentil curry")
		app.fake.failNext("importJobs:saveImportedRecipe", new Error("Server Error"))
		const release = app.fake.hold()
		const save = screen.getByRole("button", { name: "Save" })
		await save.click()
		await userEvent.keyboard("{Escape}")
		await screen.getByRole("button", { name: "Close" }).click()
		await expect.element(screen.getByText("Discard changes?")).not.toBeInTheDocument()
		await page.viewport(844, 390)
		await expect.element(save).toBeDisabled()
		release()
		await expect.element(screen.getByRole("alert")).toBeVisible()
		await expect.element(title).toHaveValue("Coconut lentil curry")
		await save.click()
		await expect.element(screen.getByRole("listitem").getByText("Saved to library")).toBeVisible()
		await page.viewport(414, 896)
	})

	test("when the household can't be read, the review says so, and Retry opens it", async () => {
		const app = createLibraryApp()
		app.fake.failQuery("households:getHousehold", new Error("offline"))
		const screen = await render(
			<app.Providers>
				<ReviewDialog jobId={String(app.library?.imports.ready)} onClose={() => {}} />
			</app.Providers>,
		)
		await expect.element(screen.getByText("Couldn't open this import")).toBeVisible()
		app.fake.failQuery("households:getHousehold", undefined)
		await screen.getByRole("button", { name: "Retry" }).click()
		await expect.element(screen.getByLabelText("Title")).toHaveValue("Lentil curry")
	})

	test("a review keeps its recipe on screen until it has left, saved or discarded", async () => {
		const app = createLibraryApp()
		const screen = await render(
			<app.Providers>
				<Cards />
			</app.Providers>,
		)
		/** Every frame from now until the review is gone: was the edited title in it? */
		const watchItLeave = async () => {
			const frames: boolean[] = []
			for (;;) {
				const review = document.querySelector("[data-shape]:not([role=alertdialog])")
				if (!review) return frames
				if (review.hasAttribute("data-ending-style"))
					frames.push(
						[...review.querySelectorAll("input")].some((i) => i.value === "Lentil curry, again"),
					)
				await new Promise(requestAnimationFrame)
			}
		}
		const edit = async () => {
			await screen.getByRole("button", { name: /^Review\. Lentil curry/ }).click()
			await userEvent.fill(screen.getByLabelText("Title"), "Lentil curry, again")
		}
		await edit()
		await screen.getByRole("button", { name: "Close", exact: true }).first().click()
		let leaving = watchItLeave()
		await screen.getByRole("button", { name: "Discard changes" }).click()
		const discarded = await leaving
		expect(discarded.length).toBeGreaterThan(2)
		expect(discarded).not.toContain(false)

		await edit()
		leaving = watchItLeave()
		await screen.getByRole("button", { name: "Save" }).click()
		const saved = await leaving
		expect(saved.length).toBeGreaterThan(2)
		expect(saved).not.toContain(false)
	})

	test("closing with edits asks first, by Close or Escape; closing untouched does not", async () => {
		const app = createLibraryApp()
		const screen = await render(
			<app.Providers>
				<Cards />
			</app.Providers>,
		)
		await screen.getByRole("button", { name: /^Review\. Lentil curry/ }).click()
		await screen.getByRole("button", { name: "Close", exact: true }).first().click()
		await expect.element(screen.getByText("Review recipe")).not.toBeInTheDocument()

		await screen.getByRole("button", { name: /^Review\. Lentil curry/ }).click()
		await userEvent.type(screen.getByLabelText("Title"), " again")
		await screen.getByRole("button", { name: "Close", exact: true }).first().click()
		await expect.element(screen.getByText("Discard changes?")).toBeVisible()
		await screen.getByRole("button", { name: "Cancel" }).click()
		await userEvent.keyboard("{Escape}")
		await expect.element(screen.getByText("Discard changes?")).toBeVisible()
		await screen.getByRole("button", { name: "Discard changes" }).click()
		await expect.element(screen.getByText("Review recipe")).not.toBeInTheDocument()
		expect(app.acks.filter((ack) => ack.kind !== "pending")).toEqual([])
	})

	test("a live answer is not an edit, and does not undo one", async () => {
		const app = createLibraryApp()
		const screen = await render(
			<app.Providers>
				<Cards />
			</app.Providers>,
		)
		const job = String(app.library?.imports.ready)
		/** The job changes under the open review, as when its reading ends. */
		const jobMoves = async (readiness: string, shows: string) => {
			app.fake.db.patch(job, { readiness })
			await app.fake.client.mutation(api.collections.ensureTrialCollection, {})
			await expect.element(screen.getByText(shows)).toBeVisible()
		}
		await screen.getByRole("button", { name: /^Review\. Lentil curry/ }).click()
		await expect.element(screen.getByLabelText("Title")).toHaveValue("Lentil curry")
		await jobMoves("cook_ready", "Cook details verified")
		// Nor is a connection that drops for a while and comes back.
		app.fake.setConnection("disconnected")
		await new Promise((done) => setTimeout(done, RECONNECT_GRACE_MS + 200))
		app.fake.setConnection("connected")
		await screen.getByRole("button", { name: "Close", exact: true }).first().click()
		await expect.element(screen.getByText("Review recipe")).not.toBeInTheDocument()

		await screen.getByRole("button", { name: /Lentil curry/ }).click()
		await userEvent.type(screen.getByLabelText("Title"), " again")
		await jobMoves("needs_review", "Cook details need review")
		await expect.element(screen.getByLabelText("Title")).toHaveValue("Lentil curry again")
		await screen.getByRole("button", { name: "Close", exact: true }).first().click()
		await expect.element(screen.getByText("Discard changes?")).toBeVisible()
	})
})
