// A voice call, as Chat shows it (S9 owns the call; docs/decisions/2026-10-04-s8-voice-in-chat.md).
// While a call is up its pill sits on the composer: the reading, Mute and ✕ (native keeps the pill in
// the composer row). The note about a call that ended in the background is S9's capsule, fixed above
// the tab bar; Chat publishes how far its composer reaches up the viewport (`--chat-composer-clear`)
// so the capsule floats above the composer instead of over it.
import { useCallback, useLayoutEffect } from "react"
import { useVoiceStatus, useVoiceSurface, VoicePill } from "@/domains/voice"

const CLEAR = "--chat-composer-clear"

/** The call's pill, or nothing when no call is up (the pill's chunk loads with the first call). */
export function CallPill() {
	const status = useVoiceStatus()
	if (status.state === "idle") return null
	return <VoicePill className="mb-xs" />
}

/** Every composer stack on screen (the room and a panel can both be up for a moment). */
const stacks = new Set<HTMLElement>()

/** Publishes the highest reach of any mounted composer, or drops the variable when none is left. */
function publish() {
	const root = document.documentElement
	if (stacks.size === 0) {
		root.style.removeProperty(CLEAR)
		return
	}
	const reach = Math.max(
		0,
		...[...stacks].map((el) => window.innerHeight - el.getBoundingClientRect().top),
	)
	root.style.setProperty(CLEAR, `${Math.round(reach)}px`)
}

/**
 * A ref for the composer stack (the composer and anything on it): while that element is mounted,
 * how far it reaches up from the viewport's bottom is published. A callback ref, so a composer
 * that comes and goes with the gate is followed.
 */
export function useComposerClearance(): (el: HTMLElement | null) => (() => void) | undefined {
	// Measured again when a note arrives: the phone sheet slides in, so its first reading is low.
	const { notice } = useVoiceSurface()
	useLayoutEffect(() => {
		if (notice) publish()
	}, [notice])
	return useCallback((el: HTMLElement | null) => {
		if (!el) return undefined
		stacks.add(el)
		publish()
		const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(publish)
		observer?.observe(el)
		window.addEventListener("resize", publish)
		return () => {
			observer?.disconnect()
			window.removeEventListener("resize", publish)
			stacks.delete(el)
			publish()
		}
	}, [])
}
