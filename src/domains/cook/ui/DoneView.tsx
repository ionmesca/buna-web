// Done, the peak-end moment (native DoneView, owner ruling: the kraft tally tag). The tag with one
// mark per cook (the newest draws on), "Nicely done", "<title> · your Nth time", then how it went.
// Save and Skip are the same one write, finish_cooking, under this sitting's one operation id, so
// Retry, a double tap or a reload cannot count the cook twice; Skip never loses the cook.
// Enters in three groups, 60 ms apart (400 ms snappy); one 150 ms fade with reduced motion. As the
// newest mark lands, "your Nth time" turns over from the last cook's number to this one's.
import { type KeyboardEvent, useEffect, useRef, useState } from "react"
import { useRunner } from "@/actions"
import { cn } from "@/design-system/cn"
import { TallyTag } from "@/design-system/components/TallyTag"
import { useReducedMotion } from "@/design-system/motion"
import { type MealAddress, ordinal } from "../rules"
import { FeedbackForm, type Sentiment } from "./FeedbackForm"
import { DESKTOP, useMatches } from "./media"
import { endSitting, sittingFor } from "./sitting"

export interface DoneViewProps {
	recipeId: string
	title: string
	/** The count with this cook in it (taken at the finish press, or worked out on a deep link). */
	count: number
	meal: MealAddress | undefined
	lastNote: string | undefined
	onLeave: () => void
}

const GROUP =
	"flex w-full flex-col items-center transition-[opacity,translate] duration-(--dur-celebrate) ease-snappy starting:translate-y-(--rise) starting:opacity-0 motion-reduce:delay-0 motion-reduce:duration-(--dur-press) motion-reduce:starting:translate-y-0"

export function DoneView({ recipeId, title, meal, lastNote, onLeave, ...props }: DoneViewProps) {
	// Taken once: the live count moves when this cook saves, and the tag must not redraw then.
	const [count] = useState(props.count)
	const runner = useRunner()
	const desktop = useMatches(DESKTOP)
	const [sitting] = useState(() => sittingFor(recipeId, meal))
	const [sentiment, setSentiment] = useState<Sentiment | null>(null)
	const [note, setNote] = useState("")
	const [pending, setPending] = useState(false)
	const [failed, setFailed] = useState<"save" | "skip" | null>(null)
	const inFlight = useRef(false)
	const blank = !sentiment && !note.trim()

	const record = async (kind: "save" | "skip") => {
		if (inFlight.current) return
		inFlight.current = true
		setPending(true)
		const feedback =
			kind === "save" ? { sentiment: sentiment ?? "none", note: note.trim() || undefined } : {}
		const result = await runner.run(
			"finish_cooking",
			{ recipeId, slotId: meal?.slotId, dishId: meal?.dishId, ...feedback },
			{ source: "pointer", operationId: sitting.operationId },
		)
		inFlight.current = false
		setPending(false)
		if (!result.ok) return setFailed(kind)
		endSitting(recipeId, meal)
		onLeave()
	}
	// Done takes focus as it opens, so Esc skips straight away (keys stay on the surface).
	const rootRef = useRef<HTMLElement>(null)
	useEffect(() => rootRef.current?.focus({ preventScroll: true }), [])
	const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
		if (event.key === "Escape" && blank && !pending) {
			event.preventDefault()
			void record("skip")
		}
	}

	return (
		<main
			ref={rootRef}
			tabIndex={-1}
			aria-label="Nicely done"
			onKeyDown={onKeyDown}
			className="fixed inset-0 overflow-y-auto outline-none bg-background px-xxl pt-[calc(env(safe-area-inset-top)+64px)] pb-xxl text-center text-label-primary desktop:pt-16"
		>
			<div className="mx-auto flex max-w-[440px] flex-col items-center">
				<div className={GROUP}>
					<TallyTag count={count} drawNewest />
				</div>
				<div className={GROUP} style={{ transitionDelay: "60ms" }}>
					<h1 className="mt-xl text-title text-label-primary">Nicely done</h1>
					<p className="mt-xs text-subtitle text-label-secondary">
						{title} · <CookCount count={count} />
					</p>
				</div>
				<div className={`${GROUP} mt-xxl`} style={{ transitionDelay: "120ms" }}>
					<FeedbackForm
						sentiment={sentiment}
						onSentiment={setSentiment}
						note={note}
						onNote={setNote}
						lastNote={lastNote}
						pending={pending}
						failed={failed !== null}
						escSkips={desktop && blank}
						onSave={() => void record(failed ?? "save")}
						onSkip={() => void record("skip")}
					/>
				</div>
			</div>
		</main>
	)
}

/** The roll starts as the tag's newest mark lands (its draw: 200 ms in, 350 ms long). */
const ROLL =
	"col-start-1 row-start-1 transition-[translate,opacity] duration-(--dur-color) ease-snappy delay-400"
const ROLL_DONE_MS = 700

/**
 * "your Nth time". The number rolls once (motion plan: number roll, 200 ms snappy): the last cook's
 * leaves upwards, hidden from speech, and this one's rises in; then only this one is left. A first
 * cook has nothing to roll from, and with reduced motion the number is simply this cook's.
 */
function CookCount({ count }: { count: number }) {
	const reduced = useReducedMotion()
	const [started, setStarted] = useState(() => count > 1 && !reduced)
	// Reduced motion turned on mid-roll ends it there.
	const rolling = started && !reduced
	useEffect(() => {
		if (!started) return
		const settled = setTimeout(() => setStarted(false), ROLL_DONE_MS)
		return () => clearTimeout(settled)
	}, [started])
	return (
		<b className="font-bold text-status-success">
			your{" "}
			<span className="inline-grid overflow-hidden">
				{rolling ? (
					<span
						aria-hidden
						className={cn(
							ROLL,
							"-translate-y-[40%] opacity-0 starting:translate-y-0 starting:opacity-100",
						)}
					>
						{ordinal(count - 1)}
					</span>
				) : null}
				<span
					className={cn(
						rolling && ROLL,
						rolling && "starting:translate-y-[40%] starting:opacity-0",
					)}
				>
					{ordinal(count)}
				</span>
			</span>{" "}
			time
		</b>
	)
}
