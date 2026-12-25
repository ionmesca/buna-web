// On an install without Buna's assistant, plan_ahead run by name (a Plan link, the + tile, the
// palette) copies the prompt and goes nowhere; Ask never opens.
import { afterEach, expect, test, vi } from "vitest"
import { createRegistry, createRunner } from "@/actions"
import { createFakeBackend } from "@/backend/fake"
import { createScreenContext } from "@/context"
import { shellActions } from "./actions"
import { PLAN_AHEAD_PROMPT } from "./plan-ahead"

vi.mock("@/backend", async (original) => ({
	...(await original<typeof import("@/backend")>()),
	assistantAvailable: () => false,
}))

afterEach(() => vi.unstubAllGlobals())

test("plan_ahead copies the prompt for the person's own agent and navigates nowhere", async () => {
	const copied: string[] = []
	vi.stubGlobal("navigator", {
		clipboard: { writeText: async (text: string) => void copied.push(text) },
	})
	const visited: string[] = []
	const runner = createRunner({
		registry: createRegistry(shellActions),
		client: createFakeBackend().client,
		screen: createScreenContext(),
		navigate: (to) => visited.push(to),
	})
	expect(await runner.run("plan_ahead", {}, { source: "plus" })).toMatchObject({ ok: true })
	expect(copied).toEqual([PLAN_AHEAD_PROMPT])
	expect(visited).toEqual([])
})
