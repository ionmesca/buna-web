// The kill switch's build and device layers, and the one-time consent, on an in-memory store.
import { expect, test } from "vitest"
import { startVoice } from "../room"
import { voiceSurface } from "./status"
import {
	acceptVoiceConsent,
	hasVoiceConsent,
	VOICE_CONSENT_KEY,
	VOICE_DISABLED_KEY,
	voiceAllowed,
} from "./switch"

function memory(throws = false) {
	const values = new Map<string, string>()
	return {
		values,
		getItem(key: string) {
			if (throws) throw new Error("denied")
			return values.get(key) ?? null
		},
		setItem(key: string, value: string) {
			if (throws) throw new Error("denied")
			values.set(key, value)
		},
		removeItem(key: string) {
			values.delete(key)
		},
	}
}

test("voice is off unless the build turns it on", () => {
	expect(voiceAllowed({ buildEnabled: false, search: "?voice=on", store: memory() })).toBe(false)
	expect(voiceAllowed({ buildEnabled: true, search: "", store: memory() })).toBe(true)
})

test("?voice=off switches this device off until ?voice=on", () => {
	const store = memory()
	expect(voiceAllowed({ buildEnabled: true, search: "?voice=off", store })).toBe(false)
	expect(store.values.get(VOICE_DISABLED_KEY)).toBe("1")
	expect(voiceAllowed({ buildEnabled: true, search: "", store })).toBe(false)
	expect(voiceAllowed({ buildEnabled: true, search: "?voice=on", store })).toBe(true)
	expect(voiceAllowed({ buildEnabled: true, search: "", store })).toBe(true)
})

test("?voice=off holds for the page even when storage refuses", () => {
	expect(voiceAllowed({ buildEnabled: true, search: "?voice=off", store: memory(true) })).toBe(
		false,
	)
})

test("consent is stored once, as the moment it was given", () => {
	const store = memory()
	expect(hasVoiceConsent(store)).toBe(false)
	acceptVoiceConsent(1000, store)
	acceptVoiceConsent(2000, store)
	expect(store.values.get(VOICE_CONSENT_KEY)).toBe("1000")
	expect(hasVoiceConsent(store)).toBe(true)
})

test("with voice off for the build, a start neither asks for consent nor starts", () => {
	voiceSurface.reset()
	expect(startVoice()).toBe("disabled")
	expect(voiceSurface.get().consentRequested).toBe(false)
})
