import type { ActionHandler } from "@/actions"
import { scopeChanges } from "../actions/scope-changes"
import { startVoice } from "../room"

const COPY = {
	disabled: "Voice is off on this device.",
	unready: "Voice is still loading. Try again in a moment.",
} as const

/**
 * Talk, pressed when voice's scope had changed `pressedAt` times (null: before voice knew whose page
 * it was, which reads as still loading, as a press before the room binds does). A change since (a
 * household switch, a sign-out, another person) means the press was someone else's: it ends as the
 * runner's own cancelled run does, quietly and with nothing sent, and never opens the mic.
 */
export function talkPressedAt(pressedAt: number | null): ActionHandler<Record<string, never>> {
	return {
		async run() {
			if (pressedAt === null) return { ok: false, code: "voice_unready", message: COPY.unready }
			if (scopeChanges() !== pressedAt)
				return { ok: false, code: "cancelled", message: "Nothing was sent." }
			const answer = startVoice()
			if (answer === "disabled" || answer === "unready")
				return { ok: false, code: `voice_${answer}`, message: COPY[answer] }
			return {
				ok: true,
				summary: answer === "consent" ? "Waiting for your go-ahead" : "Connecting…",
			}
		},
	}
}
