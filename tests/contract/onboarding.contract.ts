// Onboarding's reads against the local backend: every answer onboarding parses (getState, the kitchen,
// the dishes to choose from) fits our edge schemas, and a set-up with nobody in it is refused before
// anything is sent. Read-only on purpose: the seeded household is shared by every package, and a stray
// safety line would change their plans. The write path runs on the pristine lane in
// e2e/pristine/onboarding.spec.ts.
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { api } from "@/backend"
import { boardSchema, kitchenSchema } from "@/backend/schemas/kitchen"
import { onboardingStateSchema } from "@/backend/schemas/onboarding"
import { type ContractApp, contractApp, contractSkipReason } from "./_harness"

const skip = await contractSkipReason()
if (skip) console.info(`onboarding contract skipped: ${skip}`)

describe.skipIf(skip !== null)("onboarding on the local backend", () => {
	let app: ContractApp
	beforeAll(async () => {
		app = await contractApp()
	})
	afterAll(() => app?.close())

	test("getState parses", async () => {
		const state = onboardingStateSchema.parse(
			await app.client.query(api.agent.onboarding.getState, {}),
		)
		expect(typeof state.isFirstSession).toBe("boolean")
	})

	test("the kitchen parses, the signed-in person first in it", async () => {
		const kitchen = kitchenSchema.parse(await app.client.query(api.kitchen.get, {}))
		expect(kitchen.people[0]).toMatchObject({ you: true, picture: expect.stringMatching(/^\w/) })
		expect(kitchen.people.filter((person) => person.you)).toHaveLength(1)
	})

	test("the dishes parse, twelve at most and none twice", async () => {
		const { dishes } = boardSchema.parse(await app.client.query(api.kitchen.board, {}))
		expect(dishes.length).toBeLessThanOrEqual(12)
		expect(new Set(dishes.map((dish) => dish.key)).size).toBe(dishes.length)
	})

	test("a kitchen with nobody in it is refused before anything is sent", async () => {
		const result = await app.runner.run("set_up_kitchen", { people: [] }, { source: "test" })
		expect(result).toMatchObject({ ok: false, code: "invalid_input", outcome: "not_sent" })
	})
})
