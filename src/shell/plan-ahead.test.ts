// On an install without Buna's assistant, plan_ahead run by name (a Plan link, the + tile, the palette)
// opens the sheet for the person's own agent and goes nowhere; Ask never opens.
import { beforeEach, expect, test, vi } from "vitest"
import { createRegistry, createRunner } from "@/actions"
import { createFakeBackend } from "@/backend/fake"
import { createScreenContext } from "@/context"
import { seedHousehold } from "../../fixtures/household"
import { shellActions } from "./actions"
import { shellUi } from "./ui-store"

vi.mock("@/backend", async (original) => ({
	...(await original<typeof import("@/backend")>()),
	assistantAvailable: () => false,
}))

function household() {
	const fake = createFakeBackend()
	seedHousehold(fake.db)
	return fake.client
}

const opened = vi.spyOn(shellUi, "openPlanAhead")
beforeEach(() => opened.mockClear())

async function planAhead(client: ReturnType<typeof createFakeBackend>["client"]) {
	const visited: string[] = []
	const runner = createRunner({
		registry: createRegistry(shellActions),
		client,
		screen: createScreenContext(),
		navigate: (to) => visited.push(to),
	})
	const outcome = await runner.run("plan_ahead", {}, { source: "plus" })
	expect(visited).toEqual([])
	return outcome
}

test("with no agent connected, the sheet offers to connect one", async () => {
	expect(await planAhead(household())).toMatchObject({ ok: true })
	expect(opened).toHaveBeenCalledWith(null, false)
})

test("with one connected, the sheet has the words to send it", async () => {
	const client = household()
	const query = client.query.bind(client)
	vi.spyOn(client, "query").mockImplementation(((ref: never, args: never) =>
		query(ref, args).then((answer: unknown) =>
			Array.isArray(answer)
				? [
						{
							_id: "t1",
							label: "Claude Code",
							tokenClass: "full",
							createdAt: 1,
							lastUsedAt: 2,
						},
					]
				: answer,
		)) as never)
	await planAhead(client)
	expect(opened).toHaveBeenCalledWith(
		{
			name: "Claude Code",
			request: expect.stringMatching(/^Plan our dinners for the next five days in Buna\./),
		},
		false,
	)
})
