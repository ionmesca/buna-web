// A part someone opened that could not load (deferred.tsx: the palette, the + sheet, Ask on the
// phone, the Shortcuts sheet, a confirm question): instead of nothing, it closes, the focus stays
// with its trigger, and one calm line stands where acknowledgements do, with Reload. A chunk that
// will not load while online is almost always a tab left open across a deploy (route-error-copy.ts).
// The line drawn here is the floating AckBar's face without its motion import: it has to draw
// precisely when other chunks will not load, so it lives in the first load and stays small.
import { useEffect, useSyncExternalStore } from "react"
import { Icon } from "@/design-system/icons/Icon"
import { useAskOpen } from "./ask-state"
import { isChunkLoadError } from "./route-error-copy"
import { useShellUi } from "./ui-store"

export const LOAD_TROUBLE = {
	updated: "Buna has been updated",
	other: "Couldn't open this",
} as const

let trouble: keyof typeof LOAD_TROUBLE | null = null
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
	listeners.add(listener)
	return () => listeners.delete(listener)
}
function say(next: typeof trouble) {
	if (trouble === next) return
	trouble = next
	for (const listener of [...listeners]) listener()
}

/** For a part a person opened: a load that fails closes it (`close`) and says so. */
export function couldNotOpen(close: () => void) {
	return (error: unknown) => {
		close()
		say(isChunkLoadError(error) && navigator.onLine ? "updated" : "other")
	}
}

const TARGET = "inline-grid min-h-(--touch-target) shrink-0 cursor-pointer place-items-center"

/** Mount once in the frame. Opening anything again takes the line down (it shows again if that
 *  fails too). */
export function LoadTrouble() {
	const now = useSyncExternalStore(subscribe, () => trouble)
	const ui = useShellUi()
	const opening = useAskOpen() || ui.palette || ui.plus || ui.shortcuts
	useEffect(() => {
		if (opening) say(null)
	}, [opening])
	if (!now) return null
	return (
		<div className="pointer-events-none fixed inset-x-lg bottom-[calc(var(--chrome-height)+var(--chrome-bottom-inset)+var(--chrome-stack-gap)+env(safe-area-inset-bottom))] z-50 grid justify-items-center desktop:bottom-xxl">
			<div
				role="alert"
				className="material-chrome pointer-events-auto inline-flex min-h-12 max-w-full items-center gap-xs rounded-capsule pr-xs pl-lg [box-shadow:var(--shadow-bar),var(--shadow-hairline),var(--shadow-top-light)]"
			>
				<span className="min-w-0 flex-1 truncate py-sm text-subtitle text-label-primary">
					{LOAD_TROUBLE[now]}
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
					onClick={() => say(null)}
				>
					<Icon name="close" size="xs" />
				</button>
			</div>
		</div>
	)
}
