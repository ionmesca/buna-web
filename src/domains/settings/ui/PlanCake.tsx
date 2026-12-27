// The picture on the Plan card: one cake stand for the household's plan. Cloud Free has a small
// meringue nest on it, Cloud Plus the whole pavlova, standing out over the card's top edge. Once the
// month's messages, voice or imports are used up it shows: a slice is gone, or only crumbs are left;
// a pack or a new month brings it back. When Cloud Plus arrives while the person watches (`build`),
// the pavlova is put together in place. Reduced motion: one picture fades into the other.
import { type RefObject, useEffect, useRef, useState } from "react"
import { useReducedMotion } from "@/design-system/motion"
import { CakeStand } from "./CakeStand"
import { arrived, putTogether, ready } from "./cake-motion"
import { CAKE_LAYERS } from "./plan-cake"

/** The room above a card whose cake stands out of it. */
export const CAKE_ROOM = "mt-xl"

/** Puts the cake together once it is wanted, and says whether that is still going on. */
function useBuilding(stage: RefObject<HTMLElement | null>, wanted: boolean) {
	const still = useReducedMotion()
	const [stands, setStands] = useState(false)
	const building = wanted && !still && !stands
	useEffect(() => {
		if (!building || !stage.current) return
		let live = true
		const whole = arrived("plus")
		const done = () => whole.then(() => live && setStands(true))
		ready(stage.current)
			.then(() => (live && stage.current ? putTogether(stage.current) : undefined))
			.then(done, done)
		return () => {
			live = false
		}
	}, [building, stage])
	// The plan went back while the page is open: the pieces let go, and the nest is there again.
	useEffect(() => {
		if (wanted) return
		for (const move of stage.current?.getAnimations({ subtree: true }) ?? [])
			if (!(move instanceof CSSTransition)) move.cancel()
	}, [wanted, stage])
	return building
}

interface PlanCakeProps {
	/** The household is on Cloud Plus. */
	plus: boolean
	/** What the plan gives is used up for the month. */
	eaten: boolean
	/** Put the cake together when it arrives. */
	build: boolean
	/** The picture can't be shown: the card does without it. */
	onBroken: () => void
}

export function PlanCake({ plus, eaten, build, onBroken }: PlanCakeProps) {
	const stage = useRef<HTMLDivElement>(null)
	const building = useBuilding(stage, plus && build)
	const file = plus && !building ? (eaten ? "gone" : "plus") : eaten && !plus ? "crumbs" : "free"
	return (
		<div
			ref={stage}
			aria-hidden
			data-plan-cake="card"
			// As large as the words beside it leave room for.
			className="pointer-events-none absolute -top-6 -right-0.5 size-[clamp(0rem,100cqw-9.625rem,12.25rem)] [--cake-drop:4rem] desktop:right-md"
		>
			<CakeStand
				file={file}
				onBroken={onBroken}
				pieces={build ? CAKE_LAYERS : []}
				whole={plus && !building}
			/>
		</div>
	)
}
