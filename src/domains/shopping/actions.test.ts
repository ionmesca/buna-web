// The sample action end to end on the fake backend: the optimistic check shows at once, a refusal
// takes it back, and Undo (undo_run with the run id the toggle returned) reverses a landed check.
import { expect, test } from "vitest"
import { createRegistry, createRunner, undoRun } from "@/actions"
import { api } from "@/backend"
import { createFakeBackend, fakeDomainError } from "@/backend/fake"
import { createScreenContext } from "@/context/screen-context"
import { seedHousehold } from "../../../fixtures/household"
import { seedShopping } from "../../../fixtures/household/shopping"
import { shoppingActions } from "./index"

function setup() {
	const fake = createFakeBackend()
	const shopping = seedShopping(fake.db, seedHousehold(fake.db))
	const runner = createRunner({
		registry: createRegistry([...shoppingActions, undoRun]),
		client: fake.client,
		screen: createScreenContext(),
	})
	// What the Shopping screen sees: the live active list, optimistic layers included.
	const watch = fake.client.watchQuery(api.shoppingLists.getActiveListByHousehold, {})
	const stop = watch.onUpdate(() => {})
	const shown = (id: string) => {
		const items = (watch.localQueryResult()?.items ?? []) as Array<{
			_id: string
			checked: boolean
		}>
		return items.find((item) => item._id === id)?.checked
	}
	return { fake, runner, items: shopping.items, shown, stop }
}

test("checking an item shows at once, before the backend answers, and stays once it lands", async () => {
	const { fake, runner, items, shown } = setup()
	await fake.settle()
	expect(shown(items.limes)).toBe(false)
	const release = fake.hold()
	const pending = runner.run(
		"toggle_shopping_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer" },
	)
	await expect.poll(() => shown(items.limes)).toBe(true)
	expect(fake.db.get(items.limes)?.checked).toBe(false)
	release()
	expect(await pending).toMatchObject({ ok: true })
	await fake.settle()
	expect(shown(items.limes)).toBe(true)
})

test("a refused check is taken back on screen and reported", async () => {
	const { fake, runner, items, shown } = setup()
	await fake.settle()
	const release = fake.hold()
	fake.failNext("shoppingItems:toggleItem", fakeDomainError("not_found", "That item is gone."))
	const pending = runner.run(
		"toggle_shopping_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer" },
	)
	await expect.poll(() => shown(items.limes)).toBe(true)
	release()
	expect(await pending).toMatchObject({ ok: false, code: "not_found", outcome: "rejected" })
	await fake.settle()
	expect(shown(items.limes)).toBe(false)
})

test("Undo with the toggle's run id puts the item back", async () => {
	const { fake, runner, items, shown } = setup()
	const checked = await runner.run(
		"toggle_shopping_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer" },
	)
	if (!checked.ok || !checked.runId) throw new Error("the toggle returned no run id")
	const undone = await runner.run("undo_run", { runId: checked.runId }, { source: "pointer" })
	expect(undone).toMatchObject({ ok: true, summary: "Undone" })
	await fake.settle()
	expect(shown(items.limes)).toBe(false)
})
