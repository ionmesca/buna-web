// The light b behind the one thing on an empty screen (owner, 27 December 2026). It is the page's own quiet
// ground in the shape of the b, so it is never a logo: no word "buna" stands beside it. Decorative.
import type { ReactNode } from "react"
import { BUNA_B } from "../art/buna-mark.art"
import { cn } from "../cn"

export function OnTheB({ children, className }: { children: ReactNode; className?: string }) {
	return (
		<span
			aria-hidden="true"
			className={cn("relative grid size-59 place-items-center pt-14 pl-1.5", className)}
		>
			<svg
				viewBox={BUNA_B.viewBox}
				aria-hidden="true"
				focusable="false"
				className="absolute inset-y-0 left-2 h-full fill-muted"
			>
				<path d={BUNA_B.path} />
			</svg>
			<span className="relative">{children}</span>
		</span>
	)
}

/** The empty pan: nothing cooked, or nothing to cook by. */
export const EmptyPan = () => (
	<OnTheB>
		<img
			src="/art/table/pan.webp"
			alt=""
			className="h-auto w-55 max-w-none drop-shadow-[0_8px_12px_rgb(0_0_0/.12)]"
		/>
	</OnTheB>
)
