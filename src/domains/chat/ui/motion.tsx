// Chat's motion, over the design-system tokens. A row that arrives while the thread is open fades and
// rises once (@starting-style); the rows a thread opens with are history and are simply there. What
// changes in place (a receipt undone, Undo to Undoing) fades from one to the other. Reduced motion
// keeps the fades and drops the rise.
import {
	createContext,
	type ReactNode,
	type RefObject,
	useContext,
	useEffect,
	useRef,
	useState,
} from "react"
import { cn } from "@/design-system/cn"

const FADE = "transition-[opacity,translate] duration-(--dur-cross-off) ease-out starting:opacity-0"
const RISE = "starting:translate-y-(--rise-sm) motion-reduce:starting:translate-y-0"

export interface ThreadMotion {
	/** Whether the thread has drawn its first rows. */
	started: RefObject<boolean>
	/** Something in the thread was opened: it stays where it is under the finger. */
	letGo(): void
	/** A row grew by itself (a reply being written): the end is followed as for a new row. */
	grew(): void
}

export const Motion = createContext<ThreadMotion | null>(null)
export const ThreadMotionProvider = Motion.Provider

export const useLetGo = () => useContext(Motion)?.letGo

/** The entrance of a row or card, decided once, as it mounts. `still`: a fade alone. */
export function useEntrance(still = false): string | undefined {
	const motion = useContext(Motion)
	const [arrives] = useState(() => motion?.started.current ?? false)
	return arrives ? cn(FADE, !still && RISE) : undefined
}

/** What stands here changes with `state` and fades in when it does, never on its first drawing. */
export function Swap({
	state,
	className,
	children,
}: {
	state: string
	className?: string
	children: ReactNode
}) {
	const settled = useRef(false)
	useEffect(() => {
		settled.current = true
	}, [])
	return (
		<span
			key={state}
			className={cn(settled.current && "animate-[chat-fade_var(--dur-color)_ease-out]", className)}
		>
			{children}
		</span>
	)
}
