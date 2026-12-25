import { expect, test } from "vitest"
import type { ChatTransport, ChatTurnRequest } from "@/backend"
import { justChanged } from "@/lib/just-changed"
import { streamTurn } from "./turn-stream"

test("what a turn changes is noted while it streams, for the lists that light it up", async () => {
	const transport = {
		send: async (_request, { onEvent }) => {
			const change = { kind: "plan_slot", date: "2026-12-26", mealType: "Dinner" }
			onEvent({ type: "change", change })
			return { status: "aborted", sent: true }
		},
	} as ChatTransport
	const hooks = { change() {}, current: () => undefined, closed() {} }
	await streamTurn(transport, {} as ChatTurnRequest, new AbortController().signal, hooks)
	expect([...justChanged().keys()]).toEqual(["2026-12-26:dinner"])
})
