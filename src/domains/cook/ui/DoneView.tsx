// Done, the peak-end moment (owner, 27 December 2026): the dish, "Enjoy your meal", and how it was in one
// tap, which leads back to where the cook began. Every way out is the same one write, finish_cooking, under
// this sitting's one operation id, so a double tap, a second try or a reload cannot count the cook twice,
// and neither ✕ nor the browser's Back loses the cook or a note already typed.
// Enters in three groups, 60 ms apart (400 ms snappy); one 150 ms fade with reduced motion.
import {
	type KeyboardEvent,
	type RefObject,
	useEffect,
	useEffectEvent,
	useRef,
	useState,
} from "react"
import { useRunner } from "@/actions"
import { useBackend } from "@/backend"
import { cn } from "@/design-system/cn"
import { DishFace, type DishFaceProps } from "@/design-system/components/DishPlate"
import { ImageFrame } from "@/design-system/components/FadeImage"
import { IconButton } from "@/design-system/components/IconButton"
import { FeedbackControl } from "@/domains/plan"
import type { MealAddress } from "../rules"
import { CallCorner } from "./CallFace"
import { COOK_PLACE, COOK_TOP } from "./CookStates"
import { useNoteInSight } from "./note-in-sight"
import { closeSitting, sittingFor } from "./sitting"

export interface DoneViewProps {
	recipeId: string
	dish: DishFaceProps
	meal: MealAddress | undefined
	lastNote: string | undefined
	onLeave: () => void
}

const GROUP =
	"w-full transition-[opacity,translate] duration-(--dur-celebrate) ease-snappy starting:translate-y-(--rise) starting:opacity-0 motion-reduce:delay-0 motion-reduce:duration-(--dur-press) motion-reduce:starting:translate-y-0"

/** Writes the cook with what was said about it, once, then leaves; `anyway`, even if it could not be written.
 *  `note` is what stands typed, for a way out that asks nobody: the browser's Back. */
function useRecord({ recipeId, meal, onLeave }: DoneViewProps, note: RefObject<string>) {
	const runner = useRunner()
	const { clock } = useBackend()
	const [sitting] = useState(() => sittingFor(recipeId, meal))
	const settled = useRef(Boolean(sitting.over))
	const [pending, setPending] = useState(false)
	const [failed, setFailed] = useState(false)
	const inFlight = useRef(false)
	const record = async (sentiment: "up" | "down" | null, note: string, how?: "anyway" | "gone") => {
		if (inFlight.current) return
		const said = sentiment !== null || note !== ""
		if (said || !sitting.cooked) {
			inFlight.current = true
			setPending(true)
			const feedback = said ? { sentiment: sentiment ?? "none", note: note || undefined } : {}
			const result = await runner.run(
				"finish_cooking",
				{ recipeId, slotId: meal?.slotId, dishId: meal?.dishId, ...feedback },
				{
					source: "pointer",
					operationId: sitting.operationId,
					// Said here, over the note. Once the page is gone, a message says it.
					failureShown: how === "gone" ? undefined : "inline",
				},
			)
			inFlight.current = false
			setPending(false)
			setFailed(!result.ok)
			if (!result.ok && how === undefined) return
			// Nothing was written: coming back here, it is there to try again.
			if (!result.ok) settled.current = true
		}
		if (!settled.current) closeSitting(recipeId, meal)
		settled.current = true
		if (how !== "gone") onLeave()
	}
	const goneWithout = useEffectEvent(() => {
		if (!settled.current) void record(null, note.current, "gone")
	})
	const here = useRef(false)
	useEffect(() => {
		here.current = true
		return () => {
			here.current = false
			// A moment later: while developing, React takes every effect back once and runs it again.
			clock.after(0, () => !here.current && goneWithout())
		}
	}, [clock])
	// The browser's Forward, back to a finish that is over: there is nothing left to say here.
	const leave = useEffectEvent(onLeave)
	useEffect(() => {
		if (sitting.over) leave()
	}, [sitting])
	return { record, pending, failed }
}

export function DoneView(props: DoneViewProps) {
	const note = useRef("")
	const { record, pending, failed } = useRecord(props, note)
	// Once it was said that nothing could be saved, the way out tries again and leaves either way.
	const leave = () => void record(null, note.current, failed ? "anyway" : undefined)
	// Done takes focus as it opens, so Esc leaves straight away (keys stay on the surface).
	const rootRef = useRef<HTMLElement>(null)
	useEffect(() => rootRef.current?.focus({ preventScroll: true }), [])
	useNoteInSight(rootRef)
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
