// Library actions against the local backend (fake model only): a collection's life (create, rename,
// file, delete and Undo, with the delete listed in Activity as restorable), and a told recipe
// through import, review and save, then archive and Undo.
// Everything it makes carries a unique suffix; it archives what it saved.
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { api, type Id } from "@/backend"
import {
	collectionsListSchema,
	importReviewSchema,
	recipePageSchema,
} from "@/backend/schemas/library"
import { readActivityPage } from "@/domains/library/reads"
import { type ContractApp, contractApp, contractSkipReason } from "./_harness"

const skip = await contractSkipReason()
if (skip) console.info(`library contract skipped: ${skip}`)

const suffix = Date.now().toString(36)

describe.skipIf(skip !== null)("library on the local backend", () => {
	let app: ContractApp
	beforeAll(async () => {
		app = await contractApp()
	})
	afterAll(() => app?.close())

	const run = (name: string, input: unknown) => app.runner.run(name, input, { source: "test" })
	const collections = async () => {
		const result = collectionsListSchema.parse(await app.client.query(api.collections.list, {}))
		if (!result.ok) throw new Error(result.error.code)
		return result.collections.filter((c) => !c.deletedAt)
	}
	const activity = async () =>
		readActivityPage(await app.client.query(api.activityFeed.getHouseholdActivity, { limit: 50 }))
			.items
	const recipes = async () =>
		recipePageSchema.parse(
			await app.client.query(api.recipes.list, { lean: true, includeDeleted: true, limit: 500 }),
		).recipes

	test("a collection is made, renamed, filled, deleted (Activity offers it back), and Undo restores it", async () => {
		const made = await run("create_collection", { name: `Contract ${suffix}` })
		expect(made).toMatchObject({ ok: true, runId: made.operationId })
		const id = (await collections()).find((c) => c.name === `Contract ${suffix}`)?.id
		if (!id) throw new Error("the new collection is not listed")
		expect(
			await run("rename_collection", { collectionId: id, name: `Contract renamed ${suffix}` }),
		).toMatchObject({ ok: true })
		const recipe = (await recipes()).find((r) => !r.deletedAt)
		if (recipe) {
			expect(
				await run("file_recipes", { collectionId: id, recipeIds: [recipe._id] }),
			).toMatchObject({ ok: true, summary: `Added to Contract renamed ${suffix}` })
			expect((await collections()).find((c) => c.id === id)?.memberRecipeIds).toContain(recipe._id)
		}
		const deleted = await run("delete_collection", { collectionId: id })
		expect(deleted).toMatchObject({ ok: true, summary: `Deleted Contract renamed ${suffix}` })
		expect((await collections()).some((c) => c.id === id)).toBe(false)
		if (!deleted.ok || !deleted.runId) throw new Error("no run id")
		// Activity lists the delete as restorable, naming the run that Restore undoes.
		const line = (await activity()).find((item) => item.entityId === id && item.canRestore)
		expect(line).toMatchObject({ entityType: "collection", runId: deleted.runId })
		expect(await run("undo_run", { runId: deleted.runId })).toMatchObject({ ok: true })
		expect((await collections()).some((c) => c.id === id)).toBe(true)
		expect((await activity()).find((item) => item.id === line?.id)?.canRestore).toBe(false)
		await run("delete_collection", { collectionId: id })
	})

	test("a told recipe imports, saves with the person's title, archives, and Undo restores", async () => {
		const started = await run("import_recipe", {
			preExtractedText: `Contract toast ${suffix}\n2 slices bread\n1 tbsp butter\nToast the bread and butter it.`,
		})
		expect(started).toMatchObject({ ok: true })
		const jobId = started.ok ? (started.data as { jobId?: string } | undefined)?.jobId : undefined
		if (!jobId) throw new Error("no job id")
		let status = "pending"
		for (let i = 0; i < 40 && (status === "pending" || status === "extracting"); i++) {
			await new Promise((resolve) => setTimeout(resolve, 500))
			status = importReviewSchema.parse(
				await app.client.query(api.importJobs.getJob, { jobId: jobId as Id<"importJobs"> }),
			).status
		}
		expect(status).toBe("review")
		const saved = await run("save_import", {
			jobId,
			title: `Buttered toast ${suffix}`,
			ingredients: ["2 slices bread", "1 tbsp butter"],
			steps: ["Toast the bread and butter it."],
		})
		expect(saved).toMatchObject({ ok: true })
		const recipeId = saved.ok ? (saved.data as { recipeId?: string } | undefined)?.recipeId : null
		if (!recipeId) throw new Error("no recipe id")
		expect((await recipes()).find((r) => r._id === recipeId)?.title).toBe(
			`Buttered toast ${suffix}`,
		)
		const archived = await run("delete_recipe", { id: recipeId })
		expect(archived).toMatchObject({ ok: true, runId: archived.operationId })
		if (!archived.ok || !archived.runId) throw new Error("no run id")
		expect(await run("undo_run", { runId: archived.runId })).toMatchObject({ ok: true })
		expect((await recipes()).find((r) => r._id === recipeId)?.deletedAt ?? null).toBeNull()
		await run("delete_recipe", { id: recipeId })
	})
})
