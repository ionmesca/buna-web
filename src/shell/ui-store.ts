// The shell's own UI state: which overlay is up and whether Chat is on screen. Ephemeral by design
// (ADR 0006: the palette, the + sheet and the Shortcuts sheet stay out of the URL). One small
// external store, so the navigation actions (src/shell/actions.ts) and the frame read one truth.
import { useEffect, useSyncExternalStore } from "react"
import type { OwnAgent } from "@/domains/settings"
import type { VoiceHostProps } from "./slots"

export interface ShellUi {
	palette: boolean
	plus: boolean
	shortcuts: boolean
	/** Plan ahead where Buna has no assistant: what to send the person's own agent. */
	planAhead: boolean
	/** Their agent; null while none has connected, undefined while it is being read. */
	ownAgent: OwnAgent | null | undefined
	/** Opened from the keyboard or the palette: appears at once, no motion (motion.md §1.4). */
	instant: boolean
	/** How many Chat surfaces are mounted (the Chat route, an open Ask panel). */
	chatMounted: number
}

const INITIAL: ShellUi = {
	palette: false,
	plus: false,
	shortcuts: false,
	planAhead: false,
	ownAgent: null,
	instant: false,
	chatMounted: 0,
}

const CLOSED = { palette: false, plus: false, shortcuts: false, planAhead: false }

let state: ShellUi = INITIAL
const listeners = new Set<() => void>()

function set(next: Partial<ShellUi>) {
	state = { ...state, ...next }
	for (const listener of [...listeners]) listener()
}

export type Overlay = "palette" | "plus" | "shortcuts" | "planAhead"

export const shellUi = {
	get: () => state,
	subscribe(listener: () => void) {
		listeners.add(listener)
		return () => listeners.delete(listener)
	},
	/** Opens one overlay and closes the others: the shell shows one at a time. */
	open(overlay: Overlay, instant = false) {
		set({ ...CLOSED, instant, [overlay]: true })
	},
	/** Opens Plan ahead with the agent it is for. */
	openPlanAhead(ownAgent: OwnAgent | null | undefined, instant = false) {
		set({ ownAgent })
		shellUi.open("planAhead", instant)
	},
	/** Plan ahead opened before the agent was read: here it is. */
	fillPlanAhead(ownAgent: OwnAgent | null) {
		set({ ownAgent })
	},
	/** How the Ask panel moves next: a key acts at once, a pointer sees it slide. */
	pace(instant: boolean) {
		set({ instant })
	},
	close(overlay: Overlay) {
		if (state[overlay]) set({ [overlay]: false })
	},
	closeAll() {
		if (state.palette || state.plus || state.shortcuts || state.planAhead) set(CLOSED)
	},
	/** Marks a Chat surface on screen until the returned function runs. */
	markChat(): () => void {
		set({ chatMounted: state.chatMounted + 1 })
		let done = false
		return () => {
			if (done) return
			done = true
			set({ chatMounted: state.chatMounted - 1 })
		}
	},
	/** Tests only: back to nothing open. */
	reset() {
		state = INITIAL
		for (const listener of [...listeners]) listener()
	},
}

/** What Voice's host is told about the screen (src/shell/slots.ts › VoiceHostProps). */
export function voiceHostProps(ui: ShellUi): VoiceHostProps {
	return { chatOnScreen: ui.chatMounted > 0, plusOpen: ui.plus }
}

export function useShellUi(): ShellUi {
	return useSyncExternalStore(shellUi.subscribe, shellUi.get, shellUi.get)
}

/** A Chat surface calls this while mounted: success toasts stand down (the reply's receipt speaks). */
export function useChatOnScreen() {
	useEffect(() => shellUi.markChat(), [])
}
