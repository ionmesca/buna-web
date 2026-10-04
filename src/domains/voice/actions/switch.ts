// Whether voice may run on this device, and the one-time consent (plan 1.9, voice scout §4 and §6).
// Small and loaded up front: the catalogue's `available` and the shell read it before the voice room.
//
// Kill switch, widest to narrowest: the server (`s2s_disabled`, `engine_realtime`: the start answer
// reads as not enabled), the build or deployment (`VITE_BUNA_VOICE` / `config.js` voice, off unless
// "on"), and this device (`?voice=off` stores `buna.voice.disabled`, `?voice=on` clears it; the
// native `-voiceOff` / `-voiceOn`). `voiceEnabled()` is the one check every start goes through.
import { runtimeConfig } from "@/backend"

export const VOICE_DISABLED_KEY = "buna.voice.disabled"
export const VOICE_CONSENT_KEY = "buna.voice.consent.acceptedAt"

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">

function storage(): Store | null {
	try {
		return typeof window === "undefined" ? null : window.localStorage
	} catch {
		return null
	}
}

/** Applies `?voice=off|on` from a URL search string to the device flag. */
export function applyVoiceParam(search: string, store: Store | null = storage()): void {
	const value = new URLSearchParams(search).get("voice")
	try {
		if (value === "off") store?.setItem(VOICE_DISABLED_KEY, "1")
		if (value === "on") store?.removeItem(VOICE_DISABLED_KEY)
	} catch {
		// Storage refused (a private window): the param still holds for this page via the search.
	}
}

export interface VoiceSwitchInput {
	buildEnabled: boolean
	search: string
	store: Store | null
}

/** The build allows voice and this device has not switched it off. */
export function voiceAllowed({ buildEnabled, search, store }: VoiceSwitchInput): boolean {
	if (!buildEnabled) return false
	applyVoiceParam(search, store)
	const param = new URLSearchParams(search).get("voice")
	if (param === "off") return false
	try {
		return store?.getItem(VOICE_DISABLED_KEY) !== "1"
	} catch {
		return true
	}
}

/** The app's answer: build flag from the runtime config, device flag from this browser. */
export function voiceEnabled(): boolean {
	const config = runtimeConfig()
	return voiceAllowed({
		buildEnabled: config.status !== "missing" && config.voice,
		search: typeof window === "undefined" ? "" : window.location.search,
		store: storage(),
	})
}

// Acceptance on a page whose storage refuses still counts for that page.
let acceptedHere = false

/** True once this device accepted the voice disclosure. Unreadable storage means ask again. */
export function hasVoiceConsent(store: Store | null = storage()): boolean {
	if (acceptedHere) return true
	try {
		return Boolean(store?.getItem(VOICE_CONSENT_KEY))
	} catch {
		return false
	}
}

/** Records acceptance (idempotent), as the moment it happened. */
export function acceptVoiceConsent(now: number, store: Store | null = storage()): void {
	acceptedHere = true
	try {
		if (!store?.getItem(VOICE_CONSENT_KEY)) store?.setItem(VOICE_CONSENT_KEY, String(now))
	} catch {
		// Storage refused: the sheet shows again next time, and this call still sends consent.
	}
}
