// The call controls (end, mute, silence) apply only while a call is up, so the palette and the
// runner never offer them with no call; talking to Buna applies whenever voice is on (POL F82).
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

test("while a call connects, runs, closes or shows why it could not start, its controls apply", () => {
	for (const status of [
		{ state: "connecting", reconnecting: false },
		{ state: "ending" },
		{ state: "unavailable", reason: "Voice isn't enabled for this household yet." },
	] as const) {
		voiceSurface.set({ status })
		expect([endVoice, muteVoice, silenceVoice].map(applies)).toEqual([true, true, true])
	}
})
