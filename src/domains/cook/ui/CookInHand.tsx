// The cooks that were put down for a moment, wherever the person went: one pill leads back to them, and
// their timers ring here while Cook is not on screen, with or without a place for the pill. The one that
// needs the person first has the pill (foremostCook); the others are pictures beside it. Once its dish is
// marked as cooked elsewhere a cook goes on with the dinner's next dish, stays for the timers it still has,
// or is gone.
import { useEffect, useEffectEvent, useMemo, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import { useBackend, useSession } from "@/backend"
import { type CookInHand as Cook, cooksInHand } from "@/lib/cook-in-hand"
import { useDinners } from "../data"
import { foremostCook, overAt, parseSaved, type SavedCook } from "../machine"
import type { QueueDish } from "../rules"
import { inHand } from "./in-hand"
import { Pill } from "./Pill"
import { local } from "./sitting"
import { useTimerAlarms } from "./useCookSession"

export interface CookInHandProps {
	/** The last one put down first. */
	cooks: readonly Cook[]
	/** Where the pill goes; none on a page without a frame. */
	place: HTMLElement | null
	onOpen(href: string): void
}

/** The second tap of a double tap comes within this. */
const GUARD_MS = 400

export function CookInHand({ cooks, place, onOpen }: CookInHandProps) {
	const session = useSession()
	const me = session.status === "signedIn" ? session.user.id : undefined
	// Someone else signed in here since: it was not theirs to go back to.
	useEffect(() => {
		if (me) for (const cook of cooks) if (cook.by !== me) cooksInHand.drop(cook.key)
	}, [me, cooks])
	const mine = useMemo(() => cooks.filter((cook) => cook.by === me), [cooks, me])
	const dinnerOf = useDinners(mine)
	const all = useSaved(mine).map((one) => ({ ...one, ...dinnerOf(one.cook) }))
	const waiting = all.filter(({ over, timers }) => !over || timers.length > 0)
	const shown = foremostCook(waiting)
	const [gone, setGone] = useState<DOMRect>()
	return (
		<>
			{waiting.map(({ cook, at }) => (
				<Waiting key={cook.key} cook={cook} at={at} />
			))}
			{all.map(({ cook, at, over, next }) =>
				over ? <Over key={cook.key} cook={cook} at={at} next={next} /> : null,
			)}
			{place && shown?.at
				? createPortal(
						<Pill
							key={shown.cook.key}
							cook={shown.cook}
							at={shown.at}
							others={waiting.flatMap(({ cook }) => (cook === shown.cook ? [] : [cook]))}
							onOpen={onOpen}
							onGone={setGone}
						/>,
						place,
					)
				: null}
			{gone ? <Guard over={gone} onOver={() => setGone(undefined)} /> : null}
		</>
	)
}

/** Over the place of a pill that was just taken away: a second tap of its ✕ ends here. */
function Guard({ over, onOver }: { over: DOMRect; onOver(): void }) {
	const { clock } = useBackend()
	const lift = useEffectEvent(onOver)
	useEffect(() => clock.after(GUARD_MS, () => lift()), [clock])
	const { left, top, width, height } = over
	return createPortal(
		<span aria-hidden="true" className="fixed z-30" style={{ left, top, width, height }} />,
		document.body,
	)
}

/** Another tab may cook on with it. */
function onStorage(changed: () => void) {
	window.addEventListener("storage", changed)
	return () => window.removeEventListener("storage", changed)
}

/** Where each of them is, as this browser keeps it. */
function useSaved(cooks: readonly Cook[]) {
	const raw = useSyncExternalStore(onStorage, () =>
		cooks.map(({ key }) => local.get(key) ?? "").join("\n"),
	)
	return useMemo(() => {
		const kept = raw.split("\n")
		return cooks.map((cook, index) => {
			const at = parseSaved(kept[index])
			return { cook, at, timers: at?.timers ?? [] }
		})
	}, [cooks, raw])
}

/** One of them, waiting: its timers ring, and it goes by itself once it is over. */
function Waiting({ cook, at }: { cook: Cook; at: SavedCook | undefined }) {
	const { clock } = useBackend()
	const { announcement } = useTimerAlarms(at?.timers ?? NO_TIMERS)
	const { key } = cook
	useEffect(() => {
		if (!at) return cooksInHand.drop(key)
		return clock.after(Math.max(0, overAt(at) - clock.now()), () => cooksInHand.drop(key))
	}, [at, key, clock])
	return (
		<p aria-live="polite" className="sr-only">
			{announcement}
		</p>
	)
}

const NO_TIMERS: SavedCook["timers"] = []

/** Marked as cooked by mistake, it comes back with the Undo in the message: so long it is only hidden. */
const FORGET_MS = 60_000

/** Its dish is cooked or skipped. */
function Over({ cook, at, next }: { cook: Cook; at: SavedCook | undefined; next?: QueueDish }) {
	const { clock } = useBackend()
	const timers = Boolean(at?.timers.length)
	const goesOn = at?.between || timers
	useEffect(() => {
		const { key, by, slotId } = cook
		if (next && goesOn && slotId)
			return cooksInHand.keep(inHand(next, { key, by, meal: { slotId, dishId: next.dishId } }))
		if (timers) return
		return clock.after(FORGET_MS, () => {
			local.remove(key)
			cooksInHand.drop(key)
		})
	}, [cook, next, goesOn, timers, clock])
	return null
}
