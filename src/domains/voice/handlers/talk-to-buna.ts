import type { ActionHandler } from "@/actions"
import { startVoice } from "../room"

const COPY = {
	disabled: "Voice is off on this device.",
	unready: "Voice is still loading. Try again in a moment.",
} as const

const handler: ActionHandler<Record<string, never>> = {
	async run() {
		const answer = startVoice()
		if (answer === "disabled" || answer === "unready")
			return { ok: false, code: `voice_${answer}`, message: COPY[answer] }
		return { ok: true, summary: answer === "consent" ? "Waiting for your go-ahead" : "Connecting…" }
	},
}

export default handler
