import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import type { silenceVoiceInput } from "../actions/inputs"
import { voiceController } from "../room"

/** Tap to silence (native tapToSilence): Buna stops talking; the call keeps listening. */
const handler: ActionHandler<z.output<typeof silenceVoiceInput>> = {
	async run() {
		const controller = voiceController()
		if (controller?.getSnapshot().connection.state !== "live")
			return { ok: false, code: "voice_not_live", message: "There is no voice session right now." }
		controller.tapToSilence()
		return { ok: true, summary: "Buna stopped talking" }
	},
}

export default handler
