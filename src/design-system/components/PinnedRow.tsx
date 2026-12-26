// The row a room keeps in reach under its title on a phone (native `safeAreaInset(.top)` under the
// TopBar): the tabs of Plan and Shopping, the Library's search. It stays while the page scrolls and
// takes over the bar's scroll edge, so rows dissolve under it (app.css, `pinned-row`). On a wide
// window it is a plain row that scrolls away with the page; Plan and Shopping put theirs in the header.
import type { ReactNode } from "react"
import { cn } from "../cn"

export function PinnedRow({ children, className }: { children: ReactNode; className?: string }) {
	return (
		<div className={cn("pinned-row shrink-0", className)}>
			{children}
			<div aria-hidden="true" className="scroll-edge edge-fade-top desktop:hidden" />
		</div>
	)
}
