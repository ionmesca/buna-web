// A part someone opened that could not load (deferred.tsx: the palette, the + sheet, the
// Shortcuts sheet, a confirm question, a toast host only a reload can mend): instead of
// nothing, it closes, the focus stays with its trigger, and one calm line says so with Reload. A
// chunk that will not load while online is almost always a tab left open across a deploy
// (route-error-copy.ts). The line is the floating AckBar's face without its motion import: it has
// to draw precisely when other chunks will not load, so it lives in the first load and stays small.
// It stands one row above where acknowledgements do, so a toast never covers Reload.
import { type FocusEvent, useEffect, useRef, useSyncExternalStore } from "react"
import { Icon } from "@/design-system/icons/Icon"
import { useAskOpen } from "./ask-state"
import { isChunkLoadError } from "./route-error-copy"
import { useShellUi } from "./ui-store"

export const LOAD_TROUBLE = {
	updated: "Buna has been updated",
	other: "Couldn't open this",
} as const

/** What the line says, and which saying it is (each failure is announced afresh). */
let trouble: { kind: keyof typeof LOAD_TROUBLE; said: number } | null = null
let said = 0
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
	listeners.add(listener)
	return () => listeners.delete(listener)
}
function say(kind: keyof typeof LOAD_TROUBLE | null) {
	if (!kind && !trouble) return
	trouble = kind ? { kind, said: ++said } : null
	for (const listener of [...listeners]) listener()
}

/** For a part a person opened: a load that fails closes it (`close`) and says so. */
export function couldNotOpen(close: () => void) {
	return (error: unknown) => {
		close()
		globalThis.bunaTrouble?.("said", error)
		say(isChunkLoadError(error) && navigator.onLine ? "updated" : "other")
	}
}

/** An action's code that will not load after a deploy (updated.ts): says so, with Reload. */
export function sayUpdated() {
	say("updated")
}

/** Takes the line down (a new question is about to open; tests). */
export function clearLoadTrouble() {
	say(null)
}

const TARGET = "inline-grid min-h-(--touch-target) shrink-0 cursor-pointer place-items-center"

/** Mount once in the frame. Anything opening again takes the line down; it shows again if that
 *  fails too. */
export function LoadTrouble() {
	const now = useSyncExternalStore(subscribe, () => trouble)
	const ui = useShellUi()
	const open = [useAskOpen(), ui.palette, ui.plus, ui.shortcuts]
	const before = useRef(open)
	useEffect(() => {
		if (open.some((on, i) => on && !before.current[i])) say(null)
		before.current = open
	})
	// Where the keyboard came from, so a dismiss does not drop the focus on the page.
	const cameFrom = useRef<HTMLElement | null>(null)
	if (!now) return null
	return (
		<div className="pointer-events-none fixed inset-x-(--chrome-edge-inset) bottom-[calc(var(--chrome-footprint,calc(var(--chrome-height)+var(--chrome-bottom-inset)))+2*var(--chrome-stack-gap)+--spacing(12)+env(safe-area-inset-bottom))] z-50 grid justify-items-center desktop:right-[calc(var(--content-right,0px)+var(--spacing-lg))] desktop:left-[calc(var(--content-left,0px)+var(--spacing-lg))] desktop:bottom-[calc(var(--content-bottom,0px)+var(--spacing-lg)+var(--chrome-stack-gap)+--spacing(12))]">
			<div
				role="alert"
				onFocus={(event: FocusEvent<HTMLDivElement>) => {
					const from = event.relatedTarget
					if (from instanceof HTMLElement && !event.currentTarget.contains(from))
						cameFrom.current = from
				}}
				className="material-chrome pointer-events-auto inline-flex min-h-12 max-w-full items-center gap-xs rounded-capsule pr-xs pl-lg [box-shadow:var(--shadow-bar),var(--shadow-hairline),var(--shadow-top-light)]"
			>
				{/* New words for each saying, so it is announced again; the buttons (and a focus on
				    them) stay. */}
				<span
					key={now.said}
					className="min-w-0 flex-1 truncate py-sm text-subtitle text-label-primary"
				>
					{LOAD_TROUBLE[now.kind]}
				</span>
				<button
					type="button"
					className={`${TARGET} px-sm text-subtitle-strong text-action-ordinary`}
					onClick={() => window.location.reload()}
				>
					Reload
				</button>
				<button
					type="button"
					aria-label="Dismiss"
					className={`${TARGET} size-(--touch-target) text-label-secondary`}
					onClick={() => {
						const back = cameFrom.current
						cameFrom.current = null
						say(null)
						if (back?.isConnected) back.focus({ preventScroll: true })
					}}
				>
					<Icon name="close" size="xs" />
				</button>
			</div>
		</div>
	)
}
