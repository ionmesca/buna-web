import type { ActionHandler } from "@/actions"
import { voiceController } from "../room"

const handler: ActionHandler<Record<string, never>> = {
	async run() {
		voiceController()?.stop()
		return { ok: true, summary: "Voice ended" }
	},
}

export default handler
