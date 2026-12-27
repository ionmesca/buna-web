// What a press on the "+" circle does (pure; no React). Native: a tap opens the + sheet, a long
// press (450 ms) starts a voice call and its release opens nothing, and while a call is live or
// connecting the circle wears Voice's face and a tap opens Chat instead (OrbReading). The phone's
// circle and the desktop sidebar + both run through one controller, so they cannot disagree.
import type { ActionSource } from "@/actions"

export const LONG_PRESS_MS = 450

/** Without the assistant there is nobody to ask, so the + only adds. */
export const plusTitle = (assistant: boolean) => (assistant ? "Add or ask" : "Add")
export const LIVE_LABEL = "Voice is live, open Chat"

export function plusLabel(live: boolean, assistant = true): string {
	return live ? LIVE_LABEL : plusTitle(assistant)
}

export interface PlusRun {
	name: "open_plus" | "open_ask" | "talk_to_buna"
	input: Record<string, unknown>
	source: ActionSource
}

/** The tap's action. A keyboard-activated click is a keyboard source, so the + sheet appears at once. */
export function plusTap(live: boolean, keyboard: boolean): PlusRun {
	const source: ActionSource = keyboard ? "keyboard" : "pointer"
	return live
		? { name: "open_ask", input: { open: true }, source }
		: { name: "open_plus", input: {}, source }
}

export interface Timers {
	set(run: () => void, ms: number): unknown
	clear(handle: unknown): void
}

const realTimers: Timers = {
	set: (run, ms) => setTimeout(run, ms),
	clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
}

export interface PlusPress {
	/** Primary pointer down on the circle: the long-press clock starts. */
	down(): void
	/** Pointer up, left or cancelled: a press not yet long stops counting. */
	release(): void
	/** The button's click. Runs the tap, unless this press already became a long press. */
	click(options: { keyboard: boolean }): void
	/** Unmount: nothing fires later. */
	dispose(): void
}

export function createPlusPress({
	run,
	live,
	canTalk = () => true,
	delay = LONG_PRESS_MS,
	timers = realTimers,
}: {
	run(next: PlusRun): void
	live(): boolean
	/** Whether a hold may start a call (the install has the assistant); when not, it is a tap. */
	canTalk?(): boolean
	delay?: number
	timers?: Timers
}): PlusPress {
	let timer: unknown = null
	// Set when the long press fired; the click its release produces is swallowed. Cleared by the
	// next press, not by pointerleave: on touch, leave arrives between pointerup and click.
	let spoke = false
	const stop = () => {
		if (timer !== null) timers.clear(timer)
		timer = null
	}
	return {
		down() {
			stop()
			spoke = false
			if (!canTalk()) return
			timer = timers.set(() => {
				timer = null
				spoke = true
				run({ name: "talk_to_buna", input: {}, source: "pointer" })
			}, delay)
		},
		release: stop,
		click({ keyboard }) {
			stop()
			if (spoke && !keyboard) {
				spoke = false
				return
			}
			spoke = false
			run(plusTap(live(), keyboard))
		},
		dispose: stop,
	}
}
