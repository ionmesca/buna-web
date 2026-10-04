// The call controls apply only while they can act, so the palette and the runner never offer them
// idle: End while a call or its notice is up, Mute and Stop Buna talking only on a live call;
// talking to Buna applies whenever voice is on (POL F82).
import { afterEach, expect, test, vi } from "vitest"
import { createScreenContext } from "@/context"
import { endVoice, muteVoice, silenceVoice, talkToBuna } from "./index"
import { voiceSurface } from "./status"

vi.mock("./switch", async (original) => ({
	...(await original<typeof import("./switch")>()),
	voiceEnabled: () => true,
}))

afterEach(() => voiceSurface.set({ status: { state: "idle" } }))

const screen = createScreenContext()
const applies = (def: { available?: (ctx: { screen: typeof screen }) => boolean }) =>
	def.available?.({ screen }) ?? true

test("with no call, only Talk to Buna applies", () => {
	expect(applies(talkToBuna)).toBe(true)
	expect([endVoice, muteVoice, silenceVoice].map(applies)).toEqual([false, false, false])
})

test("while a call connects, closes or shows why it could not start, only End applies (it dismisses the notice)", () => {
	for (const status of [
		{ state: "connecting", reconnecting: false },
		{ state: "ending" },
		{ state: "error", phase: { kind: "connecting" } },
		{ state: "unavailable", reason: "Voice isn't enabled for this household yet." },
	] as const) {
		voiceSurface.set({ status })
		expect([endVoice, muteVoice, silenceVoice].map(applies)).toEqual([true, false, false])
	}
})

test("while a call is live, End, Mute and Stop Buna talking all apply", () => {
	voiceSurface.set({
		status: {
			state: "live",
			muted: false,
			turn: "listening",
			phase: { kind: "listening", words: "" },
		},
	})
	expect([endVoice, muteVoice, silenceVoice].map(applies)).toEqual([true, true, true])
})
