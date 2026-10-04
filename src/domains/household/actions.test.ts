// Household preference writes on the fake backend: the new value shows at once and stays once the
// backend agrees; a refusal puts the old value back; time limits never carry a dinner time.
import { expect, test } from "vitest"
import { createRegistry, createRunner } from "@/actions"
import { api } from "@/backend"
import { createFakeBackend, fakeDomainError } from "@/backend/fake"
import { createScreenContext } from "@/context/screen-context"
import { seedHousehold } from "../../../fixtures/household"
import { seedSettings } from "../../../fixtures/household/settings"
import { householdActions } from "./index"

function setup() {
	const fake = createFakeBackend()
	const seeded = seedHousehold(fake.db)
	seedSettings(fake.db, seeded)
	const runner = createRunner({
		registry: createRegistry([...householdActions]),
		client: fake.client,
		screen: createScreenContext(),
	})
	const watch = fake.client.watchQuery(api.households.getHousehold, {})
	watch.onUpdate(() => {})
	const shown = () => watch.localQueryResult()
	return { fake, runner, shown, householdId: seeded.householdId }
}

test("new servings show at once, before the backend answers, and stay once it lands", async () => {
	const { fake, runner, shown, householdId } = setup()
	await fake.settle()
	expect(shown()?.defaultServings).toBe(3)
	const release = fake.hold()
	const pending = runner.run("update_household", { defaultServings: 5 }, { source: "pointer" })
	await expect.poll(() => shown()?.defaultServings).toBe(5)
	expect(fake.db.get(householdId)?.defaultServings).toBe(3)
	release()
	expect(await pending).toMatchObject({ ok: true })
	await fake.settle()
	expect(shown()?.defaultServings).toBe(5)
})

test("a weeknight limit keeps the weekend one", async () => {
	const { fake, runner, shown } = setup()
	const result = await runner.run(
		"update_household",
		{ schedule: { weeknightMaxMinutes: 45 } },
		{ source: "pointer" },
	)
	expect(result).toMatchObject({ ok: true })
	await fake.settle()
	expect(shown()?.schedule).toEqual({ weeknightMaxMinutes: 45, weekendMaxMinutes: 90 })
})

test("a refused write takes the new value back and says so", async () => {
	const { fake, runner, shown } = setup()
	await fake.settle()
	const release = fake.hold()
	fake.failNext("households:upsertHousehold", fakeDomainError("forbidden", "That didn't save."))
	const pending = runner.run("update_household", { defaultServings: 6 }, { source: "pointer" })
	await expect.poll(() => shown()?.defaultServings).toBe(6)
	release()
	expect(await pending).toMatchObject({ ok: false, code: "forbidden", outcome: "rejected" })
	await fake.settle()
	expect(shown()?.defaultServings).toBe(3)
})

test("time limits that landed are named when the servings after them are refused", async () => {
	const { fake, runner, shown } = setup()
	fake.failNext("households:upsertHousehold", fakeDomainError("forbidden", "That didn't save."))
	const result = await runner.run(
		"update_household",
		{ defaultServings: 5, schedule: { weeknightMaxMinutes: 45 } },
		{ source: "test" },
	)
	expect(result).toMatchObject({
		ok: false,
		message: "Time limits saved. The rest wasn't: That didn't save.",
	})
	await fake.settle()
	expect(shown()?.schedule?.weeknightMaxMinutes).toBe(45)
	expect(shown()?.defaultServings).toBe(3)
})

test("there is no dinner time to set, and nothing at all is not a change", async () => {
	const { runner } = setup()
	const dinner = await runner.run(
		"update_household",
		{ schedule: { dinnerTime: "19:00" } },
		{ source: "test" },
	)
	expect(dinner).toMatchObject({ ok: false, code: "invalid_input", outcome: "not_sent" })
	const empty = await runner.run("update_household", {}, { source: "test" })
	expect(empty).toMatchObject({ ok: false, code: "invalid_input" })
	const fractional = await runner.run(
		"update_household",
		{ defaultServings: 2.5 },
		{ source: "test" },
	)
	expect(fractional).toMatchObject({ ok: false, code: "invalid_input" })
})

test("the household's units change and show at once", async () => {
	const { fake, runner, shown } = setup()
	const result = await runner.run(
		"set_measurement_system",
		{ measurementSystem: "us" },
		{ source: "pointer" },
	)
	expect(result).toMatchObject({ ok: true, summary: "Units: US" })
	await fake.settle()
	expect(shown()?.measurementSystem).toBe("us")
})
