// The picture on the step before checkout: the whole pavlova of Cloud Plus, standing out over the
// sheet's edge. It waits with its cream on, and as the sheet settles the berries drop. Reduced motion,
// or pieces that aren't here in a moment: the finished cake, still. Decorative.
import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { useReducedMotion } from "@/design-system/motion"
import { CakeStand } from "./CakeStand"
import { arrived, ready, topOff } from "./cake-motion"
import { BERRIES } from "./plan-cake"

/** The pictures are asked for with the offer, so they are here when the sheet opens. */
export function useCakeAhead() {
	const still = useReducedMotion()
	useEffect(() => {
		const pieces = still ? [] : ["bare", ...BERRIES.map((berry) => berry.file)]
		for (const file of ["plus", ...pieces]) void arrived(file)
	}, [still])
}

/** A phone on its side, or very large text: the words need all of the sheet. */
const hasRoom = () =>
	window.innerHeight >= 36 * Number.parseFloat(getComputedStyle(document.documentElement).fontSize)

export function useRoomForCake() {
	return useSyncExternalStore((changed) => {
		window.addEventListener("resize", changed)
		return () => window.removeEventListener("resize", changed)
	}, hasRoom)
}

/** A sheet is open now: a cake that is late simply stands. */
const PATIENCE_MS = 500

export function ToppedCake({ onBroken }: { onBroken: () => void }) {
	const still = useReducedMotion()
	const stage = useRef<HTMLDivElement>(null)
	const [topped, setTopped] = useState(still)
	useEffect(() => {
		if (still || !stage.current) return
		let live = true
		const done = () => live && setTopped(true)
		ready(stage.current, PATIENCE_MS)
			.then(() => (live && stage.current ? topOff(stage.current) : undefined))
			.then(() => arrived("plus"))
			.then(done, done)
		return () => {
			live = false
		}
	}, [still])
	return (
		// A third of the cake is over the edge, and never more of it than a short screen has room for.
		<div className="relative h-[calc(var(--cake)*0.6)] [--cake:min(18.5rem,38dvh)] desktop:[--cake:min(18.5rem,34dvh)]">
			<div
				ref={stage}
				aria-hidden
				data-plan-cake="sheet"
				className="pointer-events-none absolute top-[calc(var(--cake)*-0.35)] left-1/2 size-(--cake) -translate-x-1/2 [--cake-drop:6rem]"
			>
				<CakeStand
					file={topped ? "plus" : "bare"}
					onBroken={onBroken}
					pieces={still ? [] : BERRIES}
					whole={topped}
				/>
			</div>
		</div>
	)
}
