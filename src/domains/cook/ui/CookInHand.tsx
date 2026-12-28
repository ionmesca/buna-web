// A cook that was put down for a moment, wherever the person went: its pill leads back to it with the
// timer that runs, and ✕ ends it. Its timers ring here while Cook is not on screen, with or without a
// place for the pill. The last one put down has the pill, unless another one's timer has just rung.
import {
	type ReactNode,
	useEffect,
	useEffectEvent,
	useRef,
	useState,
	useSyncExternalStore,
} from "react"
import { createPortal } from "react-dom"
import { useBackend, useSession } from "@/backend"
import { cn } from "@/design-system/cn"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { IconButton } from "@/design-system/components/IconButton"
import { Thumb } from "@/design-system/components/Thumb"
import { type CookInHand as Cook, cooksInHand } from "@/lib/cook-in-hand"
import { type CookTimer, foremost, overAt, parseSaved, type SavedCook, timerView } from "../machine"
import { DESKTOP, useMatches } from "./media"
import { local } from "./sitting"
import { useTimerAlarms } from "./useCookSession"
import { useNow } from "./useNow"

export interface CookInHandProps {
	/** The last one put down first. */
	cooks: readonly Cook[]
	/** Where the pill goes; none on a page without a frame. */
	place: HTMLElement | null
	onOpen(href: string): void
}

export function CookInHand({ cooks, place, onOpen }: CookInHandProps) {
	const session = useSession()
	const me = session.status === "signedIn" ? session.user.id : undefined
	const [rang, setRang] = useState<string | null>(null)
	// Someone else signed in here since: it was not theirs to go back to.
	useEffect(() => {
		if (me) for (const cook of cooks) if (cook.by !== me) cooksInHand.drop(cook.key)
	}, [me, cooks])
	const mine = cooks.filter((cook) => cook.by === me)
	const shown = mine.find((cook) => cook.key === rang) ?? mine[0]
	return mine.map((cook) => (
		<PutDown
			key={cook.key}
			cook={cook}
			place={cook === shown ? place : null}
			onOpen={onOpen}
			onRing={() => setRang(cook.key)}
		/>
	))
}

/** Another tab may cook on with it. */
function onStorage(changed: () => void) {
	window.addEventListener("storage", changed)
	return () => window.removeEventListener("storage", changed)
}

const NO_TIMERS: CookTimer[] = []

function PutDown({
	cook,
	place,
	onOpen,
	onRing,
}: Pick<CookInHandProps, "place" | "onOpen"> & { cook: Cook; onRing(): void }) {
	const { clock } = useBackend()
	const raw = useSyncExternalStore(onStorage, () => local.get(cook.key))
	const [saved, setSaved] = useState(() => ({ raw, cook: parseSaved(raw) }))
	if (saved.raw !== raw) setSaved({ raw, cook: parseSaved(raw) })
	const at = saved.cook
	const { announcement } = useTimerAlarms(at?.timers ?? NO_TIMERS)
	const ring = useEffectEvent(onRing)
	useEffect(() => {
		if (announcement) ring()
	}, [announcement])
	useEffect(() => {
		if (!at) return cooksInHand.drop(cook.key)
		return clock.after(Math.max(0, overAt(at) - clock.now()), () => cooksInHand.drop(cook.key))
	}, [at, cook.key, clock])
	if (!at) return null
	return (
		<>
			<p aria-live="polite" className="sr-only">
				{announcement}
			</p>
			{place
				? createPortal(<Pill cook={cook} at={at} onOpen={() => onOpen(cook.href)} />, place)
				: null}
		</>
	)
}

const PLACE = cn(
	"fixed inset-x-(--chrome-edge-inset) bottom-(--pill-bottom) z-20 h-14 pr-1.5 pl-sm [view-transition-name:chrome-pill]",
	"desktop:static desktop:h-8 desktop:max-w-96 desktop:pr-px desktop:pl-1",
)
const COMES =
	"transition-[opacity,translate] duration-(--dur-snappy-expand) ease-snappy starting:translate-y-(--rise-md) starting:opacity-0 motion-reduce:transition-opacity motion-reduce:starting:translate-y-0"

function Pill({ cook, at, onOpen }: { cook: Cook; at: SavedCook; onOpen(): void }) {
	const { clock } = useBackend()
	const desktop = useMatches(DESKTOP)
	const [asks, setAsks] = useState(false)
	const pill = useRef<HTMLDivElement>(null)
	const end = () => {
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
			<button
				type="button"
				onClick={onOpen}
				className="press-scale relative flex h-full min-w-0 flex-1 cursor-pointer items-center gap-sm rounded-capsule text-left text-body after:absolute after:-inset-y-1 after:inset-x-0 desktop:text-footnote"
			>
				<Thumb src={cook.image} alt="" size={desktop ? 24 : 42} className="rounded-full" />
				<span className="sr-only">Back to cooking </span>
				<span className="min-w-0 flex-1 truncate font-semibold">{cook.title}</span>{" "}
				<span className="shrink-0 text-label-secondary max-[300px]:sr-only">
					Step {stepOf(cook, at)}
				</span>{" "}
				<PillClock timers={at.timers} />
			</button>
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
