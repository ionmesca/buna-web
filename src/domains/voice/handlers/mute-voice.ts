import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import type { muteVoiceInput } from "../actions/inputs"
import { voiceController } from "../room"

const handler: ActionHandler<z.output<typeof muteVoiceInput>> = {
	async run(_ctx, input) {
		const controller = voiceController()
		if (controller?.getSnapshot().connection.state !== "live")
			return { ok: false, code: "voice_not_live", message: "There is no voice session to mute." }
		if (input.muted === undefined || input.muted !== controller.getSnapshot().muted)
			controller.toggleMute()
		const muted = controller.getSnapshot().muted
		return { ok: true, summary: muted ? "Microphone off" : "Microphone on" }
	},
}

export default handler
