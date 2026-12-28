// Done, the peak-end moment (owner, 27 December 2026): the dish, "Enjoy your meal", and how it was in one
// tap, which leads back to where the cook began. Every way out is the same one write, finish_cooking, under
// this sitting's one operation id, so a double tap, a second try or a reload cannot count the cook twice,
// and ✕ never loses the cook or a note already typed.
// Enters in three groups, 60 ms apart (400 ms snappy); one 150 ms fade with reduced motion.
import { type KeyboardEvent, useEffect, useRef, useState } from "react"
import { useRunner } from "@/actions"
import { cn } from "@/design-system/cn"
import { DishFace, type DishFaceProps } from "@/design-system/components/DishPlate"
import { ImageFrame } from "@/design-system/components/FadeImage"
import { IconButton } from "@/design-system/components/IconButton"
import { FeedbackControl } from "@/domains/plan"
import type { MealAddress } from "../rules"
import { CallCorner } from "./CallFace"
import { COOK_PLACE, COOK_TOP } from "./CookStates"
import { endSitting, sittingFor } from "./sitting"

export interface DoneViewProps {
	recipeId: string
	dish: DishFaceProps
	meal: MealAddress | undefined
	lastNote: string | undefined
	onLeave: () => void
}

const GROUP =
	"w-full transition-[opacity,translate] duration-(--dur-celebrate) ease-snappy starting:translate-y-(--rise) starting:opacity-0 motion-reduce:delay-0 motion-reduce:duration-(--dur-press) motion-reduce:starting:translate-y-0"

/** Writes the cook with what was said about it, once, then leaves; `anyway`, even if it could not be written. */
function useRecord({ recipeId, meal, onLeave }: DoneViewProps) {
	const runner = useRunner()
	const [sitting] = useState(() => sittingFor(recipeId, meal))
	const [pending, setPending] = useState(false)
	const [failed, setFailed] = useState(false)
	const inFlight = useRef(false)
	const record = async (sentiment: "up" | "down" | null, note: string, anyway = false) => {
		if (inFlight.current) return
		const said = sentiment !== null || note !== ""
		if (said || !sitting.cooked) {
			inFlight.current = true
			setPending(true)
			const feedback = said ? { sentiment: sentiment ?? "none", note: note || undefined } : {}
			const result = await runner.run(
				"finish_cooking",
				{ recipeId, slotId: meal?.slotId, dishId: meal?.dishId, ...feedback },
				{ source: "pointer", operationId: sitting.operationId },
			)
			inFlight.current = false
			setPending(false)
			setFailed(!result.ok)
			if (!result.ok && !anyway) return
		}
		endSitting(recipeId, meal)
		onLeave()
	}
	return { record, pending, failed }
}

export function DoneView(props: DoneViewProps) {
	const { record, pending, failed } = useRecord(props)
	const note = useRef("")
	// Once it was said that nothing could be saved, the way out tries again and leaves either way.
	const leave = () => void record(null, note.current, failed)
	// Done takes focus as it opens, so Esc leaves straight away (keys stay on the surface).
	const rootRef = useRef<HTMLElement>(null)
	useEffect(() => rootRef.current?.focus({ preventScroll: true }), [])
	const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
		if (event.key !== "Escape") return
		event.preventDefault()
		leave()
	}
	return (
		<section
			ref={rootRef}
			tabIndex={-1}
			aria-label="Done"
			onKeyDown={onKeyDown}
			className={cn(COOK_PLACE, "flex flex-col overflow-y-auto text-center outline-none")}
		>
			<div className={cn(COOK_TOP, "justify-end")}>
				<IconButton icon="close" aria-label="Close" disabled={pending} onClick={leave} />
			</div>
			<div className="mx-auto flex w-full max-w-120 flex-1 flex-col items-center px-lg pb-xxl desktop:justify-center desktop:pb-15">
				<ImageFrame className={cn(GROUP, "aspect-9/5 max-h-[45dvh] rounded-card")}>
					<DishFace {...props.dish} />
				</ImageFrame>
				<h1
					className={cn(GROUP, "pt-xl pb-xs text-balance text-display")}
					style={{ transitionDelay: "60ms" }}
				>
					Enjoy your meal
				</h1>
				<div className={cn(GROUP, "max-w-90")} style={{ transitionDelay: "120ms" }}>
					<FeedbackControl
						lastNote={props.lastNote}
						busy={pending}
						trouble={failed ? "Couldn't save that. Try again." : undefined}
						onNote={(text) => {
							note.current = text
						}}
						onSave={(sentiment, text) => void record(sentiment, text)}
					/>
				</div>
			</div>
			<CallCorner />
		</section>
	)
}
