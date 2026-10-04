// A voice call, as Chat shows it (S9 owns the call; docs/decisions/2026-10-04-s8-voice-in-chat.md).
// While a call is up its pill sits on the composer: the reading, Mute and ✕ (native keeps the pill in
// the composer row). The note about a call that ended in the background is S9's capsule, fixed above
// the tab bar; Chat publishes how far its composer reaches up the viewport (`--chat-composer-clear`)
// so the capsule floats above the composer instead of over it.
import { type RefObject, useLayoutEffect } from "react"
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

/** How far `stack` (the composer and anything on it) reaches up from the viewport's bottom. */
export function useComposerClearance(stack: RefObject<HTMLElement | null>) {
	// Measured again when a note arrives: the phone sheet slides in, so its first reading is low.
	const { notice } = useVoiceSurface()
	// biome-ignore lint/correctness/useExhaustiveDependencies: a note arriving is a reason to measure
	useLayoutEffect(() => {
		const el = stack.current
		if (!el) return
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
	}, [stack, notice])
}
