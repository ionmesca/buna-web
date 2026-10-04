// stop_reply: lets go of the reply streaming now. What Buna already changed stays (each change has
// its receipt and Undo); whatever the backend keeps of the reply lands in the thread.
import type { ActionHandler } from "@/actions"
import { boundChatStore } from "../session"

const handler: ActionHandler<Record<string, never>> = {
	async run() {
		const stopped = boundChatStore()?.stop() ?? false
		return { ok: true, summary: stopped ? "Stopped" : "Nothing to stop" }
	},
}

export default handler
