// Voice's actions (metadata; handlers load with the voice room). This folder is all the voice room
// puts in the first chunk (scripts/check-dist.ts allows a lazy room's `actions/`): the action
// metadata, the kill switch and consent (switch.ts), and the status the shell reads (status.ts).
// The actions drive the person's own microphone and call, so a browser agent never gets them
// (`agent: false`). Each is available only when voice is on for this build and device and the
// install has the assistant; the server's own gates answer on start.

import { defineAction } from "@/actions"
import { assistantAvailable } from "@/backend"
import { endVoiceInput, muteVoiceInput, silenceVoiceInput, talkToBunaInput } from "./inputs"
import { scopeChanges } from "./scope-changes"
import { voiceSurface } from "./status"
import { voiceEnabled } from "./switch"

const available = () => voiceEnabled() && assistantAvailable()

/** End applies while a call or its notice is on screen (connecting, live, failed, unavailable or
 *  closing; End is also how the notice is dismissed); Mute and Stop Buna talking only on a live
 *  call. So the palette never offers them where they cannot act (POL F82). */
const CALL_UP = new Set(["connecting", "live", "error", "unavailable", "ending"])
const inCall = () => voiceEnabled() && CALL_UP.has(voiceSurface.get().status.state)
const live = () => voiceEnabled() && voiceSurface.get().status.state === "live"

export const talkToBuna = defineAction({
	name: "talk_to_buna",
	title: "Talk to Buna",
	description:
		"Use when the person wants to talk to Buna out loud. Starts a voice call on the page they are on; the first time, it asks for their consent before anything is sent.",
	phase: "ui",
	input: talkToBunaInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	available,
	// The runner asks for the code when Talk is pressed: the scope is noted then, and a run whose
	// code arrives after a switch or a sign-out ends quietly instead of starting in the next scope.
	load: () => {
		const pressedAt = scopeChanges()
		return import("../handlers/talk-to-buna").then((m) => ({ default: m.talkPressedAt(pressedAt) }))
	},
})

export const endVoice = defineAction({
	name: "end_voice",
	title: "End voice session",
	description:
		"Use when the person wants to stop talking to Buna. Ends the call; anything Buna was already doing still lands in the chat.",
	phase: "ui",
	input: endVoiceInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	available: inCall,
	load: () => import("../handlers/end-voice"),
})

export const muteVoice = defineAction({
	name: "mute_voice",
	title: "Mute microphone",
	description:
		"Use when the person wants Buna to stop hearing them for a moment without ending the call.",
	phase: "ui",
	input: muteVoiceInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	available: live,
	load: () => import("../handlers/mute-voice"),
})

export const silenceVoice = defineAction({
	name: "silence_voice",
	title: "Stop Buna talking",
	description:
		"Use when Buna is speaking on a voice call and the person wants it to stop. The call stays on and keeps listening.",
	phase: "ui",
	input: silenceVoiceInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	available: live,
	load: () => import("../handlers/silence-voice"),
})
