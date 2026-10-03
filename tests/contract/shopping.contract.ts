// toggle_shopping_item and undo_run against the local backend: the real toggleItem answer carries
// the run id we sent, Undo reverses it, and a stale version gets the conflict copy. Leaves the
// item as it found it.
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { api, ERROR_COPY } from "@/backend"
import { activeListSchema } from "@/backend/schemas/shopping"
import { type ContractApp, contractApp, contractSkipReason } from "./_harness"

const skip = await contractSkipReason()
if (skip) console.info(`shopping contract skipped: ${skip}`)

describe.skipIf(skip !== null)("shopping on the local backend", () => {
	let app: ContractApp
	beforeAll(async () => {
		app = await contractApp()
	})
	afterAll(() => app?.close())

	const firstItem = async () => {
		const list = activeListSchema.parse(
			await app.client.query(api.shoppingLists.getActiveListByHousehold, {}),
		)
		const item = list?.items[0]
		if (!item) throw new Error("the local test household has no shopping item; seed one first")
		return item
	}

	test("a check lands under our run id, and Undo puts it back", async () => {
		const item = await firstItem()
		const result = await app.runner.run(
			"toggle_shopping_item",
			{ itemId: item._id, checked: !item.checked },
			{ source: "test", operationId: `contract-${Date.now()}` },
		)
		expect(result).toMatchObject({ ok: true, runId: result.operationId })
		expect((await firstItem()).checked).toBe(!item.checked)
		if (!result.ok || !result.runId) throw new Error("no run id")
		const undone = await app.runner.run("undo_run", { runId: result.runId }, { source: "test" })
		expect(undone).toMatchObject({ ok: true })
		expect((await firstItem()).checked).toBe(item.checked)
	})

	test("a stale version is refused with the conflict copy and changes nothing", async () => {
		const item = await firstItem()
		const stale = await app.runner.run(
			"toggle_shopping_item",
			{ itemId: item._id, checked: !item.checked, expectedVersion: item.version - 1 },
			{ source: "test" },
		)
		expect(stale).toMatchObject({
			ok: false,
			code: "version_conflict",
			message: ERROR_COPY.conflict,
			outcome: "rejected",
		})
		expect((await firstItem()).checked).toBe(item.checked)
	})
})
