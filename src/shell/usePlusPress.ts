// The "+" circle's press, bound to the runner and the call status (src/shell/plus-press.ts holds
// the rules). Spread `handlers` on the circle and call `click` from its click; the phone's circle
// and the desktop sidebar + share it.
import { type MouseEvent, type PointerEvent, useEffect, useMemo, useRef } from "react"
import { useRunner } from "@/actions"
import { assistantAvailable, useAssistant } from "@/backend"
import { useVoiceStatus } from "@/domains/voice"
import { createPlusPress, plusLabel } from "./plus-press"

export type PlusPress = ReturnType<typeof usePlusPress>

export function usePlusPress() {
	const runner = useRunner()
	const voice = useVoiceStatus()
	const assistant = useAssistant()
	const live = voice.state === "live" || voice.state === "connecting"
	const liveNow = useRef(live)
	liveNow.current = live
	const press = useMemo(
		() =>
			createPlusPress({
				run: (next) => void runner.run(next.name, next.input, { source: next.source }),
				live: () => liveNow.current,
				// Without the assistant a hold is only a tap: there is no one to talk to.
				canTalk: assistantAvailable,
			}),
		[runner],
	)
	useEffect(() => () => press.dispose(), [press])
	return {
		live,
		label: plusLabel(live, assistant),
		handlers: {
			onPointerDown: (event: PointerEvent) => {
				if (event.button === 0) press.down()
			},
			onPointerUp: press.release,
			onPointerLeave: press.release,
			onPointerCancel: press.release,
			// A held press is a call, not the browser's callout or context menu.
			onContextMenu: (event: MouseEvent) => event.preventDefault(),
		},
		/** A click with `detail` 0 came from Enter or Space. */
		click: (event: { detail: number }) => press.click({ keyboard: event.detail === 0 }),
	}
}

/** No callout, selection or double-tap zoom on a held circle. */
export const HOLDABLE = "touch-manipulation select-none [-webkit-touch-callout:none]"
