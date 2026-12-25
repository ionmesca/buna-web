// Screens kept alive once visited (Plan, Library, Shopping): going back to one shows it as it was
// left, already drawn, instead of drawing it again. The route still decides what is on screen: its
// component hands its search to the host here, and the host draws every kept screen in React's
// <Activity>, visible while its route is matched and hidden (state kept, effects paused) otherwise.
// A kept screen holds its own hooks (navigation, blockers, sheets), so nothing it uses belongs to a
// route component that has gone; it is drawn again only when its search changes.
// The host sits above the frame, so a trip through a cover (Cook) or a change of frame keeps them;
// their page lands where the frame puts `<KeptSlot />`. While hidden, a screen's reads stay live for
// a while (`timedHold`), so a return finds them current. A kept screen belongs to the account that
// drew it: another account never sees it. A kept screen that fails goes to the root's error page,
// as its route would have.
import {
	Activity,
	type ComponentType,
	createContext,
	memo,
	type ReactNode,
	Suspense,
	useCallback,
	useContext,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react"
import { createPortal } from "react-dom"
import { HoldReads, timedHold, useBackend, useSession } from "@/backend"

export type KeptId = "plan" | "library" | "shopping"

/** How long a hidden kept screen's reads stay live: a return within it finds them current. */
export const KEPT_READS_HOLD_MS = 10 * 60_000

// biome-ignore lint/suspicious/noExplicitAny: each kept screen has its own search shape
type KeptComponent = ComponentType<{ search: any }>

interface KeptEntry {
	Screen: KeptComponent
	search: unknown
	/** The search as text: an equal search keeps the screen as it is. */
	key: string
	/** The signed-in account it was drawn for (null: none). */
	account: string | null
	/** False: dropped, not kept, once its route is left. */
	keep: boolean
}

interface Kept {
	screens: Partial<Record<KeptId, KeptEntry>>
	/** The kept screen whose route is matched now, if any. */
	shown: KeptId | null
}

type Hand = (id: KeptId, entry: Omit<KeptEntry, "account"> | null) => void
type ScreenHold = ReturnType<typeof timedHold> & { hidden: boolean }

const HandContext = createContext<Hand | null>(null)
const PlaceContext = createContext<HTMLElement | null>(null)

function handOver(now: Kept, id: KeptId, entry: KeptEntry | null): Kept {
	if (entry === null) {
		if (now.shown !== id) return now
		if (now.screens[id]?.keep) return { ...now, shown: null }
		const { [id]: _left, ...kept } = now.screens
		return { screens: kept, shown: null }
	}
	const held = now.screens[id]
	const same =
		held?.Screen === entry.Screen &&
		held.key === entry.key &&
		held.account === entry.account &&
		held.keep === entry.keep
	if (same) return now.shown === id ? now : { ...now, shown: id }
	// Screens kept for another account go: nothing of theirs stays in memory.
	const mine = Object.entries(now.screens).filter(([, kept]) => kept?.account === entry.account)
	return { screens: { ...Object.fromEntries(mine), [id]: entry }, shown: id }
}

/** The signed-in account, kept through a moment of not knowing (a session read in flight). */
function useAccount(): string | null {
	const session = useSession()
	const [account, setAccount] = useState<string | null>(null)
	const now =
		session.status === "signedIn"
			? session.user.id
			: session.status === "signedOut"
				? null
				: account
	if (now !== account) setAccount(now)
	return now
}

/** One hold per kept screen, holding only while it is hidden, let go when the screen goes. */
function useScreenHolds(drawn: KeptId[], shown: KeptId | null) {
	const { clock } = useBackend()
	const [holds] = useState(() => new Map<KeptId, ScreenHold>())
	const holdOf = (id: KeptId) => {
		let hold = holds.get(id)
		if (!hold) {
			const made: ScreenHold = Object.assign(
				timedHold(clock, KEPT_READS_HOLD_MS, () => made.hidden),
				{ hidden: false },
			)
			hold = made
			holds.set(id, hold)
		}
		return hold
	}
	// Before the commit's effects let go of a screen being hidden (its reads leave in passive effects).
	useLayoutEffect(() => {
		for (const [id, hold] of holds) hold.hidden = id !== shown
	})
	useEffect(() => {
		for (const [id, hold] of holds)
			if (!drawn.includes(id)) {
				hold.releaseAll()
				holds.delete(id)
			}
	})
	// Shown again, its reads came back during this commit; any still held were left behind (a pane
	// or a sheet its new search closed) and go now.
	useEffect(() => {
		if (shown) holds.get(shown)?.releaseAll()
	}, [holds, shown])
	useEffect(
		() => () => {
			for (const hold of holds.values()) hold.releaseAll()
		},
		[holds],
	)
	return holdOf
}

/** The kept screen itself: drawn again only when its screen or search changes. */
const Drawn = memo(function Drawn({ Screen, search }: { Screen: KeptComponent; search: unknown }) {
	return <Screen search={search} />
})

/** Keeps the kept screens for everything below it; the frame shows them at `<KeptSlot />`. */
/** A finite CSS animation (a count's roll, an arrival) plays again when its element comes back from
 *  `display: none`. A screen that returns shows as it was left: those finish before the first frame. */
function Shown({ children }: { children: ReactNode }) {
	const box = useRef<HTMLDivElement>(null)
	const returning = useRef(false)
	// Runs when the screen is first drawn, then each time it is shown again.
	useLayoutEffect(() => {
		if (!returning.current) {
			returning.current = true
			return
		}
		for (const animation of box.current?.getAnimations({ subtree: true }) ?? [])
			if (animation.effect?.getComputedTiming().iterations !== Infinity) animation.finish()
	}, [])
	return (
		<div ref={box} className="contents">
			{children}
		</div>
	)
}

export function KeptScreens({ children }: { children: ReactNode }) {
	const account = useAccount()
	const [kept, setKept] = useState<Kept>({ screens: {}, shown: null })
	const [place] = useState(() => {
		const element = document.createElement("div")
		element.style.display = "contents"
		return element
	})
	const hand = useMemo<Hand>(
		() => (id, entry) => setKept((now) => handOver(now, id, entry && { ...entry, account })),
		[account],
	)
	const drawn = (Object.keys(kept.screens) as KeptId[]).filter(
		(id) => kept.screens[id]?.account === account || id === kept.shown,
	)
	const holdOf = useScreenHolds(drawn, kept.shown)
	const screens = drawn.map((id) => {
		const { Screen, search, account: owner } = kept.screens[id] as KeptEntry
		return (
			<Activity key={`${id}:${owner}`} mode={kept.shown === id ? "visible" : "hidden"}>
				<Suspense fallback={null}>
					<HoldReads hold={holdOf(id)}>
						<Shown>
							<Drawn Screen={Screen} search={search} />
						</Shown>
					</HoldReads>
				</Suspense>
			</Activity>
		)
	})
	return (
		<HandContext.Provider value={hand}>
			<PlaceContext.Provider value={place}>
				{children}
				{createPortal(screens, place)}
			</PlaceContext.Provider>
		</HandContext.Provider>
	)
}

/** Where the frame shows the kept screens: beside the router's outlet. */
export function KeptSlot() {
	const place = useContext(PlaceContext)
	const adopt = useCallback(
		(slot: HTMLDivElement | null) => {
			if (!slot || !place) return
			slot.appendChild(place)
			return () => {
				if (place.parentNode === slot) slot.removeChild(place)
			}
		},
		[place],
	)
	return <div className="contents" ref={adopt} />
}

/**
 * In a route's component: `Screen` with the route's search, drawn by the host and kept once the
 * route is left. Outside a host (a story, a test) it draws the screen in place.
 */
export function KeptScreen<S>({
	id,
	Screen,
	search,
	keep = true,
}: {
	id: KeptId
	Screen: ComponentType<{ search: S }>
	search: S
	/** False while the screen should be drawn fresh after it is left (see `keep` on the entry). */
	keep?: boolean
}) {
	const hand = useContext(HandContext)
	useLayoutEffect(() => {
		hand?.(id, { Screen: Screen as KeptComponent, search, key: JSON.stringify(search), keep })
	})
	useLayoutEffect(() => () => hand?.(id, null), [hand, id])
	return hand ? null : <Screen search={search} />
}
