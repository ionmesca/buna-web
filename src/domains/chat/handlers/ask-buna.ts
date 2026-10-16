// ask_buna: sends the words as one chat turn. The operation id is the turn's clientTurnId, the
// backend's idempotency key, so a retried send never asks twice. With `photo`, the staged photo
// goes up first and the turn carries it (photo-send.ts). Resolves once the backend took the
// turn (running, queued behind another, or recognised as a repeat); the reply streams into the
// page's chat store and then lands in agent/chat:listMessages.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import type { askBunaInput } from "../actions/inputs"
import { boundChatStore } from "../session"

type Input = z.output<typeof askBunaInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const store = boundChatStore()
		if (!store) return { ok: false, code: "chat_unavailable", message: "Open Chat to ask Buna." }
		const answer = await store.send(input.message, ctx.operationId, ctx.signal, input.photo)
		if (!answer.admitted) return { ok: false, code: answer.code, message: answer.message }
		const summary = answer.queued ? "Buna will answer after the reply before it" : "Sent to Buna"
		const data = { clientTurnId: ctx.operationId, queued: answer.queued }
		return answer.runId
			? { ok: true, summary, runId: answer.runId, data }
			: { ok: true, summary, data }
	},
}

export default handler
