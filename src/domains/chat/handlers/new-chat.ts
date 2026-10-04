// new_chat: files the open sitting to History (agent/sessions:fileSession) and cuts the room to a
// fresh start. The cut sits at the newest row the backend holds, so it never depends on this
// device's clock, and it happens even when filing fails: a fresh start is never blocked by the
// network (native AgentChatView.startNewSession).
import type { ActionHandler } from "@/actions"
import { api } from "@/backend"
import { boundChatStore } from "../session"

const newestCreatedAt = (page: unknown): number => {
	const messages = (page as { messages?: Array<{ createdAt?: unknown }> } | null)?.messages ?? []
	const times = messages.map((m) => (typeof m.createdAt === "number" ? m.createdAt : 0))
	return Math.max(0, ...times)
}

const handler: ActionHandler<Record<string, never>> = {
	async run(ctx) {
		const page = await ctx.backend.query(api.agent.chat.listMessages, { limit: 1 })
		boundChatStore()?.cut(newestCreatedAt(page))
		try {
			const filed = await ctx.backend.mutation(api.agent.sessions.fileSession, {})
			const data = { filedSessionId: filed.filedSessionId as string | null, filed: true }
			return { ok: true, summary: "New chat", data }
		} catch {
			return { ok: true, summary: "New chat", data: { filedSessionId: null, filed: false } }
		}
	},
}

export default handler
