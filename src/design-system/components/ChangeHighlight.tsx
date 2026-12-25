// "Something changed right here" (native ChangeHighlight.swift): a muted wash behind a row an agent
// or a manual add just wrote. It fades in, holds, then settles away. One stable node and CSS
// transitions, so a second change retargets from wherever the wash is instead of restarting.
// Neutral emphasis, never an accent; hidden from assistive tech (the receipt already says it).

import { type ReactNode, useEffect, useRef, useState } from "react"
import { cn } from "../cn"
import { webDurations } from "../motion"

export interface ChangeHighlightProps {
	/** When the row last changed: a timestamp or any key that is new per change. A new value lights
	 * the wash and restarts the hold; null or undefined leaves it alone. */
	changedAt?: number | string | null
	/** Hold the wash on while true, for a host that times the change itself (native
	 * justAddedHighlight(active:)). Turning it off settles the wash the same way. */
	active?: boolean
	children: ReactNode
	className?: string
}

/** True from a new `changedAt` until the hold has passed since the latest one. Clearing the key to
 * null mid-hold leaves the running hold alone, so the wash still settles. */
function useLit(changedAt: ChangeHighlightProps["changedAt"]): boolean {
	const [lit, setLit] = useState(false)
	const [change, setChange] = useState(0)
	// The key last lit: a row shown again (a kept screen) does not light for a change it already showed.
	const shown = useRef<ChangeHighlightProps["changedAt"]>(null)
	useEffect(() => {
		if (changedAt == null || shown.current === changedAt) return
		shown.current = changedAt
		setLit(true)
		setChange((n) => n + 1)
	}, [changedAt])
	// biome-ignore lint/correctness/useExhaustiveDependencies: `change` restarts the hold on each new change
	useEffect(() => {
		if (!lit) return
		const timer = setTimeout(() => setLit(false), webDurations["highlight-hold"])
		return () => clearTimeout(timer)
	}, [lit, change])
	return lit
}

// In: opacity + scale from the press scale, cross-off duration. Out: the slower highlight fade.
// Under reduced motion the scale token is 1 and both durations are 150 ms.
const WASH = cn(
	"pointer-events-none absolute inset-y-0 inset-x-sm -z-10 rounded-row bg-muted",
	"transition-[opacity,scale] ease-out",
	"data-[state=on]:scale-100 data-[state=on]:opacity-100 data-[state=on]:duration-(--dur-cross-off)",
	"data-[state=off]:scale-(--press-scale) data-[state=off]:opacity-0 data-[state=off]:duration-(--dur-highlight-fade)",
)

export function ChangeHighlight({ changedAt, active, children, className }: ChangeHighlightProps) {
	const lit = useLit(changedAt) || active === true
	return (
		<div className={cn("relative isolate", className)}>
			<span
				aria-hidden="true"
				data-change-highlight=""
				data-state={lit ? "on" : "off"}
				className={WASH}
			/>
			{children}
		</div>
	)
}
