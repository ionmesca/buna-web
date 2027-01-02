// One Chat surface, the same in the room and the desktop Ask panel: the gate when Ask can't take a
// message, the empty room or the thread, and the composer on the thread's own column. While mounted
// it tells screen context the room is open, so an agent knows Chat is on screen (the shell's own flag
// stands success toasts down).
import {
	type CSSProperties,
	type RefObject,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react"
import { useScreenContext } from "@/context"
import { cn } from "@/design-system/cn"
import { EmptyState } from "@/design-system/components/EmptyState"
import { useSkeletonGrace } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import { gateOf, useChatStatus } from "../data"
import { CallPill, useComposerClearance } from "./Call"
import { Composer } from "./Composer"
import { EmptyRoom, Gate, ThreadSkeleton, useGateOwner } from "./Empty"
import { useKeyboardInset } from "./keyboard"
import { Thread } from "./Thread"
import { useChatActs, useChatThread } from "./use-chat"

export type ChatFrame = "room" | "panel"

/**
 * The phone room scrolls the page, so a short thread or the empty room would leave the composer
 * floating under it. This stretches the surface to the bottom of the viewport, so the composer rests
 * where it sits once the thread is long; without one (a gate), to the top of the tab bar.
 */
function useFillViewport(
	root: RefObject<HTMLElement | null>,
	on: boolean,
	composer: boolean,
): CSSProperties {
	const [top, setTop] = useState<number | null>(null)
	useLayoutEffect(() => {
		if (!on) return
		const measure = () => {
			const el = root.current
			if (el) setTop(el.getBoundingClientRect().top + window.scrollY)
		}
		measure()
		void document.fonts?.ready.then(measure)
		window.addEventListener("resize", measure)
		return () => window.removeEventListener("resize", measure)
	}, [on, root])
	if (!on || top === null) return {}
	if (composer) return { minHeight: `calc(100dvh - ${top}px)` }
	return {
		minHeight: `calc(100dvh - ${top}px - var(--chrome-height) - var(--chrome-bottom-inset) - var(--chrome-rest-breath) - env(safe-area-inset-bottom))`,
	}
}

/** The phone's composer stands in the tab bar's row, above the keyboard when it is up. */
const DOCK =
	"sticky bottom-(--keyboard-inset,0px) z-10 mb-(--keyboard-room,0px) px-(--chrome-edge-inset) pb-[calc(var(--chrome-bottom-inset)+var(--keyboard-safe-area,env(safe-area-inset-bottom)))]"
/** The bar's own fade (the shell's EdgeDissolve), as tall as what stands on it. */
const DOCK_FADE = cn(
	"edge-fade-bottom absolute inset-x-0 -top-9 bottom-0 -z-10 [--edge-plateau:calc(100%-2.5rem-var(--chrome-height)/2)]",
	"[@media(prefers-reduced-transparency:reduce)]:[--edge-plateau:calc(100%-2.5rem)] [@media(prefers-reduced-transparency:reduce)]:[--edge-ramp:0px]",
)

/** Chat before anything is said in it: on its way, out of reach, or what it opens on. */
function Silent({
	thread,
	onAsk,
}: {
	thread: ReturnType<typeof useChatThread>
	onAsk(prompt: string): void
}) {
	// Nothing for 150 ms, then the thread's shape; never the empty room while it loads.
	const skeleton = useSkeletonGrace(!thread.error && thread.loading)
	if (thread.error)
		return (
			<EmptyState
				art="toast"
				title="Couldn't load the chat"
				message={thread.error.message}
				className="pt-16"
				action={<Button onClick={thread.error.retry}>Retry</Button>}
			/>
		)
	if (thread.loading) return skeleton && <ThreadSkeleton />
	return <EmptyRoom asked={thread.asked} onAsk={onAsk} />
}

export function ChatSurface({
	frame,
	column,
	scroll = "self",
}: {
	frame: ChatFrame
	/** The measure of what is read and written, in a room wider than that. */
	column?: string | undefined
	/** "page" for the phone room: the page scrolls and the composer stands in the tab bar's row. */
	scroll?: "self" | "page"
}) {
	const root = useRef<HTMLDivElement>(null)
	const stack = useComposerClearance()
	const status = useChatStatus()
	const thread = useChatThread()
	const acts = useChatActs(thread.store)
	const gate = status.status === "ready" ? gateOf(status.data) : "open"
	const owner = useGateOwner(gate)
	const inBar = scroll === "page"
	const fill = useFillViewport(root, inBar, gate === "open")
	useKeyboardInset(inBar)
	useScreenContext("chat", "ui", { open: true, frame, gate, rows: thread.rows.length })
	// The first message of an empty room arrives; a thread that was there already does not.
	const wasEmpty = useRef(false)
	// What was said stays in sight when the month's messages are used up; the way out takes the field's place.
	const talking = !thread.error && thread.rows.length > 0 && gate !== "off"
	const empty = gate === "open" && !thread.error && !thread.loading && thread.rows.length === 0
	useEffect(() => {
		if (empty) wasEmpty.current = true
	}, [empty])
	return (
		<div ref={root} style={fill} className="flex min-h-0 flex-1 flex-col">
			{/* The thread scrolls itself (it follows the reply); the other bodies scroll here. */}
			<div
				className={cn(
					"flex min-h-0 flex-1 flex-col",
					!talking && scroll === "self" && "overflow-y-auto",
				)}
			>
				{talking ? (
					<Thread
						spent={gate !== "open"}
						rows={thread.rows}
						acts={acts}
						scroll={scroll}
						column={column}
						arriving={wasEmpty.current}
					/>
				) : (
					<div className={cn("flex flex-1 shrink-0 flex-col", column)}>
						{gate !== "open" ? <Gate gate={gate} owner={owner} /> : null}
						{gate === "open" ? <Silent thread={thread} onAsk={acts.send} /> : null}
					</div>
				)}
			</div>
			{gate === "open" ? (
				<div
					ref={stack}
					data-chat-dock={inBar || undefined}
					className={cn("shrink-0 pt-xs", inBar ? DOCK : "px-xl pb-md desktop:px-lg", column)}
				>
					{inBar ? <div aria-hidden="true" className={DOCK_FADE} /> : null}
					<CallPill />
					<Composer
						streaming={thread.streaming}
						onSend={acts.send}
						onStop={acts.stop}
						autoFocus={!inBar}
						inBar={inBar}
					/>
				</div>
			) : talking ? (
				<div className={cn("shrink-0", column)}>
					<Gate gate={gate} owner={owner} brief />
				</div>
			) : null}
		</div>
	)
}
