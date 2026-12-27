// What Plan ahead asks the person's own agent, and which key counts as an agent of theirs.
import { expect, test } from "vitest"
import type { ActionContext } from "@/actions"
import { createFakeBackend } from "@/backend/fake"
import { seedHousehold } from "../../../fixtures/household"
import { planAheadRequest, readOwnAgent } from "./own-agent"

const NONE = { servings: null, weeknightMaxMinutes: null, weekendMaxMinutes: null }

test("the request carries the household's own numbers, and leaves out what nobody set", () => {
	expect(planAheadRequest(NONE)).toBe(
		"Plan our dinners for the next five days in Buna. Leave what's planned already, and suggest the meals so we can confirm them.",
	)
	expect(planAheadRequest({ servings: 4, weeknightMaxMinutes: 45, weekendMaxMinutes: 90 })).toBe(
		"Plan our dinners for the next five days in Buna. Cook for 4. Take up to 45 minutes on weeknights and 90 at the weekend. Leave what's planned already, and suggest the meals so we can confirm them.",
	)
	expect(planAheadRequest({ ...NONE, weekendMaxMinutes: 90 })).toContain(
		"Take up to 90 minutes at the weekend.",
	)
})

test("their agent is the key used last, never one unused or one that only reads", async () => {
	const fake = createFakeBackend()
	const { userIds } = seedHousehold(fake.db)
	const key = (label: string, lastUsedAt?: number, tokenClass = "full") =>
		fake.db.insert("bearerTokens", {
			userId: userIds.ana,
			label,
			tokenClass,
			createdAt: 1,
			lastUsedAt,
		})
	const read = () => readOwnAgent(fake.client as unknown as ActionContext["backend"])
	key("Never used")
	key("Kitchen display", 20, "readonly")
	expect(await read()).toBeNull()
	key("Codex", 5)
	key("Claude Code", 9)
	expect(await read()).toMatchObject({
		name: "Claude Code",
		request: expect.stringContaining("Cook for "),
	})
})
