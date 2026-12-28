// Library actions end to end on the fake backend, through the runner (the only way the app writes):
// collections, filing, archive and delete forever, and the import path from a link to a saved recipe.
import { describe, expect, test } from "vitest"
import { createRegistry, createRunner, undoRun } from "@/actions"
import { api } from "@/backend"
import { createFakeBackend } from "@/backend/fake"
import { createScreenContext } from "@/context/screen-context"
import { seedHousehold } from "../../../fixtures/household"
import { seedLibrary, seedSecondHousehold } from "../../../fixtures/household/library"
import { libraryActions } from "./index"
import { readCollections, readImportJobs, readImportReview, readRecipePage } from "./reads"

function setup(options: { confirm?: boolean; seed?: boolean } = {}) {
	const fake = createFakeBackend()
	const household = seedHousehold(fake.db)
	const library = options.seed === false ? undefined : seedLibrary(fake.db, household)
	const runner = createRunner({
		registry: createRegistry([...libraryActions, undoRun]),
		client: fake.client,
		screen: createScreenContext(),
		confirm: async () => options.confirm ?? true,
	})
	const run = (name: string, input: unknown) => runner.run(name, input, { source: "test" })
	const collections = async () => readCollections(await fake.client.query(api.collections.list, {}))
	const recipes = async () =>
		readRecipePage(await fake.client.query(api.recipes.cards, { includeDeleted: true, limit: 500 }))
			.items
	const imports = async () =>
		readImportJobs(await fake.client.query(api.importJobs.getVisibleJobs, {}))
	return { fake, household, library, run, collections, recipes, imports }
}

const undo = (run: ReturnType<typeof setup>["run"], runId: string | undefined) => {
	if (!runId) throw new Error("the write returned no run id")
	return run("undo_run", { runId })
}

describe("collections", () => {
	test("a new collection appears with its name, and Undo takes it away", async () => {
		const { run, collections } = setup()
		const made = await run("create_collection", { name: "Soups" })
		expect(made).toMatchObject({ ok: true, summary: "Created Soups" })
		expect((await collections()).map((c) => c.name)).toContain("Soups")
		if (!made.ok) return
		expect(await undo(run, made.runId)).toMatchObject({ ok: true })
		expect((await collections()).map((c) => c.name)).not.toContain("Soups")
	})

	test("a name the household already uses is refused with the backend's sentence", async () => {
		const { run } = setup()
		expect(await run("create_collection", { name: "weeknight favourites" })).toMatchObject({
			ok: false,
			code: "name_conflict",
			message: "A collection named “Weeknight favourites” already exists.",
			outcome: "rejected",
		})
		expect(await run("create_collection", { name: " " })).toMatchObject({
			ok: false,
			code: "invalid_input",
			outcome: "not_sent",
		})
	})

	test("renaming changes the name everywhere it is listed", async () => {
		const { run, collections, library } = setup()
		const id = library?.collections.weeknight ?? ""
		expect(
			await run("rename_collection", { collectionId: id, name: "Fast dinners" }),
		).toMatchObject({
			ok: true,
		})
		expect((await collections()).find((c) => c.id === id)?.name).toBe("Fast dinners")
	})

	test("deleting Want to Try starts a fresh one, and Undo brings the old one back", async () => {
		const { run, collections, library } = setup()
		const old = library?.collections.wantToTry ?? ""
		const deleted = await run("delete_collection", { collectionId: old })
		expect(deleted).toMatchObject({ ok: true, summary: "Cleared Want to Try" })
		const fresh = (await collections()).find((c) => c.isTrial)
		expect(fresh).toMatchObject({ name: "Want to Try", count: 0 })
		expect(fresh?.id).not.toBe(old)
		if (!deleted.ok) return
		await undo(run, deleted.runId)
		const back = (await collections()).filter((c) => c.name === "Want to Try")
		expect(back.map((c) => [c.id, c.isTrial, c.count])).toEqual([[old, true, 3]])
	})

	test("an ordinary delete names the collection; its recipes stay in the Library", async () => {
		const { run, recipes, library } = setup()
		const before = (await recipes()).length
		expect(
			await run("delete_collection", { collectionId: library?.collections.weeknight }),
		).toMatchObject({ ok: true, summary: "Deleted Weeknight favourites" })
		expect((await recipes()).length).toBe(before)
	})

	test("filing puts a recipe first in the collection, unfiling takes it out, Undo reverses", async () => {
		const { run, collections, library } = setup()
		const collectionId = library?.collections.weeknight ?? ""
		const recipeId = library?.recipes["Greek salad"] ?? ""
		const filed = await run("file_recipes", { collectionId, recipeIds: [recipeId] })
		expect(filed).toMatchObject({ ok: true, summary: "Added to Weeknight favourites" })
		const members = async () => (await collections()).find((c) => c.id === collectionId)?.recipeIds
		expect((await members())?.[0]).toBe(recipeId)
		expect(await run("file_recipes", { collectionId, recipeIds: [recipeId] })).toMatchObject({
			ok: true,
		})
		expect((await members())?.filter((id) => id === recipeId)).toHaveLength(1)
		if (!filed.ok) return
		await undo(run, filed.runId)
		expect(await members()).not.toContain(recipeId)
		const removed = await run("unfile_recipes", {
			collectionId,
			recipeIds: [library?.recipes["Miso salmon"]],
		})
		expect(removed).toMatchObject({ ok: true, summary: "Removed from Weeknight favourites" })
		expect(await members()).not.toContain(library?.recipes["Miso salmon"])
	})

	test("opening the Library makes sure Want to Try exists, once", async () => {
		const { run, collections } = setup({ seed: false })
		expect(await run("ensure_trial_collection", {})).toMatchObject({ ok: true })
		expect(await run("ensure_trial_collection", {})).toMatchObject({ ok: true })
		expect((await collections()).map((c) => [c.name, c.isTrial])).toEqual([["Want to Try", true]])
	})
})

describe("recipes", () => {
	test("archiving moves a recipe to Archived, and Undo brings it back", async () => {
		const { run, recipes, library } = setup()
		const id = library?.recipes["Greek salad"] ?? ""
		const archived = await run("delete_recipe", { id })
		expect(archived).toMatchObject({ ok: true, summary: "Archived" })
		expect((await recipes()).find((r) => r.id === id)?.archived).toBe(true)
		if (!archived.ok) return
		await undo(run, archived.runId)
		expect((await recipes()).find((r) => r.id === id)?.archived).toBe(false)
	})

	test("delete forever asks first, and only an archived recipe can go", async () => {
		const declined = setup({ confirm: false })
		const lasagne = declined.library?.recipes["Old-school lasagne"]
		expect(await declined.run("destroy_recipe", { id: lasagne })).toMatchObject({
			ok: false,
			outcome: "not_sent",
		})
		expect((await declined.recipes()).some((r) => r.id === lasagne)).toBe(true)

		const { run, recipes, library } = setup()
		expect(await run("destroy_recipe", { id: library?.recipes["Greek salad"] })).toMatchObject({
			ok: false,
			code: "not_archived",
		})
		const gone = library?.recipes["Old-school lasagne"]
		expect(await run("destroy_recipe", { id: gone })).toMatchObject({
			ok: true,
			summary: "Deleted forever",
		})
		expect((await recipes()).some((r) => r.id === gone)).toBe(false)
	})
})

describe("imports", () => {
	test("a link becomes a job to review; the same link again joins it", async () => {
		const { run, imports } = setup({ seed: false })
		const url = "https://www.example.com/recipes/green-curry"
		const started = await run("import_recipe", { url })
		expect(started).toMatchObject({ ok: true, data: { outcome: "created" } })
		expect(await run("import_recipe", { url })).toMatchObject({
			ok: true,
			data: { outcome: "duplicate" },
		})
		expect((await imports()).map((job) => [job.status, job.title])).toEqual([
			["review", "Green curry"],
		])
	})

	test("a link the Library already has says so, and an empty import is refused", async () => {
		const { run } = setup()
		expect(
			await run("import_recipe", { url: "https://www.example.com/recipes/red-lentil-dal" }),
		).toMatchObject({ ok: true, summary: "Already in your library", data: { outcome: "exists" } })
		expect(await run("import_recipe", {})).toMatchObject({ ok: false, code: "invalid_input" })
		expect(await run("import_recipe", { url: "javascript:alert(1)" })).toMatchObject({
			ok: false,
			code: "invalid_input",
		})
	})

	test("saving a reviewed import puts the edited recipe in the Library, once", async () => {
		const { run, recipes, imports, library } = setup()
		const jobId = library?.imports.ready
		const edits = {
			jobId,
			title: "Coconut lentil curry",
			servings: 2,
			ingredients: ["200 g red lentils", "1 onion, chopped", "400 ml coconut milk"],
			steps: ["Soften the onion.", "Simmer everything 20 minutes."],
		}
		const saved = await run("save_import", edits)
		expect(saved).toMatchObject({ ok: true, summary: "Saved to library" })
		const titles = (await recipes()).map((r) => r.title)
		expect(titles.filter((t) => t === "Coconut lentil curry")).toHaveLength(1)
		// It stays on the list as saved, under Done, as on the iPhone.
		expect((await imports()).find((job) => job.id === jobId)?.status).toBe("saved")
		expect(await run("save_import", edits)).toMatchObject({ ok: true })
		expect((await recipes()).filter((r) => r.title === "Coconut lentil curry")).toHaveLength(1)
	})

	test("an import and its save go to the household the form named, after a switch elsewhere", async () => {
		const { fake, household, library, run } = setup()
		const home = household.householdId
		const ready = String(library?.imports.ready)
		const cabin = seedSecondHousehold(fake.db, household)
		// Another tab switches Ana to the cabin while the forms for her kitchen are open.
		await fake.client.mutation(api.householdMembers.setDefaultHousehold, { householdId: cabin })

		const told = await run("import_into_household", {
			preExtractedText: "Toast\n2 slices bread\nToast the bread.",
			householdId: home,
		})
		expect(told).toMatchObject({ ok: true })
		const jobId = told.ok ? (told.data as { jobId?: string }).jobId : undefined
		expect(fake.db.get(String(jobId))?.householdId).toBe(home)
		// The sheet's import never leaves without its household; a stranger's is refused.
		expect(await run("import_into_household", { preExtractedText: "Toast" })).toMatchObject({
			ok: false,
			code: "invalid_input",
		})
		expect(
			await run("import_into_household", { preExtractedText: "Toast", householdId: "nope" }),
		).toMatchObject({ ok: false })

		// The kitchen's job reads only in the kitchen now that the cabin is current.
		const read = (args: { householdId?: string }) =>
			fake.client.query(api.importJobs.getJob, { jobId: ready as never, ...args })
		await expect(read({})).rejects.toMatchObject({ data: { code: "not_found" } })
		expect(readImportReview(await read({ householdId: home })).status).toBe("review")

		const edits = {
			jobId: ready,
			title: "Coconut lentil curry",
			ingredients: ["200 g red lentils"],
			steps: ["Simmer 20 minutes."],
		}
		expect(await run("save_import", edits)).toMatchObject({ ok: false })
		const saved = await run("save_import", { ...edits, householdId: home })
		expect(saved).toMatchObject({ ok: true })
		const recipeId = saved.ok ? (saved.data as { recipeId?: string }).recipeId : undefined
		expect(fake.db.get(String(recipeId))?.householdId).toBe(home)

		// A job that names no household belongs to none, as on the backend: never read or listed.
		const stray = fake.db.insert("importJobs", { status: "review", createdAt: 0, updatedAt: 0 })
		await expect(
			fake.client.query(api.importJobs.getJob, { jobId: stray as never, householdId: home }),
		).rejects.toMatchObject({ data: { code: "not_found" } })
		const listed = await fake.client.query(api.importJobs.getVisibleJobs, { householdId: home })
		expect((listed as Array<{ _id: string }>).some((job) => job._id === stray)).toBe(false)

		// Duplicates are a household's own: the kitchen's saved recipe, the kitchen's open import
		// and a household-less job never stop the same link coming into the cabin.
		const link = (url: string, householdId: string) =>
			run("import_into_household", { url, householdId })
		const created = { ok: true, data: { outcome: "created" } }
		expect(await link("https://www.example.com/recipes/red-lentil-dal", home)).toMatchObject({
			ok: true,
			data: { outcome: "exists" },
		})
		expect(await link("https://www.example.com/recipes/red-lentil-dal", cabin)).toMatchObject(
			created,
		)
		expect(await link("https://www.example.com/recipes/shared-soup", home)).toMatchObject(created)
		expect(await link("https://www.example.com/recipes/shared-soup", cabin)).toMatchObject(created)
		const orphan = "https://www.example.com/recipes/orphan-stew"
		fake.db.insert("importJobs", { url: orphan, status: "review", createdAt: 0, updatedAt: 0 })
		expect(await link(orphan, home)).toMatchObject(created)
	})

	test("a stopped import moves to Done; a failed one can be tried again", async () => {
		const { run, imports, library } = setup()
		await run("cancel_import", { jobId: library?.imports.pulling })
		expect((await imports()).find((job) => job.id === library?.imports.pulling)?.status).toBe(
			"cancelled",
		)
		expect(await run("retry_import", { jobId: library?.imports.failed })).toMatchObject({
			ok: true,
		})
		expect((await imports()).find((job) => job.id === library?.imports.failed)?.status).toBe(
			"pending",
		)
		expect(await run("retry_import", { jobId: library?.imports.ready })).toMatchObject({
			ok: false,
			outcome: "rejected",
		})
	})

	test("an import reads as stopped only once the backend has it", async () => {
		const { fake, run, library } = setup()
		const id = String(library?.imports.pulling)
		const watch = fake.client.watchQuery(api.importJobs.getVisibleJobs, {})
		watch.onUpdate(() => {})
		const shown = () =>
			readImportJobs(watch.localQueryResult()).find((job) => job.id === id)?.status
		await fake.settle()
		const before = shown()
		const release = fake.hold()
		const pending = run("cancel_import", { jobId: id })
		await new Promise((resolve) => setTimeout(resolve, 20))
		expect(before).toBeDefined()
		expect(shown()).toBe(before)
		release()
		expect(await pending).toMatchObject({ ok: true })
		await fake.settle()
		expect(shown()).toBe("cancelled")
	})

	test("a failed import can be removed from the list for good; a running one can't", async () => {
		const { run, imports, library } = setup()
		expect(await run("remove_import", { jobId: library?.imports.pulling })).toMatchObject({
			ok: false,
		})
		expect(await run("remove_import", { jobId: library?.imports.failed })).toMatchObject({
			ok: true,
		})
		expect((await imports()).some((job) => job.id === library?.imports.failed)).toBe(false)
	})
})
