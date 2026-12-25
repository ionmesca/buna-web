// The desktop's scroll bar: a slim thumb over the end edge of what scrolls. It takes no room, so
// headers, bands and washes run on under it. It shows while its neighbour scrolls or the mouse comes
// near the edge, then goes. The system's own bar is hidden only where this one can stand in for it: a
// touch screen and forced colours keep theirs (`.scroll-bar`, app.css). Everything else that
// scrolls (a menu, a sheet) has the system's bar in Buna's colours.
import { useLayoutEffect, useRef } from "react"
import { cn } from "../cn"
import { attachScrollBar } from "../scroll-bar"

export function ScrollBar({
	along = "row",
	className,
}: {
	/** How it stands with the scroller, the element right before it: at its side or under it. */
	along?: "row" | "column"
	/** Where the thumb's lane starts and ends, e.g. under a pinned header. */
	className?: string
}) {
	const root = useRef<HTMLDivElement>(null)
	const lane = useRef<HTMLDivElement>(null)
	const thumb = useRef<HTMLDivElement>(null)
	// Before the first paint, so the system's bar never shows and goes.
	useLayoutEffect(() => {
		const scroller = root.current?.previousElementSibling
		if (!(scroller instanceof HTMLElement) || !lane.current || !thumb.current) return
		return attachScrollBar(scroller, lane.current, thumb.current)
	}, [])
	return (
		<div
			ref={root}
			aria-hidden="true"
			data-slot="scroll-bar"
			className={cn("scroll-bar relative z-10 shrink-0", along === "row" ? "w-0" : "h-0")}
		>
			<div
				ref={lane}
				className={cn(
					"pointer-events-none absolute right-(--scroll-bar-inset,0px) bottom-0 w-(--scroll-bar-lane)",
					along === "row" ? "top-0" : "h-(--scroll-bar-view)",
					className,
				)}
			>
				<div
					ref={thumb}
					className={cn(
						"group/thumb absolute inset-x-0 top-0 touch-none opacity-0 transition-opacity duration-(--dur-color)",
						"in-data-shown:pointer-events-auto in-data-shown:opacity-100",
					)}
				>
					<div className="absolute inset-y-0.5 right-0.5 w-1.5 rounded-full bg-scroll-thumb transition-[width,background-color] duration-(--dur-color) group-hover/thumb:w-2 group-hover/thumb:bg-scroll-thumb-active in-data-dragging:w-2 in-data-dragging:bg-scroll-thumb-active motion-reduce:transition-[background-color]" />
				</div>
			</div>
		</div>
	)
}
