// What the composer's field does besides its look: its send, where focus goes when its one control
// changes, and the door to a call.
import {
	type FocusEvent,
	type KeyboardEvent,
	type RefObject,
	useLayoutEffect,
	useRef,
	useState,
} from "react"
import { useRunner } from "@/actions"
import { useScreenContextStore } from "@/context"
import { focusInPlace, useKeyboardInPlace } from "@/design-system/primitives/sheet-keyboard"
import { useVoiceStatus } from "@/domains/voice"
import type { ChatDraft } from "../draft"
import { captureChatScope } from "../status"
import type { SlotKind } from "./ComposerSlot"

/**
 * Voice is S9's: offered only when its action is registered and available on this page, and no call
 * is up. Not `wanted` in Cook's field. `onTalk` runs once the call is asked for (the "+" sheet closes, as native's does).
 */
export function useVoiceDoor(wanted: boolean, onTalk?: () => void): (() => void) | undefined {
	const runner = useRunner()
	const screen = useScreenContextStore()
	const call = useVoiceStatus()
	const def = runner.registry.get("talk_to_buna")
	if (!wanted || call.state !== "idle" || !def || (def.available && !def.available({ screen })))
		return undefined
	return () => {
		void runner.run("talk_to_buna", {}, { source: "pointer" })
		onTalk?.()
	}
}

/**
 * The slot's control is replaced when its kind changes, and a removed button takes keyboard focus
 * with it. When the keyboard had the slot, focus comes back to the field (to type the next
 * message). A tap or a click is left alone, so a phone never opens its keyboard on its own.
 */
export function useSlotFocus(field: RefObject<HTMLTextAreaElement | null>, kind: SlotKind) {
	const onSlot = useRef(false)
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs after each swap of the slot
	useLayoutEffect(() => {
		const el = field.current
		if (!onSlot.current || !el) return
		onSlot.current = false
		if (!el.form?.contains(document.activeElement)) el.focus({ preventScroll: true })
	}, [field, kind])
	return {
		// A removed element fires no blur, so a focused control that left still counts as "on".
		onFocus: (event: FocusEvent<HTMLFormElement>) => {
			const target: Element = event.target
			onSlot.current = target !== field.current && target.matches(":focus-visible")
		},
		onBlur: (event: FocusEvent<HTMLFormElement>) => {
			if (!event.currentTarget.contains(event.relatedTarget)) onSlot.current = false
		},
	}
}

/** A finger's screen: focus there raises the keyboard, so the field waits to be asked. */
const touchFirst = () => window.matchMedia("(pointer: coarse)").matches

/** Focus that never moves the page: when the keyboard comes up, and where that is wanted, on mount and when it is asked for again (not
 *  the autoFocus attribute: its focus() once lifted the whole desktop frame). */
export function useFocusInPlace(
	field: RefObject<HTMLTextAreaElement | null>,
	{ inBar, wanted }: { inBar: boolean; wanted: boolean | number | undefined },
) {
	useKeyboardInPlace(field, inBar)
	useLayoutEffect(() => {
		if (wanted && !touchFirst()) focusInPlace(field.current)
	}, [field, wanted])
}

/** Whether the Tab key brought the focus: it lets go inside the field it went to. */
export function useTabbed() {
	const [tabbed, setTabbed] = useState(false)
	const handlers = {
		onKeyUp: (event: KeyboardEvent) => event.key === "Tab" && setTabbed(true),
		onBlur: () => setTabbed(false),
	}
	return [tabbed, handlers] as const
}

/**
 * Enter sends, Shift+Enter adds a line, and an IME composition is never cut. `take` clears the
 * field and sends; words a check refused before they left come back, unless something new was
 * typed meanwhile, or Chat has moved to someone else or another household.
 */
export function useSend(
	draft: ChatDraft,
	canSend: boolean,
	take: () => { text: string; reached: Promise<boolean> },
) {
	const send = () => {
		if (!canSend) return
		const stillHere = captureChatScope()
		const { text, reached } = take()
		void Promise.resolve(reached).then((ok) => {
			if (ok === false && stillHere() && draft.get() === "") draft.set(text)
		})
	}
	const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
		if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
		event.preventDefault()
		send()
	}
	return { send, onKeyDown }
}
