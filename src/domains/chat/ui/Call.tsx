// A voice call, as Chat shows it (S9 owns the call; docs/decisions/2026-10-04-s8-voice-in-chat.md).
// While a call is up its pill sits on the composer: the reading, Mute and ✕ (native keeps the pill in
// the composer row). The note about a call that ended in the background is S9's capsule, fixed above
// the tab bar; Chat publishes how far its composer reaches up the viewport (`--chat-composer-clear`)
// so the capsule floats above the composer instead of over it.
import { useCallback } from "react"
import { cn } from "@/design-system/cn"
import { useVoiceStatus, VoicePill } from "@/domains/voice"
import { KEYBOARD_INSET } from "./keyboard"

const CLEAR = "--chat-composer-clear"

/** The call's pill, when a call is up. The thread makes way for it, and closes up again after it, in
 *  one motion instead of a jump by its height (the pill's chunk loads with the first call). */
export function CallPill() {
	const up = useVoiceStatus().state !== "idle"
	return (
		<div
			className={cn(
				"transition-[height] duration-(--dur-snappy-expand) ease-snappy motion-reduce:transition-none",
				up ? "h-[calc(var(--chrome-height)+var(--spacing-sm))]" : "h-0",
			)}
		>
			{up ? <VoicePill className="animate-[chat-fade_var(--dur-color)_ease-out]" /> : null}
		</div>
	)
}

/** Every composer stack on screen (the room and a panel can both be up for a moment). */
const stacks = new Set<HTMLElement>()

/** Publishes the highest reach of any mounted composer, or drops the variable when none is left. The
 *  keyboard is added by name (keyboard.ts): it comes and goes without a change of size to hear about. */
function publish() {
	const root = document.documentElement
	if (stacks.size === 0) {
		root.style.removeProperty(CLEAR)
		return
	}
	const keyboard = Number.parseFloat(root.style.getPropertyValue(KEYBOARD_INSET)) || 0
	const reach = Math.max(
		0,
		...[...stacks].map((el) => window.innerHeight - el.getBoundingClientRect().top - keyboard),
	)
	root.style.setProperty(CLEAR, `calc(${Math.round(reach)}px + var(${KEYBOARD_INSET}, 0px))`)
}

/**
 * A ref for the composer stack (the composer and anything on it): while that element is mounted,
 * how far it reaches up from the viewport's bottom is published. A callback ref, so a composer
 * that comes and goes with the gate is followed.
 */
export function useComposerClearance(): (el: HTMLElement | null) => (() => void) | undefined {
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
