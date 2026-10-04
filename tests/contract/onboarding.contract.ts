// Onboarding's reads against the local backend: every answer onboarding parses (getState, Chat's
// first-plan cards, the context documents, the plan sources) fits our edge schemas, and an invalid
// Keep off pick is refused before anything is sent. Read-only on purpose: the seeded household is
// shared by every package, and a stray safety line would change their plans. The write path (claim,
// set up, suggest, plan) runs on the pristine lane in e2e/onboarding.spec.ts.
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { api } from "@/backend"
import {
	catalogStatsSchema,
	chatMessagesSchema,
	contextDocsSchema,
	FIRST_PLAN_MODEL,
	onboardingStateSchema,
	preflightSchema,
	recommendationCardSchema,
} from "@/backend/schemas/onboarding"
import { type ContractApp, contractApp, contractSkipReason } from "./_harness"

const skip = await contractSkipReason()
if (skip) console.info(`onboarding contract skipped: ${skip}`)

describe.skipIf(skip !== null)("onboarding on the local backend", () => {
	let app: ContractApp
	beforeAll(async () => {
		app = await contractApp()
	})
	afterAll(() => app?.close())

	test("getState, the context documents and the plan sources parse", async () => {
		const state = onboardingStateSchema.parse(
			await app.client.query(api.agent.onboarding.getState, {}),
		)
		expect(typeof state.isFirstSession).toBe("boolean")
		const docs = contextDocsSchema.parse(await app.client.query(api.context.docs.read_context, {}))
		expect(docs.docs.map((doc) => doc.kind).sort()).toEqual([
			"household",
			"now",
			"people",
			"safety",
		])
		expect(typeof (await app.client.query(api.recipes.count, {}))).toBe("number")
		expect(
			catalogStatsSchema.parse(await app.client.query(api.catalog.stats, {})).total,
		).toBeTypeOf("number")
		// The local lane has no search key (plan 1.11), so the web-search door stays shut there.
		const preflight = preflightSchema.parse(
			await app.client.query(api.agent.preflight.getAgentPreflight, {}),
		)
		expect(preflight.webSearch.configured).toBe(false)
	})

	test("Chat's messages parse, and any first-plan cards in them read as cards", async () => {
		const { messages } = chatMessagesSchema.parse(
			await app.client.query(api.agent.chat.listMessages, { limit: 50 }),
		)
		for (const message of messages.filter((m) => m.model === FIRST_PLAN_MODEL))
			for (const result of message.results)
				expect(recommendationCardSchema.parse(result)).toMatchObject({ id: expect.any(String) })
	})

	test("a Keep off pick for someone not at the table is refused before anything is sent", async () => {
		const result = await app.runner.run(
			"set_up_household",
			{ people: [{ name: "Ana" }], keepOff: [{ item: "Milk", who: "Nobody here" }] },
			{ source: "test" },
		)
		expect(result).toMatchObject({ ok: false, code: "invalid_input", outcome: "not_sent" })
	})
})
