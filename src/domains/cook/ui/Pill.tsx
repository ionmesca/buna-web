// The pill of a cook that was put down: it leads back with the step and the timer that matters most, and ✕
// ends it. Where several wait, the others stand before it as pictures, each the way back to its own.
import { type ReactNode, useEffect, useRef, useState } from "react"
import { useBackend } from "@/backend"
import { cn } from "@/design-system/cn"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { IconButton } from "@/design-system/components/IconButton"
import { Thumb } from "@/design-system/components/Thumb"
import { type CookInHand as Cook, cooksInHand } from "@/lib/cook-in-hand"
import { type CookTimer, foremost, type SavedCook, timerView } from "../machine"
import { DESKTOP, useMatches } from "./media"
import { local } from "./sitting"
import { useNow } from "./useNow"

const PLACE = cn(
	"fixed inset-x-(--chrome-edge-inset) bottom-(--pill-bottom) z-20 h-14 pr-1.5 pl-sm [view-transition-name:chrome-pill]",
	"desktop:static desktop:h-8 desktop:max-w-96 desktop:pr-px desktop:pl-1 desktop:[@media(height<30rem)]:h-7",
)
const COMES =
	"transition-[opacity,translate] duration-(--dur-snappy-expand) ease-snappy starting:translate-y-(--rise-md) starting:opacity-0 motion-reduce:transition-opacity motion-reduce:starting:translate-y-0"

/** No more of the others than fit beside a name. */
const OTHERS = 2

export function Pill({
	cook,
	at,
	others,
	onOpen,
	onGone,
}: {
	cook: Cook
	at: SavedCook
	/** Put down as well. */
	others: readonly Cook[]
	onOpen(href: string): void
	/** ✕ took it away from here. */
	onGone(place: DOMRect | undefined): void
}) {
	const { clock } = useBackend()
	const desktop = useMatches(DESKTOP)
	const size = desktop ? 24 : 42
	const [asks, setAsks] = useState(false)
	const pill = useRef<HTMLDivElement>(null)
	const end = () => {
		onGone(pill.current?.getBoundingClientRect())
		focusBeside(pill.current?.parentElement)
		cooksInHand.drop(cook.key)
	}
	const stop = () => {
		local.remove(cook.key)
		end()
	}
	// Nothing runs: only the pill goes, and the recipe still opens at its step.
	const press = () => {
		const live = at.timers.some((timer) => !timerView(timer, clock.now()).done)
		if (live) setAsks(true)
		else end()
	}
	return (
		<div
			ref={pill}
			data-cook-pill=""
			className={cn(
				"flex min-w-0 items-center rounded-capsule bg-card text-label-primary shadow-[var(--shadow-hairline),var(--shadow-detached)]",
				PLACE,
				COMES,
			)}
		>
			{others.slice(0, OTHERS).map((other) => (
				<Other key={other.key} cook={other} size={size} onOpen={onOpen} />
			))}
			<WayBack cook={cook} at={at} size={size} brief={others.length > 0} onOpen={onOpen} />
			<IconButton
				icon="close"
				aria-label="Stop cooking"
				size={desktop ? "desktop" : "touch"}
				glyph="sm"
				onClick={press}
			/>
			<ConfirmDialog
				open={asks}
				onOpenChange={setAsks}
				onConfirm={stop}
				title="Stop cooking?"
				description="Your timers will stop."
				confirmLabel="Stop cooking"
			/>
		</div>
	)
}

/** Another cook that waits, as its picture. */
function Other({ cook, size, onOpen }: { cook: Cook; size: number; onOpen(href: string): void }) {
	return (
		<button
			type="button"
			aria-label={`Back to cooking ${cook.title}`}
			onClick={() => onOpen(cook.href)}
			className="press-scale relative mr-xs shrink-0 cursor-pointer rounded-full after:absolute after:-inset-y-1.5 after:inset-x-0"
		>
			<Thumb src={cook.image} alt="" size={size} className="rounded-full" />
		</button>
	)
}

/** The dish, its step and its clock; `brief` leaves the step to a wider screen. */
function WayBack({
	cook,
	at,
	size,
	brief,
	onOpen,
}: {
	cook: Cook
	at: SavedCook
	size: number
	brief: boolean
	onOpen(href: string): void
}) {
	const ref = useRef<HTMLButtonElement>(null)
	// Cook had the keyboard; the way back in has it now, unless the page took it.
	useEffect(() => {
		if (cooksInHand.justLeft() && document.activeElement === document.body)
			ref.current?.focus({ preventScroll: true })
	}, [])
	return (
		<button
			ref={ref}
			type="button"
			onClick={() => onOpen(cook.href)}
			className="press-scale relative flex h-full min-w-0 flex-1 cursor-pointer items-center gap-sm rounded-capsule text-left text-body after:absolute after:-inset-y-1 after:inset-x-0 desktop:text-footnote"
		>
			<Thumb src={cook.image} alt="" size={size} className="rounded-full" />
			<span className="sr-only">Back to cooking </span>
			<span className="min-w-0 flex-1 truncate font-semibold">{cook.title}</span>{" "}
			<span
				className={cn(
					"shrink-0 text-label-secondary max-[300px]:sr-only",
					brief && "max-[430px]:sr-only",
				)}
			>
				Step {stepOf(cook, at)}
			</span>{" "}
			<PillClock timers={at.timers} />
		</button>
	)
}

/** ✕ takes the pill away with the focus on it: the keyboard goes on from what stands beside its place. */
function focusBeside(place?: Element | null) {
	const beside = place?.nextElementSibling ?? place?.previousElementSibling
	const next = beside?.matches("button") ? beside : beside?.querySelector("a, button")
	if (next instanceof HTMLElement) next.focus({ preventScroll: true })
}

/** From 1. A dish that is next has its first step still to come. */
const stepOf = (cook: Cook, at: SavedCook) =>
	at.dishKey === (cook.dishId ?? cook.recipeId) ? at.step + 1 : 1

function PillClock({ timers }: { timers: CookTimer[] }): ReactNode {
	const now = useNow(timers.filter((t) => t.pausedAt === undefined).map((t) => t.endsAt))
	const timer = foremost(timers, now)
	if (!timer) return null
	const { done, paused, clock } = timerView(timer, now)
	return (
		<span
			className={cn(
				"tabular shrink-0 font-semibold",
				done ? "text-success-ink" : paused ? "text-warning-ink" : "text-attention-ink",
			)}
		>
			<span className="sr-only">{timer.label} </span>
			{done ? "Done" : clock}
			{paused ? <span className="sr-only"> paused</span> : null}
		</span>
	)
}
